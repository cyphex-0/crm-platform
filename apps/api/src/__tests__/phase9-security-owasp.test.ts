import { randomUUID } from "node:crypto";
import { disconnectPrisma, getPrismaClient } from "@bizpilot/database";
import { sanitizeCsvCell } from "@bizpilot/shared";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../app.js";
import { createLogger } from "../infrastructure/logger.js";
import { createMetrics } from "../infrastructure/metrics.js";
import { canJoinRoom } from "../realtime/room-authorizer.js";
import { createLiveTestHarness, type LiveTestHarness } from "./phase1-helpers.js";

describe("Phase 9: OWASP, Multi-Tenant & Protocol Hardening Regression Suite", () => {
  let harness: LiveTestHarness;

  beforeAll(async () => {
    harness = await createLiveTestHarness();
  });

  afterAll(async () => {
    await harness.close();
    await disconnectPrisma();
  });

  it("enforces strict production Helmet CSP headers and disables GraphQL introspection in production", async () => {
    const prodEnv = {
      ...harness.env,
      NODE_ENV: "production" as const,
      GRAPHQL_INTROSPECTION_ENABLED: true, // app.ts must STILL disable introspection in production
    };
    const prisma = getPrismaClient({ slowQueryThresholdMs: prodEnv.SLOW_QUERY_THRESHOLD_MS });
    const logger = createLogger(prodEnv);
    const metrics = createMetrics();
    const prodRuntime = await createApp({
      env: prodEnv,
      logger,
      metrics,
      prisma,
      redis: null,
    });

    try {
      const probeRes = await request(prodRuntime.app).get("/health/live");
      expect(probeRes.status).toBe(200);
      expect(probeRes.headers["x-content-type-options"]).toBe("nosniff");
      expect(probeRes.headers["content-security-policy"]).toContain("default-src 'none'");
      expect(probeRes.headers["content-security-policy"]).toContain("frame-ancestors 'none'");

      const introspectionRes = await request(prodRuntime.app)
        .post("/graphql")
        .send({ query: "{ __schema { types { name } } }" });
      expect(introspectionRes.body.errors?.length ?? 0).toBeGreaterThan(0);
      expect(JSON.stringify(introspectionRes.body.errors)).toMatch(/introspection/i);
    } finally {
      await prodRuntime.apolloServer.stop();
    }
  });

  it("rejects deeply nested GraphQL queries via depth limit protection", async () => {
    const deepQuery = `{
      pipelineBoard {
        columns {
          deals {
            items {
              company {
                contacts {
                  deals {
                    company {
                      deals {
                        company {
                          contacts {
                            id
                          }
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    }`;
    const res = await request(harness.runtime.app).post("/graphql").send({ query: deepQuery });
    expect(res.body.errors?.length ?? 0).toBeGreaterThan(0);
    expect(
      res.body.errors.some(
        (e: { extensions?: { code?: string } }) =>
          e.extensions?.code === "GRAPHQL_DEPTH_LIMIT_EXCEEDED" ||
          e.extensions?.code === "GRAPHQL_VALIDATION_FAILED",
      ),
    ).toBe(true);
  });

  it("blocks open redirects on email click tracking and returns 404 on unknown/tampered tokens", async () => {
    const tampered = await request(harness.runtime.app).get(
      "/api/v1/track/click/https://evil.example.com/phish",
    );
    expect(tampered.status).toBe(404);
    expect(tampered.headers.location).toBeUndefined();

    const unknown = await request(harness.runtime.app).get(
      `/api/v1/track/click/${randomUUID().replaceAll("-", "")}`,
    );
    expect(unknown.status).toBe(404);
    expect(unknown.headers.location).toBeUndefined();
  });

  it("enforces cross-tenant isolation across Socket.IO room authorization, Global Search, and CSV formula sanitization", async () => {
    const suffix = randomUUID().slice(0, 8);
    const orgARes = await request(harness.runtime.app)
      .post("/api/v1/auth/register-workspace")
      .send({
        organizationName: `Sec Org A ${suffix}`,
        fullName: "Admin A",
        email: `seca-${suffix}@example.com`,
        password: "Password123!",
      });
    const orgBRes = await request(harness.runtime.app)
      .post("/api/v1/auth/register-workspace")
      .send({
        organizationName: `Sec Org B ${suffix}`,
        fullName: "Admin B",
        email: `secb-${suffix}@example.com`,
        password: "Password123!",
      });
    expect(orgARes.status).toBe(201);
    expect(orgBRes.status).toBe(201);

    const orgAId = orgARes.body.organization.id as string;
    const userAId = orgARes.body.user.id as string;
    const orgBId = orgBRes.body.organization.id as string;
    const tokenA = orgARes.body.accessToken as string;
    const tokenB = orgBRes.body.accessToken as string;

    // Socket.IO room authorization strictly blocks foreign org rooms
    const authA = {
      userId: userAId,
      organizationId: orgAId,
      role: "ADMIN" as const,
      email: `seca-${suffix}@example.com`,
    };
    expect(canJoinRoom(authA, `org:${orgAId}:pipeline`)).toBe(true);
    expect(canJoinRoom(authA, `org:${orgAId}:user:${userAId}`)).toBe(true);
    expect(canJoinRoom(authA, `org:${orgBId}:pipeline`)).toBe(false);
    expect(canJoinRoom(authA, `org:${orgBId}:deal:${randomUUID()}`)).toBe(false);

    // Create a secret lead in Org A and ensure Org B Global Search cannot see it
    const secretName = `ConfidentialOmega${suffix}`;
    const createLeadRes = await request(harness.runtime.app)
      .post("/graphql")
      .set("Authorization", `Bearer ${tokenA}`)
      .send({
        query: `mutation CreateSecretLead($input: CreateLeadInput!) { createLead(input: $input) { lead { id } } }`,
        variables: {
          input: { firstName: secretName, lastName: "Prospect", status: "NEW", source: "WEBSITE" },
        },
      });
    expect(createLeadRes.status).toBe(200);
    expect(createLeadRes.body.errors).toBeUndefined();

    const searchB = await request(harness.runtime.app)
      .post("/graphql")
      .set("Authorization", `Bearer ${tokenB}`)
      .send({
        query: `query Search($q: String!) { globalSearch(query: $q) { leads { id title } contacts { id title } companies { id title } deals { id title } } }`,
        variables: { q: secretName },
      });
    expect(searchB.status).toBe(200);
    expect(JSON.stringify(searchB.body.data ?? {})).not.toContain(secretName);

    // Verify CSV formula neutralization blocks all spreadsheet trigger prefixes
    expect(sanitizeCsvCell("=CMD|' /C calc'!A0").startsWith("'")).toBe(true);
    expect(sanitizeCsvCell("+1+1").startsWith("'")).toBe(true);
    expect(sanitizeCsvCell("-2+3").startsWith("'")).toBe(true);
    expect(sanitizeCsvCell("@SUM(A1:A2)").startsWith("'")).toBe(true);
    expect(sanitizeCsvCell("Safe Value")).toBe("Safe Value");
  });

  it("enforces refresh cookie CSRF Origin + X-BizPilot-Client header checks", async () => {
    const noHeader = await request(harness.runtime.app)
      .post("/api/v1/auth/refresh")
      .set("Origin", "http://localhost:3000");
    expect(noHeader.status).toBe(403);

    const badOrigin = await request(harness.runtime.app)
      .post("/api/v1/auth/refresh")
      .set("X-BizPilot-Client", "web")
      .set("Origin", "https://attacker.example.com");
    expect(badOrigin.status).toBe(403);
  });
});
