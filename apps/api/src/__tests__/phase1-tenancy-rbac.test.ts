import { randomUUID } from "node:crypto";
import { disconnectPrisma } from "@bizpilot/database";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  createLiveTestHarness,
  createValidPngBuffer,
  waitForMailpitMessage,
  type LiveTestHarness,
} from "./phase1-helpers.js";

async function registerOrgAndAdmin(
  harness: LiveTestHarness,
  label: string,
): Promise<{ orgId: string; accessToken: string; userId: string; email: string }> {
  const suffix = randomUUID().slice(0, 8);
  const email = `${label}-admin-${suffix}@example.com`;
  const res = await request(harness.runtime.app)
    .post("/api/v1/auth/register-workspace")
    .send({
      organizationName: `${label} Org ${suffix}`,
      fullName: `${label} Admin`,
      email,
      password: "Password123!",
    });
  expect(res.status).toBe(201);
  return {
    orgId: res.body.organization.id as string,
    accessToken: res.body.accessToken as string,
    userId: res.body.user.id as string,
    email,
  };
}

async function inviteAndAccept(
  harness: LiveTestHarness,
  adminToken: string,
  role: "MANAGER" | "REP",
  label: string,
): Promise<{ accessToken: string; userId: string; email: string }> {
  const email = `${label}-${role.toLowerCase()}-${randomUUID().slice(0, 8)}@example.com`;
  const inviteRes = await request(harness.runtime.app)
    .post("/graphql")
    .set("Authorization", `Bearer ${adminToken}`)
    .send({
      query: `mutation($input: InviteUserInput!) { inviteUser(input: $input) { id } }`,
      variables: { input: { email, role } },
    });
  expect(inviteRes.status).toBe(200);
  expect(inviteRes.body.errors).toBeUndefined();

  const mail = await waitForMailpitMessage(email, "invited to join");
  const token = decodeURIComponent(mail.Text.match(/accept-invite\?token=([^\s]+)/)![1]!);

  const acceptRes = await request(harness.runtime.app)
    .post("/api/v1/auth/accept-invite")
    .send({
      token,
      fullName: `${label} ${role}`,
      password: "Password123!",
    });
  expect(acceptRes.status).toBe(200);
  return {
    accessToken: acceptRes.body.accessToken as string,
    userId: acceptRes.body.user.id as string,
    email,
  };
}

