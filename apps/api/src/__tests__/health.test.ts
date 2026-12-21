import request from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createApp, type AppRuntime } from "../app.js";
import { parseEnv, type AppEnv } from "../config/env.js";
import { createLogger } from "../infrastructure/logger.js";
import { createMetrics } from "../infrastructure/metrics.js";
import type { RedisClient } from "../infrastructure/redis.js";

function buildValidTestRawEnv(
  overrides: Record<string, string | undefined> = {},
): NodeJS.ProcessEnv {
  return {
    NODE_ENV: "test",
    RUN_MODE: "api",
    PORT: "4000",
    API_PUBLIC_URL: "http://localhost:4000",
    WEB_PUBLIC_URL: "http://localhost:3000",
    CORS_ALLOWED_ORIGINS: "http://localhost:3000",
    TRUST_PROXY_HOPS: "1",
    DATABASE_URL: "postgresql://bizpilot:bizpilot@localhost:5432/bizpilot?schema=public",
    DATABASE_POOL_MAX: "10",
    SLOW_QUERY_THRESHOLD_MS: "250",
    REDIS_REQUIRED: "false",
    REDIS_KEY_PREFIX: "bizpilot:",
    JWT_ACCESS_SECRET: "test_access_secret_at_least_32_bytes_long",
    JWT_ACCESS_TTL_SECONDS: "900",
    JWT_REFRESH_SECRET: "test_refresh_secret_at_least_32_bytes_long",
    REFRESH_TOKEN_TTL_DAYS: "30",
    WEBHOOK_ENCRYPTION_KEY: "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef",
    COOKIE_SECURE: "false",
    COOKIE_SAME_SITE: "lax",
    INVITE_TOKEN_TTL_HOURS: "72",
    PASSWORD_RESET_TTL_MINUTES: "30",
    LOGIN_MAX_ATTEMPTS: "5",
    LOGIN_LOCKOUT_MINUTES: "15",
    S3_ENDPOINT: "http://localhost:9000",
    S3_REGION: "us-east-1",
    S3_BUCKET: "bizpilot-assets",
    S3_ACCESS_KEY_ID: "bizpilot_minio",
    S3_SECRET_ACCESS_KEY: "bizpilot_minio_secret",
    S3_FORCE_PATH_STYLE: "true",
    MAX_ATTACHMENT_BYTES: "10485760",
    MAX_LOGO_BYTES: "2097152",
    MAX_CSV_IMPORT_BYTES: "5242880",
    MAX_CSV_IMPORT_ROWS: "10000",
    EMAIL_PROVIDER: "smtp",
    SMTP_HOST: "localhost",
    SMTP_PORT: "1025",
    SMTP_SECURE: "false",
    EMAIL_FROM_NAME: "BizPilot",
    EMAIL_FROM_ADDRESS: "no-reply@bizpilot.local",
    OUTBOX_BATCH_SIZE: "25",
    OUTBOX_MAX_ATTEMPTS: "5",
    AI_PROVIDER: "disabled",
    AI_REQUEST_TIMEOUT_MS: "15000",
    AI_MAX_CALLS_PER_USER_HOUR: "30",
    AI_CIRCUIT_BREAKER_THRESHOLD: "5",
    AI_CIRCUIT_BREAKER_COOLDOWN_MS: "60000",
    PDF_MAX_CONCURRENT_RENDERS: "4",
    PDF_RENDER_TIMEOUT_MS: "15000",
    GRAPHQL_MAX_DEPTH: "3",
    GRAPHQL_MAX_COMPLEXITY: "1000",
    GRAPHQL_MAX_PAGE_SIZE: "100",
    GRAPHQL_INTROSPECTION_ENABLED: "true",
    RATE_LIMIT_AUTH_WINDOW_MS: "900000",
    RATE_LIMIT_AUTH_MAX: "20",
    RATE_LIMIT_PUBLIC_LEAD_WINDOW_MS: "60000",
    RATE_LIMIT_PUBLIC_LEAD_MAX: "30",
    RATE_LIMIT_GRAPHQL_WINDOW_MS: "60000",
    RATE_LIMIT_GRAPHQL_MAX: "300",
    CRON_ENABLED: "false",
    TASK_REMINDER_CRON: "*/5 * * * *",
    OUTBOX_POLL_CRON: "* * * * *",
    STALE_DEAL_CRON: "0 2 * * *",
    RENEWAL_ALERT_CRON: "0 3 * * *",
    CLEANUP_CRON: "30 3 * * *",
    METRICS_BEARER_TOKEN: "test_metrics_token_at_least_16_chars",
    ...overrides,
  };
}

