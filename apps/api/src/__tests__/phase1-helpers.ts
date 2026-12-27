import { createServer, type Server as HttpServer } from "node:http";
import { getPrismaClient, type BizPilotPrismaClient } from "@bizpilot/database";
import { createApp, type AppRuntime } from "../app.js";
import { parseEnv, type AppEnv } from "../config/env.js";
import type { LlmProviderAdapter } from "../infrastructure/ai/llm.interface.js";
import type { EmailProviderAdapter } from "../infrastructure/email/email.interface.js";
import type { GoogleOidcAdapter } from "../modules/auth/google-oauth.service.js";
import { createLogger } from "../infrastructure/logger.js";
import { createMetrics } from "../infrastructure/metrics.js";
import { createSocketServer, type SocketRuntime } from "../realtime/socket-server.js";

export function buildLiveTestEnv(overrides: Record<string, string | undefined> = {}): AppEnv {
  return parseEnv({
    ...process.env,
    NODE_ENV: "test",
    RUN_MODE: "all",
    PORT: "4000",
    API_PUBLIC_URL: "http://localhost:4000",
    WEB_PUBLIC_URL: "http://localhost:3000",
    CORS_ALLOWED_ORIGINS: "http://localhost:3000",
    TRUST_PROXY_HOPS: "1",
    REDIS_REQUIRED: "false",
    COOKIE_DOMAIN: "localhost",
    COOKIE_SECURE: "false",
    COOKIE_SAME_SITE: "lax",
    EMAIL_PROVIDER: "smtp",
    SMTP_HOST: process.env.SMTP_HOST ?? "localhost",
    SMTP_PORT: process.env.SMTP_PORT ?? "1025",
    SMTP_SECURE: "false",
    EMAIL_FROM_NAME: "BizPilot Test",
    EMAIL_FROM_ADDRESS: "no-reply@bizpilot.local",
    RATE_LIMIT_AUTH_MAX: "200",
    RATE_LIMIT_GRAPHQL_MAX: "1000",
    CRON_ENABLED: "false",
    ...overrides,
  });
}

export interface LiveTestHarness {
  env: AppEnv;
  prisma: BizPilotPrismaClient;
  runtime: AppRuntime;
  httpServer?: HttpServer;
  socketRuntime?: SocketRuntime;
  baseUrl?: string;
  close: () => Promise<void>;
}

export async function createLiveTestHarness(options?: {
  envOverrides?: Record<string, string | undefined>;
  withSocketServer?: boolean;
  llmProvider?: LlmProviderAdapter | null;
  emailProvider?: EmailProviderAdapter;
  googleOidcAdapter?: GoogleOidcAdapter;
}): Promise<LiveTestHarness> {
  const env = buildLiveTestEnv(options?.envOverrides);
  const logger = createLogger(env);
  const metrics = createMetrics();
  const prisma = getPrismaClient({ slowQueryThresholdMs: env.SLOW_QUERY_THRESHOLD_MS });

  let socketRuntime: SocketRuntime | undefined;
  let httpServer: HttpServer | undefined;

  if (options?.withSocketServer) {
    httpServer = createServer();
  }

  const runtime = await createApp({
    env,
    logger,
    metrics,
    prisma,
    redis: null,
    httpServer,
    emailProvider: options?.emailProvider,
    googleOidcAdapter: options?.googleOidcAdapter,
    llmProvider: options?.llmProvider,
    disconnectUserSockets: async (organizationId, userId) => {
      if (socketRuntime) {
        await socketRuntime.disconnectUserSockets(organizationId, userId);
      }
    },
  });

  let baseUrl: string | undefined;
  if (httpServer) {
    httpServer.on("request", runtime.app);
    socketRuntime = createSocketServer({
      httpServer,
      env,
      prisma,
      redis: null,
      logger,
    });
    await new Promise<void>((resolve) => {
      httpServer!.listen(0, "127.0.0.1", () => resolve());
    });
    const addr = httpServer.address();
    if (addr && typeof addr === "object") {
      baseUrl = `http://127.0.0.1:${addr.port}`;
    }
  }

  return {
    env,
    prisma,
    runtime,
    httpServer,
    socketRuntime,
    baseUrl,
    close: async () => {
      if (socketRuntime) {
        await socketRuntime.close();
      }
      await runtime.apolloServer.stop();
      if (httpServer && httpServer.listening) {
        await new Promise<void>((resolve, reject) => {
          httpServer!.close((err) => (err ? reject(err) : resolve()));
        });
      }
    },
  };
}

/**
 * Valid 1x1 transparent PNG binary buffer for real magic-byte & S3 streaming tests.
 */
export function createValidPngBuffer(): Buffer {
  return Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=",
    "base64",
  );
}

interface MailpitListResponse {
  messages?: Array<{
    ID: string;
    Subject: string;
    To?: Array<{ Address: string }>;
  }>;
}

export interface MailpitMessageDetail {
  ID: string;
  Subject: string;
  HTML: string;
  Text: string;
}

export async function waitForMailpitMessage(
  recipientEmail: string,
  subjectIncludes?: string,
  timeoutMs = 10_000,
): Promise<MailpitMessageDetail> {
  const mailpitUrl = process.env.MAILPIT_URL ?? "http://localhost:8025";
  const deadline = Date.now() + timeoutMs;
  const target = recipientEmail.toLowerCase();

  while (Date.now() < deadline) {
    const res = await fetch(`${mailpitUrl}/api/v1/messages?limit=50`);
    if (res.ok) {
      const payload = (await res.json()) as MailpitListResponse;
      const match = payload.messages?.find(
        (msg) =>
          msg.To?.some((to) => to.Address.toLowerCase() === target) &&
          (!subjectIncludes || msg.Subject.includes(subjectIncludes)),
      );
      if (match) {
        const detailRes = await fetch(`${mailpitUrl}/api/v1/message/${match.ID}`);
        if (detailRes.ok) {
          return (await detailRes.json()) as MailpitMessageDetail;
        }
      }
    }
    await new Promise((r) => setTimeout(r, 200));
  }

  throw new Error(`Timed out waiting for Mailpit email to ${recipientEmail}`);
}