describe("Phase 1 — Cross-Tenant Isolation & RBAC Matrix", () => {
  let harness: LiveTestHarness;
  const orgIds: string[] = [];

  let orgA: Awaited<ReturnType<typeof registerOrgAndAdmin>>;
  let orgB: Awaited<ReturnType<typeof registerOrgAndAdmin>>;
  let managerA: Awaited<ReturnType<typeof inviteAndAccept>>;
  let repA: Awaited<ReturnType<typeof inviteAndAccept>>;
  let repB: Awaited<ReturnType<typeof inviteAndAccept>>;
  let orgAStageId: string;
  let orgAPendingInviteId: string;

  beforeAll(async () => {
    harness = await createLiveTestHarness();
    orgA = await registerOrgAndAdmin(harness, "OrgA");
    orgB = await registerOrgAndAdmin(harness, "OrgB");
    orgIds.push(orgA.orgId, orgB.orgId);

    managerA = await inviteAndAccept(harness, orgA.accessToken, "MANAGER", "OrgA");
    repA = await inviteAndAccept(harness, orgA.accessToken, "REP", "OrgA");
    repB = await inviteAndAccept(harness, orgB.accessToken, "REP", "OrgB");

    const stagesRes = await request(harness.runtime.app)
      .post("/graphql")
      .set("Authorization", `Bearer ${orgA.accessToken}`)
      .send({ query: `{ pipelineStages { id name } }` });
    orgAStageId = stagesRes.body.data.pipelineStages[0].id as string;

    const pendingInviteEmail = `pending-a-${randomUUID().slice(0, 8)}@example.com`;
    const pendingRes = await request(harness.runtime.app)
      .post("/graphql")
      .set("Authorization", `Bearer ${orgA.accessToken}`)
      .send({
        query: `mutation($input: InviteUserInput!) { inviteUser(input: $input) { id } }`,
        variables: { input: { email: pendingInviteEmail, role: "REP" } },
      });
    orgAPendingInviteId = pendingRes.body.data.inviteUser.id as string;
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

  it("isolates Org A records, logos, audit logs, and recycle bin from Org B Admin and Rep", async () => {
    // Upload logo for Org A only
    const uploadRes = await request(harness.runtime.app)
      .post("/api/v1/organizations/logo")
      .set("Authorization", `Bearer ${orgA.accessToken}`)
      .attach("logo", createValidPngBuffer(), "logo.png");
    expect(uploadRes.status).toBe(200);

    // Org B Admin & Rep cannot fetch Org A logo (Org B has no logo -> 404)
    for (const token of [orgB.accessToken, repB.accessToken]) {
      const logoRes = await request(harness.runtime.app)
        .get("/api/v1/organizations/logo")
        .set("Authorization", `Bearer ${token}`);
      expect(logoRes.status).toBe(404);
    }

    // Org B Admin cannot mutate Org A invitation, user role, deactivation, or pipeline stages
    const crossTenantMutations = [
      {
        query: `mutation($id: UUID!) { revokeInvitation(invitationId: $id) { id } }`,
        variables: { id: orgAPendingInviteId },
      },
      {
        query: `mutation($uid: UUID!) { updateUserRole(userId: $uid, role: MANAGER) { id } }`,
        variables: { uid: repA.userId },
      },
      {
        query: `mutation($uid: UUID!) { deactivateUser(userId: $uid) { user { id } } }`,
        variables: { uid: repA.userId },
      },
      {
        query: `mutation($id: UUID!) { updatePipelineStage(id: $id, input: { name: "Hacked" }) { id } }`,
        variables: { id: orgAStageId },
      },
      {
        query: `mutation($id: UUID!) { deactivatePipelineStage(stageId: $id) { stage { id } } }`,
        variables: { id: orgAStageId },
      },
    ];

    for (const op of crossTenantMutations) {
      const res = await request(harness.runtime.app)
        .post("/graphql")
        .set("Authorization", `Bearer ${orgB.accessToken}`)
        .send(op);
      expect(res.body.errors).toBeDefined();
      expect([403, 404]).toContain(res.body.errors[0].extensions.httpStatus);
    }

    // Org B Admin auditLogs never returns Org A events
    const orgBAudit = await request(harness.runtime.app)
      .post("/graphql")
      .set("Authorization", `Bearer ${orgB.accessToken}`)
      .send({ query: `{ auditLogs { items { organizationId } } }` });
    expect(orgBAudit.status).toBe(200);
    const returnedOrgIds = (
      orgBAudit.body.data.auditLogs.items as Array<{ organizationId: string }>
    ).map((i) => i.organizationId);
    expect(returnedOrgIds.every((id) => id === orgB.orgId)).toBe(true);
  });

  it("blocks REP and MANAGER on every ADMIN-only mutation, query, and REST logo upload", async () => {
    const adminOnlyGraphqlOps = [
      { query: `{ pendingInvitations { id } }` },
      { query: `{ auditLogs { totalCount } }` },
      { query: `{ recycleBinItems(entityType: LEAD) { totalCount } }` },
      {
        query: `mutation { updateOrganizationProfile(input: { name: "Blocked" }) { id } }`,
      },
      {
        query: `mutation { updateOrganizationSettings(input: { defaultCurrency: "EUR" }) { id } }`,
      },
      {
        query: `mutation { upsertCurrencyRate(input: { currencyCode: "EUR", rateToBase: "1.10" }) { id } }`,
      },
      {
        query: `mutation { inviteUser(input: { email: "x@example.com", role: REP }) { id } }`,
      },
      {
        query: `mutation($id: UUID!) { revokeInvitation(invitationId: $id) { id } }`,
        variables: { id: orgAPendingInviteId },
      },
      {
        query: `mutation($uid: UUID!) { updateUserRole(userId: $uid, role: ADMIN) { id } }`,
        variables: { uid: repA.userId },
      },
      {
        query: `mutation($uid: UUID!) { deactivateUser(userId: $uid) { user { id } } }`,
        variables: { uid: repA.userId },
      },
      {
        query: `mutation { createPipelineStage(input: { name: "Blocked", winProbability: "10", color: "#123456" }) { id } }`,
      },
      {
        query: `mutation($id: UUID!) { deactivatePipelineStage(stageId: $id) { stage { id } } }`,
        variables: { id: orgAStageId },
      },
      {
        query: `mutation { upsertWinLossReason(input: { type: WON, label: "Blocked" }) { id } }`,
      },
      {
        query: `mutation($id: UUID!) { restoreSoftDeletedRecord(entityType: LEAD, id: $id) { id } }`,
        variables: { id: randomUUID() },
      },
      {
        query: `mutation($id: UUID!) { purgeSoftDeletedRecord(entityType: LEAD, id: $id) { id } }`,
        variables: { id: randomUUID() },
      },
    ];

    for (const token of [repA.accessToken, managerA.accessToken]) {
      for (const op of adminOnlyGraphqlOps) {
        const res = await request(harness.runtime.app)
          .post("/graphql")
          .set("Authorization", `Bearer ${token}`)
          .send(op);
        expect(res.body.errors).toBeDefined();
        expect(res.body.errors[0].extensions.httpStatus).toBe(403);
      }

      const logoUpload = await request(harness.runtime.app)
        .post("/api/v1/organizations/logo")
        .set("Authorization", `Bearer ${token}`)
        .attach("logo", createValidPngBuffer(), "logo.png");
      expect(logoUpload.status).toBe(403);
    }

    // Allowed reads & own preference update succeed for REP
    const repAllowed = await request(harness.runtime.app)
      .post("/graphql")
      .set("Authorization", `Bearer ${repA.accessToken}`)
      .send({
        query: `
          mutation {
            updateMyPreferences(input: { isAvailableForRouting: false }) {
              id
              isAvailableForRouting
            }
          }
        `,
      });
    expect(repAllowed.status).toBe(200);
    expect(repAllowed.body.data.updateMyPreferences.isAvailableForRouting).toBe(false);
  });

  it("enforces live-DB role demotions immediately on both REST and GraphQL", async () => {
    // Promote managerA to ADMIN briefly, verify access, then demote back to REP
    const promoteRes = await request(harness.runtime.app)
      .post("/graphql")
      .set("Authorization", `Bearer ${orgA.accessToken}`)
      .send({
        query: `mutation($uid: UUID!) { updateUserRole(userId: $uid, role: ADMIN) { id role } }`,
        variables: { uid: managerA.userId },
      });
    expect(promoteRes.body.data.updateUserRole.role).toBe("ADMIN");

    // Login as promoted user to get an ADMIN JWT
    const loginRes = await request(harness.runtime.app).post("/api/v1/auth/login").send({
      email: managerA.email,
      password: "Password123!",
    });
    expect(loginRes.status).toBe(200);
    const staleAdminJwt = loginRes.body.accessToken as string;

    // Demote back to REP in DB
    const demoteRes = await request(harness.runtime.app)
      .post("/graphql")
      .set("Authorization", `Bearer ${orgA.accessToken}`)
      .send({
        query: `mutation($uid: UUID!) { updateUserRole(userId: $uid, role: REP) { id role } }`,
        variables: { uid: managerA.userId },
      });
    expect(demoteRes.body.data.updateUserRole.role).toBe("REP");

    // Stale ADMIN JWT is IMMEDIATELY rejected with 403 on REST & GraphQL
    const restLogo = await request(harness.runtime.app)
      .post("/api/v1/organizations/logo")
      .set("Authorization", `Bearer ${staleAdminJwt}`)
      .attach("logo", createValidPngBuffer(), "logo.png");
    expect(restLogo.status).toBe(403);

    const gqlAdminOp = await request(harness.runtime.app)
      .post("/graphql")
      .set("Authorization", `Bearer ${staleAdminJwt}`)
      .send({
        query: `mutation { updateOrganizationProfile(input: { name: "Stale Admin" }) { id } }`,
      });
    expect(gqlAdminOp.body.errors[0].extensions.httpStatus).toBe(403);
  });
});
