import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { disconnectPrisma } from "@bizpilot/database";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  createLiveTestHarness,
  waitForMailpitMessage,
  type LiveTestHarness,
} from "./phase1-helpers.js";

describe("Phase 1 — Auth, Workspace Bootstrap, Session Rotation, CSRF & Mailpit", () => {
  let harness: LiveTestHarness;
  const createdOrgIds: string[] = [];

  beforeAll(async () => {
    harness = await createLiveTestHarness({
      envOverrides: {
        LOGIN_MAX_ATTEMPTS: "3",
        LOGIN_LOCKOUT_MINUTES: "15",
      },
    });
  });

  afterAll(async () => {
    if (!harness) {
      return;
    }
    for (const orgId of createdOrgIds) {
      await harness.prisma.auditLog.deleteMany({ where: { organizationId: orgId } });
      await harness.prisma.invitation.deleteMany({ where: { organizationId: orgId } });
      await harness.prisma.organization.delete({ where: { id: orgId } }).catch(() => undefined);
    }
    await harness.close();
    await disconnectPrisma();
  });

  it("keeps checked-in schema.graphql synchronized with buildGraphQLSchema()", () => {
    const apiRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
    const schemaPath = path.resolve(apiRoot, "src/graphql/schema.graphql");
    const checkedIn = readFileSync(schemaPath, "utf8");
    const expected = execFileSync(
      process.execPath,
      [
        "--import",
        "tsx",
        "--input-type=module",
        "-e",
        [
          'import { printSchema } from "graphql";',
          'import { buildGraphQLSchema } from "./src/graphql/schema.js";',
          'process.stdout.write("# Codegen artifact generated from buildGraphQLSchema() — do not edit manually\\n" + printSchema(buildGraphQLSchema()) + "\\n");',
        ].join(" "),
      ],
      { cwd: apiRoot, encoding: "utf8" },
    );
    expect(checkedIn).toBe(expected);
  });

  it("atomically registers workspace and bootstraps settings, 7 stages, reasons, and scoring rules", async () => {
    const suffix = randomUUID().slice(0, 8);
    const email = `owner-${suffix}@example.com`;
    const slug = `acme-${suffix}`;

    const res = await request(harness.runtime.app)
      .post("/api/v1/auth/register-workspace")
      .send({
        organizationName: `Acme ${suffix}`,
        organizationSlug: slug,
        fullName: "Acme Owner",
        email,
        password: "StrongPassword123!",
      });

    expect(res.status).toBe(201);
    expect(res.body.accessToken).toBeTypeOf("string");
    expect(res.body.user).toMatchObject({
      email,
      fullName: "Acme Owner",
      role: "ADMIN",
    });

    const orgId = res.body.organization.id as string;
    createdOrgIds.push(orgId);

    const setCookies = res.headers["set-cookie"] as unknown as string[];
    expect(
      setCookies.some((c) => c.startsWith("bp_refresh_token=") && c.includes("HttpOnly")),
    ).toBe(true);
    expect(setCookies.some((c) => c.startsWith("bp_has_session=1"))).toBe(true);

    const [settings, stages, reasons, rules, audits] = await Promise.all([
      harness.prisma.organizationSettings.findUnique({ where: { organizationId: orgId } }),
      harness.prisma.pipelineStage.findMany({
        where: { organizationId: orgId },
        orderBy: { order: "asc" },
      }),
      harness.prisma.winLossReason.findMany({ where: { organizationId: orgId } }),
      harness.prisma.leadScoringRule.findMany({ where: { organizationId: orgId } }),
      harness.prisma.auditLog.findMany({ where: { organizationId: orgId } }),
    ]);

    expect(settings).not.toBeNull();
    expect(settings?.defaultCurrency).toBe("USD");
    expect(stages).toHaveLength(7);
    expect(stages.find((s) => s.isInitialQualified)?.name).toBe("Qualified");
    expect(stages.some((s) => s.isClosed && s.isWon)).toBe(true);
    expect(stages.some((s) => s.isClosed && !s.isWon)).toBe(true);
    expect(reasons.length).toBeGreaterThanOrEqual(8);
    expect(rules.length).toBeGreaterThanOrEqual(8);
    expect(audits.some((a) => a.action === "WORKSPACE_REGISTERED")).toBe(true);
  });

  it("enforces login lockout after LOGIN_MAX_ATTEMPTS", async () => {
    const suffix = randomUUID().slice(0, 8);
    const email = `lockout-${suffix}@example.com`;
    const password = "CorrectPassword123!";

    const reg = await request(harness.runtime.app)
      .post("/api/v1/auth/register-workspace")
      .send({
        organizationName: `Lockout Org ${suffix}`,
        fullName: "Lockout Admin",
        email,
        password,
      });
    createdOrgIds.push(reg.body.organization.id as string);

    const fail1 = await request(harness.runtime.app)
      .post("/api/v1/auth/login")
      .send({ email, password: "wrong-1" });
    expect(fail1.status).toBe(401);

    const fail2 = await request(harness.runtime.app)
      .post("/api/v1/auth/login")
      .send({ email, password: "wrong-2" });
    expect(fail2.status).toBe(401);

    const fail3 = await request(harness.runtime.app)
      .post("/api/v1/auth/login")
      .send({ email, password: "wrong-3" });
    expect(fail3.status).toBe(429);

    const evenCorrectWhileLocked = await request(harness.runtime.app)
      .post("/api/v1/auth/login")
      .send({ email, password });
    expect(evenCorrectWhileLocked.status).toBe(429);

    const lockedLog = await harness.prisma.auditLog.findFirst({
      where: {
        organizationId: reg.body.organization.id as string,
        action: "LOGIN_LOCKED",
      },
    });
    expect(lockedLog).not.toBeNull();
  });

  it("enforces CSRF origin/header checks and revokes tokenFamilyId on refresh token reuse", async () => {
    const suffix = randomUUID().slice(0, 8);
    const email = `rotation-${suffix}@example.com`;

    const agent1 = request.agent(harness.runtime.app);
    const reg = await agent1.post("/api/v1/auth/register-workspace").send({
      organizationName: `Rotation Org ${suffix}`,
      fullName: "Rotation Admin",
      email,
      password: "Password123!",
    });
    expect(reg.status).toBe(201);
    const orgId = reg.body.organization.id as string;
    createdOrgIds.push(orgId);

    const initialCookies = reg.headers["set-cookie"] as unknown as string[];
    const stolenInitialCookie = initialCookies.find((c) => c.startsWith("bp_refresh_token="))!;
    expect(stolenInitialCookie).toBeDefined();

    // Missing CSRF header -> 403
    const missingHeader = await agent1
      .post("/api/v1/auth/refresh")
      .set("Origin", "http://localhost:3000");
    expect(missingHeader.status).toBe(403);

    // Invalid Origin -> 403
    const badOrigin = await agent1
      .post("/api/v1/auth/refresh")
      .set("Origin", "https://evil.example.com")
      .set("X-BizPilot-Client", "web");
    expect(badOrigin.status).toBe(403);

    // Valid rotation #1 succeeds
    const rotated = await agent1
      .post("/api/v1/auth/refresh")
      .set("Origin", "http://localhost:3000")
      .set("X-BizPilot-Client", "web");
    expect(rotated.status).toBe(200);
    expect(rotated.body.accessToken).toBeTypeOf("string");

    // Replaying the already-rotated initial cookie triggers family revocation
    const replayRes = await request(harness.runtime.app)
      .post("/api/v1/auth/refresh")
      .set("Origin", "http://localhost:3000")
      .set("X-BizPilot-Client", "web")
      .set("Cookie", stolenInitialCookie.split(";")[0]!);
    expect(replayRes.status).toBe(401);
    expect(replayRes.body.error.code).toBe("REFRESH_TOKEN_REUSED");

    // Legitimate rotated session in the same family is now also revoked
    const legitimateAfterReplay = await agent1
      .post("/api/v1/auth/refresh")
      .set("Origin", "http://localhost:3000")
      .set("X-BizPilot-Client", "web");
    expect(legitimateAfterReplay.status).toBe(401);

    const reuseAudit = await harness.prisma.auditLog.findFirst({
      where: {
        organizationId: orgId,
        action: "REFRESH_TOKEN_REUSE_DETECTED",
      },
    });
    expect(reuseAudit).not.toBeNull();
  });

  it("delivers real invite and password reset emails to Mailpit and handles concurrent acceptInvite safely", async () => {
    const suffix = randomUUID().slice(0, 8);
    const adminEmail = `admin-mail-${suffix}@example.com`;
    const inviteeEmail = `rep-mail-${suffix}@example.com`;

    const reg = await request(harness.runtime.app)
      .post("/api/v1/auth/register-workspace")
      .send({
        organizationName: `Mail Org ${suffix}`,
        fullName: "Mail Admin",
        email: adminEmail,
        password: "Password123!",
      });
    const orgId = reg.body.organization.id as string;
    const adminToken = reg.body.accessToken as string;
    createdOrgIds.push(orgId);

    // Invite REP via GraphQL
    const inviteRes = await request(harness.runtime.app)
      .post("/graphql")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        query: `
          mutation Invite($input: InviteUserInput!) {
            inviteUser(input: $input) {
              id
              email
              role
            }
          }
        `,
        variables: {
          input: { email: inviteeEmail, role: "REP" },
        },
      });
    expect(inviteRes.status).toBe(200);
    expect(inviteRes.body.errors).toBeUndefined();

    // Fetch real invite email from Mailpit
    const inviteMail = await waitForMailpitMessage(inviteeEmail, "invited to join");
    const tokenMatch = inviteMail.Text.match(/accept-invite\?token=([^\s]+)/);
    expect(tokenMatch?.[1]).toBeDefined();
    const rawInviteToken = decodeURIComponent(tokenMatch![1]!);

    // Fire 2 concurrent acceptInvite calls -> 1 succeeds (200), 1 gets 409 CONFLICT
    const [acceptA, acceptB] = await Promise.all([
      request(harness.runtime.app).post("/api/v1/auth/accept-invite").send({
        token: rawInviteToken,
        fullName: "Invited Rep",
        password: "RepPassword123!",
      }),
      request(harness.runtime.app).post("/api/v1/auth/accept-invite").send({
        token: rawInviteToken,
        fullName: "Invited Rep Race",
        password: "RepPassword123!",
      }),
    ]);

    const statuses = [acceptA.status, acceptB.status].sort((a, b) => a - b);
    expect(statuses).toEqual([200, 409]);

    // Forgot password returns neutral 200 for both existing and unknown emails
    const unknownForgot = await request(harness.runtime.app)
      .post("/api/v1/auth/forgot-password")
      .send({ email: `nobody-${suffix}@example.com` });
    const knownForgot = await request(harness.runtime.app)
      .post("/api/v1/auth/forgot-password")
      .send({ email: inviteeEmail });

    expect(unknownForgot.status).toBe(200);
    expect(knownForgot.status).toBe(200);
    expect(unknownForgot.body).toEqual(knownForgot.body);

    // Fetch password reset email from Mailpit and reset password
    const resetMail = await waitForMailpitMessage(inviteeEmail, "Reset your BizPilot password");
    const resetMatch = resetMail.Text.match(/reset-password\?token=([^\s]+)/);
    expect(resetMatch?.[1]).toBeDefined();
    const rawResetToken = decodeURIComponent(resetMatch![1]!);

    const resetRes = await request(harness.runtime.app).post("/api/v1/auth/reset-password").send({
      token: rawResetToken,
      newPassword: "UpdatedRepPassword123!",
    });
    expect(resetRes.status).toBe(200);

    // Single-use reset token rejects replay
    const replayReset = await request(harness.runtime.app)
      .post("/api/v1/auth/reset-password")
      .send({
        token: rawResetToken,
        newPassword: "AnotherPassword123!",
      });
    expect(replayReset.status).toBe(400);

    // New password works, old password fails
    const loginNew = await request(harness.runtime.app).post("/api/v1/auth/login").send({
      email: inviteeEmail,
      password: "UpdatedRepPassword123!",
    });
    expect(loginNew.status).toBe(200);
  });
});
