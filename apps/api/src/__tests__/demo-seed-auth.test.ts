import {
  DEMO_ACCOUNTS,
  DEMO_WORKSPACE_SLUG,
  disconnectPrisma,
  resolveDemoPassword,
  seedDemoWorkspace,
} from "@bizpilot/database";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createLiveTestHarness, type LiveTestHarness } from "./phase1-helpers.js";

describe("Demo workspace seed & 3-role authentication", () => {
  let harness: LiveTestHarness;
  const demoPassword = resolveDemoPassword(process.env);

  beforeAll(async () => {
    harness = await createLiveTestHarness();
  });

  afterAll(async () => {
    if (harness) {
      await harness.close();
    }
    await disconnectPrisma();
  });

  it("seeds all 3 roles idempotently and authenticates each via POST /api/v1/auth/login", async () => {
    const firstSeed = await seedDemoWorkspace(harness.prisma, { password: demoPassword });
    const secondSeed = await seedDemoWorkspace(harness.prisma, { password: demoPassword });

    expect(secondSeed.organizationId).toBe(firstSeed.organizationId);
    expect(secondSeed.organizationSlug).toBe(DEMO_WORKSPACE_SLUG);
    expect(secondSeed.insertedScoringRules).toBe(0);
    expect(secondSeed.users.map((u) => u.role).sort()).toEqual(["ADMIN", "MANAGER", "REP"]);

    for (const account of DEMO_ACCOUNTS) {
      const loginRes = await request(harness.runtime.app).post("/api/v1/auth/login").send({
        email: account.email,
        password: demoPassword,
      });

      expect(loginRes.status).toBe(200);
      expect(loginRes.body.accessToken).toBeTypeOf("string");
      expect(loginRes.body.organization.slug).toBe(DEMO_WORKSPACE_SLUG);
      expect(loginRes.body.user).toMatchObject({
        email: account.email,
        fullName: account.fullName,
        role: account.role,
      });

      const setCookies = (loginRes.headers["set-cookie"] as unknown as string[] | undefined) ?? [];
      expect(
        setCookies.some(
          (cookie) => cookie.startsWith("bp_refresh_token=") && cookie.includes("HttpOnly"),
        ),
      ).toBe(true);
      expect(setCookies.some((cookie) => cookie.startsWith("bp_has_session=1"))).toBe(true);

      // Clean up the test refresh session while keeping the demo account active and unlocked.
      const logoutRes = await request(harness.runtime.app)
        .post("/api/v1/auth/logout")
        .set("Origin", harness.env.CORS_ALLOWED_ORIGINS[0] ?? "http://localhost:3000")
        .set("X-BizPilot-Client", "web")
        .set("Cookie", setCookies);
      expect(logoutRes.status).toBe(200);
    }
  });
});
