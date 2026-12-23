import { createServer } from "node:http";
import { randomUUID } from "node:crypto";
import { Pool, disconnectPrisma, withAdvisoryLock } from "@bizpilot/database";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  AiGatewayService,
  InMemoryAiUserRateLimiter,
} from "../infrastructure/ai/ai-gateway.service.js";
import type { LlmProviderAdapter } from "../infrastructure/ai/llm.interface.js";
import { createLogger } from "../infrastructure/logger.js";
import { createMetrics } from "../infrastructure/metrics.js";
import { JobScheduler } from "../jobs/scheduler.js";
import { z } from "zod";
import { createLiveTestHarness, type LiveTestHarness } from "./phase1-helpers.js";

describe("Phase 9: Prometheus Observability (/metrics) & Graceful Shutdown Drill", () => {
  let harness: LiveTestHarness;
  let pgPool: Pool;

  beforeAll(async () => {
    harness = await createLiveTestHarness();
    pgPool = new Pool({ connectionString: process.env.DATABASE_URL, max: 4 });
  });

  afterAll(async () => {
    await pgPool.end();
    await harness.close();
    await disconnectPrisma();
  });

  it("gates /metrics behind METRICS_BEARER_TOKEN and exposes all required Prometheus metric families", async () => {
    const suffix = randomUUID().slice(0, 8);
    const regRes = await request(harness.runtime.app)
      .post("/api/v1/auth/register-workspace")
      .send({
        organizationName: `Metrics Org ${suffix}`,
        fullName: "Metrics Admin",
        email: `metrics-${suffix}@example.com`,
        password: "Password123!",
      });
    expect(regRes.status).toBe(201);
    const orgId = regRes.body.organization.id as string;
    const userId = regRes.body.user.id as string;
    const token = regRes.body.accessToken as string;

    // 1. Unauthorized without token or with wrong token
    const noTokenRes = await request(harness.runtime.app).get("/metrics");
    expect(noTokenRes.status).toBe(401);
    const badTokenRes = await request(harness.runtime.app)
      .get("/metrics")
      .set("Authorization", "Bearer wrong-token");
    expect(badTokenRes.status).toBe(401);

    // 2. Generate GraphQL ok + error operations
    await request(harness.runtime.app)
      .post("/graphql")
      .set("Authorization", `Bearer ${token}`)
      .send({ query: "query MetricsHealth { __typename }" });
    await request(harness.runtime.app)
      .post("/graphql")
      .set("Authorization", `Bearer ${token}`)
      .send({ query: "query MetricsError { nonExistentField }" });

    // 3. Seed one PENDING and one DEAD_LETTER EmailOutbox row
    await harness.prisma.emailOutbox.createMany({
      data: [
        {
          organizationId: orgId,
          toEmail: "pending@example.com",
          subject: "Pending",
          htmlBody: "<p>Pending</p>",
          textBody: "Pending",
          status: "PENDING",
        },
        {
          organizationId: orgId,
          toEmail: "dead@example.com",
          subject: "Dead",
          htmlBody: "<p>Dead</p>",
          textBody: "Dead",
          status: "DEAD_LETTER",
        },
      ],
    });

    // 4. Exercise AI gateway metrics on an isolated metrics instance
    const metrics = createMetrics();
    const logger = createLogger(harness.env);
    const fakeLlm: LlmProviderAdapter = {
      provider: "gemini",
      model: "gemini-2.5-flash",
      async generateStructured(input) {
        return {
          output: input.parseOutput(JSON.stringify({ ok: true })),
          provider: "gemini",
          model: "gemini-2.5-flash",
          promptTokens: 120,
          completionTokens: 45,
        };
      },
    };
    const aiGateway = new AiGatewayService({
      prisma: harness.prisma,
      provider: fakeLlm,
      rateLimiter: new InMemoryAiUserRateLimiter(),
      logger,
      requestTimeoutMs: 5000,
      maxCallsPerUserHour: 30,
      circuitBreakerThreshold: 5,
      circuitBreakerCooldownMs: 60000,
      metrics,
    });
    await aiGateway.generateStructured({
      organizationId: orgId,
      userId,
      feature: "INTERACTION_SUMMARY",
      systemPrompt: "test",
      userPrompt: "test",
      outputSchema: z.object({ ok: z.boolean() }),
    });
    const aiText = await metrics.registry.metrics();
    expect(aiText).toContain(
      'bizpilot_ai_requests_total{feature="INTERACTION_SUMMARY",provider="gemini",status="SUCCEEDED"} 1',
    );
    expect(aiText).toContain(
      'bizpilot_ai_tokens_total{feature="INTERACTION_SUMMARY",provider="gemini",type="prompt"} 120',
    );
    expect(aiText).toContain(
      'bizpilot_ai_tokens_total{feature="INTERACTION_SUMMARY",provider="gemini",type="completion"} 45',
    );
    expect(aiText).toContain("bizpilot_ai_request_duration_seconds_bucket");

    // 5. Scrape live app /metrics with valid Bearer token
    const metricsRes = await request(harness.runtime.app)
      .get("/metrics")
      .set("Authorization", `Bearer ${harness.env.METRICS_BEARER_TOKEN}`);
    expect(metricsRes.status).toBe(200);
    expect(metricsRes.headers["cache-control"]).toBe("no-store");
    expect(metricsRes.text).toContain("bizpilot_http_request_duration_seconds_bucket");
    expect(metricsRes.text).toContain("bizpilot_graphql_operations_total");
    expect(metricsRes.text).toContain("bizpilot_graphql_operation_duration_seconds_bucket");
    expect(metricsRes.text).toContain("bizpilot_socketio_active_connections");
    expect(metricsRes.text).toContain("bizpilot_socketio_active_rooms");
    expect(metricsRes.text).toContain("bizpilot_email_outbox_pending");
    expect(metricsRes.text).toContain("bizpilot_email_outbox_dead_letter");
    expect(metricsRes.text).toContain("bizpilot_ai_requests_total");
    expect(metricsRes.text).toContain("bizpilot_ai_tokens_total");
  });

  it("completes in-flight HTTP request and releases advisory lock cleanly during graceful shutdown drill", async () => {
    const logger = createLogger(harness.env);
    const metrics = createMetrics();
    const lockKey = `job:shutdown-drill-${randomUUID().slice(0, 8)}`;

    let lockAcquiredResolve!: () => void;
    const lockAcquired = new Promise<void>((resolve) => {
      lockAcquiredResolve = resolve;
    });

    let finishTickResolve!: () => void;
    const finishTick = new Promise<void>((resolve) => {
      finishTickResolve = resolve;
    });

    const scheduler = new JobScheduler({
      env: { RUN_MODE: "all", CRON_ENABLED: true },
      pgPool,
      logger,
      metrics,
      jobs: [],
    });

    let requestReceivedResolve!: () => void;
    const requestReceived = new Promise<void>((resolve) => {
      requestReceivedResolve = resolve;
    });

    // Simulate an in-flight HTTP request taking 120ms to finish cleanly on drain
    const server = createServer((_req, res) => {
      requestReceivedResolve();
      setTimeout(() => {
        res.statusCode = 200;
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify({ ok: true }));
      }, 120);
    });

    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
    const address = server.address();
    const port = typeof address === "object" && address ? address.port : 0;

    // Start an in-flight advisory-locked DB tick
    const tickPromise = withAdvisoryLock(pgPool, lockKey, async () => {
      lockAcquiredResolve();
      await finishTick;
      return "done";
    });
    await lockAcquired;

    // Start an in-flight HTTP request and wait until the server has accepted it before shutdown
    const inflightHttpPromise = fetch(`http://127.0.0.1:${port}/health`).then(async (r) => ({
      status: r.status,
      body: await r.json(),
    }));
    await requestReceived;

    // Initiate graceful shutdown sequence (stop accepting new requests, drain active work, release lock)
    const shutdownPromise = (async () => {
      await scheduler.stop();
      // Finish the in-flight cron tick cleanly
      finishTickResolve();
      const tickOutcome = await tickPromise;
      expect(tickOutcome.acquired).toBe(true);
      await new Promise<void>((resolve, reject) =>
        server.close((err) => (err ? reject(err) : resolve())),
      );
    })();

    const [httpResult] = await Promise.all([inflightHttpPromise, shutdownPromise]);
    expect(httpResult.status).toBe(200);
    expect(httpResult.body).toEqual({ ok: true });

    // Confirm advisory lock is cleanly released and immediately re-acquirable by a new pool connection
    const reacquire = await withAdvisoryLock(pgPool, lockKey, async () => "reacquired");
    expect(reacquire.acquired).toBe(true);
    if (reacquire.acquired) {
      expect(reacquire.result).toBe("reacquired");
    }
  });
});