describe("apps/api — fail-fast env validation", () => {
  it("parses valid single-node env cleanly without Redis or AI keys", () => {
    const parsed = parseEnv(buildValidTestRawEnv());
    expect(parsed.REDIS_REQUIRED).toBe(false);
    expect(parsed.REDIS_URL).toBeUndefined();
    expect(parsed.AI_PROVIDER).toBe("disabled");
  });

  it("fails fast on missing/malformed required env vars and conditional provider rules", () => {
    expect(() => parseEnv(buildValidTestRawEnv({ JWT_ACCESS_SECRET: "too-short" }))).toThrow(
      /JWT_ACCESS_SECRET/,
    );
    expect(() => parseEnv(buildValidTestRawEnv({ REDIS_REQUIRED: "true" }))).toThrow(/REDIS_URL/);
    expect(() => parseEnv(buildValidTestRawEnv({ EMAIL_PROVIDER: "resend" }))).toThrow(
      /RESEND_API_KEY/,
    );
    expect(() => parseEnv(buildValidTestRawEnv({ AI_PROVIDER: "gemini" }))).toThrow(
      /GEMINI_API_KEY/,
    );
    expect(() => parseEnv(buildValidTestRawEnv({ AI_PROVIDER: "openai" }))).toThrow(
      /OPENAI_API_KEY/,
    );
  });

  it("strips trailing slashes from API_PUBLIC_URL, WEB_PUBLIC_URL, and CORS_ALLOWED_ORIGINS", () => {
    const parsed = parseEnv(
      buildValidTestRawEnv({
        API_PUBLIC_URL: "https://api.example.com/",
        WEB_PUBLIC_URL: "https://app.example.com///",
        CORS_ALLOWED_ORIGINS: "https://app.example.com/, https://staging.example.com// ",
      }),
    );
    expect(parsed.API_PUBLIC_URL).toBe("https://api.example.com");
    expect(parsed.WEB_PUBLIC_URL).toBe("https://app.example.com");
    expect(parsed.CORS_ALLOWED_ORIGINS).toEqual([
      "https://app.example.com",
      "https://staging.example.com",
    ]);
  });
});

