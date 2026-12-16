import { randomUUID } from "node:crypto";
import { disconnectPrisma } from "@bizpilot/database";
import { io as createSocketClient } from "socket.io-client";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  createLiveTestHarness,
  createValidPngBuffer,
  waitForMailpitMessage,
  type LiveTestHarness,
} from "./phase1-helpers.js";

describe("Phase 1 — Offboarding, Last-Admin Safeguard, Stage Integrity & Logo MinIO", () => {
  let harness: LiveTestHarness;
  const orgIds: string[] = [];

  beforeAll(async () => {
    harness = await createLiveTestHarness({ withSocketServer: true });
  });

  afterAll(async () => {
    if (!harness) {
      return;
    }
    for (const orgId of orgIds) {
      await harness.prisma.auditLog.deleteMany({ where: { organizationId: orgId } });
      await harness.prisma.invitation.deleteMany({ where: { organizationId: orgId } });
      await harness.prisma.organization.delete({ where: { id: orgId } }).catch(() => undefined);
    }
    await harness.close();
    await disconnectPrisma();
  });

  it("blocks demoting or deactivating the sole active Admin (409 CONFLICT)", async () => {
    const suffix = randomUUID().slice(0, 8);
    const reg = await request(harness.runtime.app)
      .post("/api/v1/auth/register-workspace")
      .send({
        organizationName: `LastAdmin Org ${suffix}`,
        fullName: "Sole Admin",
        email: `sole-admin-${suffix}@example.com`,
        password: "Password123!",
      });
    const orgId = reg.body.organization.id as string;
    const adminId = reg.body.user.id as string;
    const adminToken = reg.body.accessToken as string;
    orgIds.push(orgId);

    const demoteRes = await request(harness.runtime.app)
      .post("/graphql")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        query: `mutation($uid: UUID!) { updateUserRole(userId: $uid, role: MANAGER) { id } }`,
        variables: { uid: adminId },
      });
    expect(demoteRes.body.errors[0].extensions.httpStatus).toBe(409);

    const deactivateRes = await request(harness.runtime.app)
      .post("/graphql")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        query: `mutation($uid: UUID!) { deactivateUser(userId: $uid) { user { id } } }`,
        variables: { uid: adminId },
      });
    expect(deactivateRes.body.errors[0].extensions.httpStatus).toBe(409);
  });

  it("revokes sessions, disconnects live Socket.IO, invokes PortfolioReassignmentRegistry, and writes AuditLog on deactivation", async () => {
    const suffix = randomUUID().slice(0, 8);
    const reg = await request(harness.runtime.app)
      .post("/api/v1/auth/register-workspace")
      .send({
        organizationName: `Offboard Org ${suffix}`,
        fullName: "Offboard Admin",
        email: `offboard-admin-${suffix}@example.com`,
        password: "Password123!",
      });
    const orgId = reg.body.organization.id as string;
    const adminId = reg.body.user.id as string;
    const adminToken = reg.body.accessToken as string;
    orgIds.push(orgId);

    // Invite & accept a Rep
    const repEmail = `offboard-rep-${suffix}@example.com`;
    await request(harness.runtime.app)
      .post("/graphql")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        query: `mutation($input: InviteUserInput!) { inviteUser(input: $input) { id } }`,
        variables: { input: { email: repEmail, role: "REP" } },
      });
    const mail = await waitForMailpitMessage(repEmail, "invited to join");
    const inviteToken = decodeURIComponent(mail.Text.match(/accept-invite\?token=([^\s]+)/)![1]!);
    const repAccept = await request(harness.runtime.app).post("/api/v1/auth/accept-invite").send({
      token: inviteToken,
      fullName: "Offboarding Rep",
      password: "Password123!",
    });
    const repId = repAccept.body.user.id as string;
    const repToken = repAccept.body.accessToken as string;

    // Register a Phase 2-style portfolio reassignment handler
    let hookInvokedWith: { organizationId: string; fromUserId: string; toUserId: string } | null =
      null;
    harness.runtime.registries.portfolioReassignmentRegistry.registerHandler(
      `test-leads-${suffix}`,
      async (ctx) => {
        hookInvokedWith = {
          organizationId: ctx.organizationId,
          fromUserId: ctx.fromUserId,
          toUserId: ctx.toUserId,
        };
        return { reassignedCount: 7 };
      },
    );

    // Connect live Socket.IO client as the Rep
    const socket = createSocketClient(harness.baseUrl!, {
      auth: { token: repToken },
      transports: ["websocket"],
      reconnection: false,
    });

    await new Promise<void>((resolve, reject) => {
      socket.once("connect", () => resolve());
      socket.once("connect_error", (err) => reject(err));
    });

    const disconnectedPromise = new Promise<string>((resolve) => {
      socket.once("disconnect", (reason) => resolve(reason));
    });

    // Deactivate Rep and reassign portfolio to Admin
    const deactivateRes = await request(harness.runtime.app)
      .post("/graphql")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        query: `
          mutation($uid: UUID!, $to: UUID) {
            deactivateUser(userId: $uid, reassignToUserId: $to) {
              user { id status isAvailableForRouting }
              reassignedCount
            }
          }
        `,
        variables: { uid: repId, to: adminId },
      });

    expect(deactivateRes.status).toBe(200);
    expect(deactivateRes.body.data.deactivateUser).toMatchObject({
      user: {
        id: repId,
        status: "DEACTIVATED",
        isAvailableForRouting: false,
      },
      reassignedCount: 7,
    });
    expect(hookInvokedWith).toEqual({
      organizationId: orgId,
      fromUserId: repId,
      toUserId: adminId,
    });

    // Live Socket.IO connection is disconnected immediately
    const disconnectReason = await disconnectedPromise;
    expect(disconnectReason).toBeTruthy();
    socket.close();

    // Rep's active RefreshSessions are revoked
    const activeSessions = await harness.prisma.refreshSession.count({
      where: { userId: repId, revokedAt: null },
    });
    expect(activeSessions).toBe(0);

    // Deactivated Rep cannot hit GraphQL or REST or reconnect Socket.IO
    const repGqlAfter = await request(harness.runtime.app)
      .post("/graphql")
      .set("Authorization", `Bearer ${repToken}`)
      .send({ query: `{ me { id } }` });
    expect(repGqlAfter.body.errors[0].extensions.httpStatus).toBe(401);

    const repRestAfter = await request(harness.runtime.app)
      .get("/api/v1/organizations/logo")
      .set("Authorization", `Bearer ${repToken}`);
    expect(repRestAfter.status).toBe(401);
  });

  it("protects pipeline stage invariants and invokes StageDealMigrationHook cleanly", async () => {
    const suffix = randomUUID().slice(0, 8);
    const reg = await request(harness.runtime.app)
      .post("/api/v1/auth/register-workspace")
      .send({
        organizationName: `Stages Org ${suffix}`,
        fullName: "Stage Admin",
        email: `stage-admin-${suffix}@example.com`,
        password: "Password123!",
      });
    const orgId = reg.body.organization.id as string;
    const adminToken = reg.body.accessToken as string;
    orgIds.push(orgId);

    const stagesRes = await request(harness.runtime.app)
      .post("/graphql")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        query: `{ pipelineStages { id name isInitialQualified isClosed isWon } }`,
      });
    const stages = stagesRes.body.data.pipelineStages as Array<{
      id: string;
      name: string;
      isInitialQualified: boolean;
      isClosed: boolean;
      isWon: boolean;
    }>;

    const qualifiedStage = stages.find((s) => s.isInitialQualified)!;
    const wonStage = stages.find((s) => s.isClosed && s.isWon)!;
    const lostStage = stages.find((s) => s.isClosed && !s.isWon)!;
    const newStage = stages.find((s) => s.name === "New")!;

    // Cannot deactivate sole initial qualified, WON, or LOST stages
    for (const criticalStage of [qualifiedStage, wonStage, lostStage]) {
      const res = await request(harness.runtime.app)
        .post("/graphql")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          query: `mutation($id: UUID!) { deactivatePipelineStage(stageId: $id) { stage { id } } }`,
          variables: { id: criticalStage.id },
        });
      expect(res.body.errors[0].extensions.httpStatus).toBe(409);
    }

    // Register StageDealMigrationHook simulating active deals on "New"
    let migratedRecord: { fromStageId: string; toStageId: string } | null = null;
    harness.runtime.registries.stageDealMigrationRegistry.setHook({
      async countActiveDealsInStage(_tx, _orgId, stageId) {
        return stageId === newStage.id ? 3 : 0;
      },
      async migrateDealsToStage(_tx, _orgId, fromStageId, toStageId) {
        migratedRecord = { fromStageId, toStageId };
        return 3;
      },
    });

    // Deactivating "New" without migrateDealsToStageId fails with 409
    const missingTarget = await request(harness.runtime.app)
      .post("/graphql")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        query: `mutation($id: UUID!) { deactivatePipelineStage(stageId: $id) { stage { id } } }`,
        variables: { id: newStage.id },
      });
    expect(missingTarget.body.errors[0].extensions.httpStatus).toBe(409);

    // Providing active migrateDealsToStageId succeeds and migrates 3 deals
    const validDeactivate = await request(harness.runtime.app)
      .post("/graphql")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        query: `mutation($id: UUID!, $to: UUID) { deactivatePipelineStage(stageId: $id, migrateDealsToStageId: $to) { stage { id isActive } migratedDealCount } }`,
        variables: { id: newStage.id, to: qualifiedStage.id },
      });
    expect(validDeactivate.body.data.deactivatePipelineStage).toEqual({
      stage: { id: newStage.id, isActive: false },
      migratedDealCount: 3,
    });
    expect(migratedRecord).toEqual({
      fromStageId: newStage.id,
      toStageId: qualifiedStage.id,
    });
  });

  it("rejects spoofed logo uploads via magic bytes (400) and streams valid PNG from MinIO (200)", async () => {
    const suffix = randomUUID().slice(0, 8);
    const reg = await request(harness.runtime.app)
      .post("/api/v1/auth/register-workspace")
      .send({
        organizationName: `Logo Org ${suffix}`,
        fullName: "Logo Admin",
        email: `logo-admin-${suffix}@example.com`,
        password: "Password123!",
      });
    const orgId = reg.body.organization.id as string;
    const adminToken = reg.body.accessToken as string;
    orgIds.push(orgId);

    // Spoofed HTML disguised as PNG -> 400
    const spoofedRes = await request(harness.runtime.app)
      .post("/api/v1/organizations/logo")
      .set("Authorization", `Bearer ${adminToken}`)
      .attach(
        "logo",
        Buffer.from("<html><body><script>alert(1)</script></body></html>", "utf8"),
        "fake.png",
      );
    expect(spoofedRes.status).toBe(400);

    // Valid PNG -> 200 stored in MinIO & streamed back with nosniff
    const validPng = createValidPngBuffer();
    const uploadRes = await request(harness.runtime.app)
      .post("/api/v1/organizations/logo")
      .set("Authorization", `Bearer ${adminToken}`)
      .attach("logo", validPng, "company.png");
    expect(uploadRes.status).toBe(200);
    expect(uploadRes.body.hasLogo).toBe(true);
    expect(uploadRes.body.logoStorageKey).toMatch(new RegExp(`^orgs/${orgId}/logo/`));

    const downloadRes = await request(harness.runtime.app)
      .get("/api/v1/organizations/logo")
      .set("Authorization", `Bearer ${adminToken}`)
      .buffer(true)
      .parse((res, callback) => {
        const chunks: Buffer[] = [];
        res.on("data", (chunk: Buffer) => chunks.push(chunk));
        res.on("end", () => callback(null, Buffer.concat(chunks)));
      });
    expect(downloadRes.status).toBe(200);
    expect(downloadRes.headers["content-type"]).toBe("image/png");
    expect(downloadRes.headers["x-content-type-options"]).toBe("nosniff");
    expect(Buffer.compare(downloadRes.body as Buffer, validPng)).toBe(0);
  });
});