describe("apps/api — health probes, GraphQL & metrics", () => {
  let runtime: AppRuntime;
  let env: AppEnv;
  let postgresHealthy = true;

  beforeAll(async () => {
    env = parseEnv(buildValidTestRawEnv());
    runtime = await createApp({
      env,
      logger: createLogger(env),
      metrics: createMetrics(),
      prisma: {} as Parameters<typeof createApp>[0]["prisma"],
      redis: null,
      checkPostgres: async () => {
        if (!postgresHealthy) {
          throw new Error("DB unreachable");
        }
      },
    });
  });

  afterAll(async () => {
    await runtime.apolloServer.stop();
  });

  it("returns 200 with Cache-Control: no-store on GET and HEAD /health/live without touching DB or Redis", async () => {
    const checkPostgresSpy = vi.fn(async () => {
      throw new Error("DB must not be called by /health/live");
    });
    const pingSpy = vi.fn(async () => {
      throw new Error("Redis must not be called by /health/live");
    });
    const liveEnv = parseEnv(
      buildValidTestRawEnv({
        REDIS_REQUIRED: "true",
        REDIS_URL: "redis://localhost:6379",
      }),
    );
    const liveRuntime = await createApp({
      env: liveEnv,
      logger: createLogger(liveEnv),
      metrics: createMetrics(),
      prisma: {} as Parameters<typeof createApp>[0]["prisma"],
      redis: { ping: pingSpy, call: async () => "OK" } as unknown as RedisClient,
      checkPostgres: checkPostgresSpy,
    });

    try {
      const getRes = await request(liveRuntime.app).get("/health/live");
      expect(getRes.status).toBe(200);
      expect(getRes.headers["cache-control"]).toBe("no-store");
      expect(getRes.body.status).toBe("ok");
      expect(getRes.body.service).toBe("bizpilot-api");

      const headRes = await request(liveRuntime.app).head("/health/live");
      expect(headRes.status).toBe(200);
      expect(headRes.headers["cache-control"]).toBe("no-store");
      expect(headRes.text ?? "").toBe("");

      expect(checkPostgresSpy).not.toHaveBeenCalled();
      expect(pingSpy).not.toHaveBeenCalled();
    } finally {
      await liveRuntime.apolloServer.stop();
    }
  });

  it("reports single-node Redis fallback on GET /health/ready and returns 503 when DB fails", async () => {
    postgresHealthy = true;
    const okRes = await request(runtime.app).get("/health/ready");
    expect(okRes.status).toBe(200);
    expect(okRes.headers["cache-control"]).toBe("no-store");
    expect(okRes.body).toMatchObject({
      status: "ready",
      checks: {
        postgres: "healthy",
        redis: "disabled (single-node)",
      },
    });

    postgresHealthy = false;
    const failRes = await request(runtime.app).get("/health/ready");
    expect(failRes.status).toBe(503);
    expect(failRes.body.status).toBe("not_ready");
    expect(failRes.body.checks.postgres).toBe("unhealthy");
    postgresHealthy = true;
  });

  it("reports healthy or unhealthy Redis when REDIS_URL / REDIS_REQUIRED is configured", async () => {
    const redisEnv = parseEnv(
      buildValidTestRawEnv({
        REDIS_REQUIRED: "true",
        REDIS_URL: "redis://localhost:6379",
      }),
    );
    const mockRedis = {
      ping: async () => "PONG",
      call: async () => "OK",
    } as unknown as RedisClient;

    const redisRuntime = await createApp({
      env: redisEnv,
      logger: createLogger(redisEnv),
      metrics: createMetrics(),
      prisma: {} as Parameters<typeof createApp>[0]["prisma"],
      redis: mockRedis,
      checkPostgres: async () => undefined,
    });

    try {
      const res = await request(redisRuntime.app).get("/health/ready");
      expect(res.status).toBe(200);
      expect(res.body.checks).toEqual({
        postgres: "healthy",
        redis: "healthy",
      });
    } finally {
      await redisRuntime.apolloServer.stop();
    }
  });

  it("answers GraphQL health query and enforces AST depth limits", async () => {
    const res = await request(runtime.app)
      .post("/graphql")
      .send({ query: "{ health serverTime }" });

    expect(res.status).toBe(200);
    expect(res.body.data.health).toBe("ok");
    expect(typeof res.body.data.serverTime).toBe("string");

    const tooDeep = await request(runtime.app)
      .post("/graphql")
      .send({ query: "{ __schema { types { fields { name } } } }" });
    expect(tooDeep.status).toBe(400);
    expect(tooDeep.body.errors[0].message).toContain("exceeds maximum allowed depth");
  });

  it("protects GET /metrics with METRICS_BEARER_TOKEN", async () => {
    const unauth = await request(runtime.app).get("/metrics");
    expect(unauth.status).toBe(401);

    const authRes = await request(runtime.app)
      .get("/metrics")
      .set("Authorization", `Bearer ${env.METRICS_BEARER_TOKEN}`);
    expect(authRes.status).toBe(200);
    expect(authRes.text).toContain("bizpilot_http_request_duration_seconds");
  });
});
