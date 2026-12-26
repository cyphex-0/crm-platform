import { existsSync, readFileSync } from "node:fs";
import { createServer } from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Pool, disconnectPrisma, getPrismaClient } from "@bizpilot/database";
import { createApp } from "./app.js";
import { parseEnv } from "./config/env.js";
import { createLogger } from "./infrastructure/logger.js";
import { createMetrics } from "./infrastructure/metrics.js";
import { createEmailProvider } from "./infrastructure/email/email.factory.js";
import { EmailOutboxService } from "./infrastructure/email/outbox.service.js";
import { closeRedisClient, createRedisClient } from "./infrastructure/redis.js";
import { runCleanupSweep } from "./jobs/cleanup.job.js";
import { runEmailOutboxSweep } from "./jobs/email-outbox.job.js";
import { runRenewalAlertsSweep } from "./jobs/renewal-alerts.job.js";
import { JobScheduler } from "./jobs/scheduler.js";
import { runStaleDealsSweep } from "./jobs/stale-deals.job.js";
import { runTaskReminderSweep } from "./jobs/task-reminders.job.js";
import { S3StorageService } from "./infrastructure/storage/s3-storage.service.js";
import { AuditLogService } from "./modules/audit-recycle/audit-log.service.js";
import { NotificationService } from "./modules/notifications/notification.service.js";
import { RenewalService } from "./modules/renewals/renewal.service.js";
import { StaleDealRiskService } from "./modules/scoring-risk/stale-deal-risk.service.js";
import { RealtimeEventBus } from "./realtime/event-bus.js";
import { createSocketServer, type SocketRuntime } from "./realtime/socket-server.js";

function loadRootEnvIfUnset(): void {
  if (process.env.NODE_ENV === "test") {
    return;
  }
  const rootEnvPath = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../.env");
  if (!existsSync(rootEnvPath)) {
    return;
  }
  for (const rawLine of readFileSync(rootEnvPath, "utf8").split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) {
      continue;
    }
    const eqIndex = line.indexOf("=");
    if (eqIndex <= 0) {
      continue;
    }
    const key = line.slice(0, eqIndex).trim();
    let value = line.slice(eqIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (process.env[key] === undefined) {
      process.env[key] = value;
    }
  }
}

async function bootstrap(): Promise<void> {
  loadRootEnvIfUnset();
  const env = parseEnv();
  const logger = createLogger(env);
  const metrics = createMetrics();
  const prisma = getPrismaClient({ slowQueryThresholdMs: env.SLOW_QUERY_THRESHOLD_MS });
  const pgPool = new Pool({
    connectionString: env.DATABASE_URL,
    max: env.DATABASE_POOL_MAX,
  });

  const redis = createRedisClient(env, logger);
  if (redis) {
    await redis.connect();
  }

  const storageProvider = new S3StorageService(env);
  if (env.NODE_ENV === "production") {
    if (env.EMAIL_PROVIDER === "smtp") {
      logger.warn(
        { emailProvider: env.EMAIL_PROVIDER, smtpPort: env.SMTP_PORT },
        "EMAIL_PROVIDER=smtp is configured in production; Render Free blocks outbound SMTP ports 25/465/587 — switch to EMAIL_PROVIDER=brevo or EMAIL_PROVIDER=resend for HTTPS delivery",
      );
    }
    const fromDomain = env.EMAIL_FROM_ADDRESS.split("@")[1]?.toLowerCase() ?? "";
    if (
      ["gmail.com", "yahoo.com", "hotmail.com", "outlook.com", "live.com", "icloud.com"].includes(
        fromDomain,
      )
    ) {
      logger.warn(
        { emailFromDomain: fromDomain },
        "EMAIL_FROM_ADDRESS uses a freemail domain; authenticate a custom domain in Brevo/Resend to avoid DMARC rejection or spam placement",
      );
    }
  }
  const emailProvider = createEmailProvider(env, logger);
  const eventBus = new RealtimeEventBus(null);
  const notificationService = new NotificationService(prisma, eventBus, env.GRAPHQL_MAX_PAGE_SIZE);
  const staleDealRiskService = new StaleDealRiskService(
    prisma,
    notificationService,
    eventBus,
    logger,
  );
  const outboxService = new EmailOutboxService(
    prisma,
    emailProvider,
    logger,
    env.EMAIL_FROM_NAME,
    env.EMAIL_FROM_ADDRESS,
    env.OUTBOX_MAX_ATTEMPTS,
    env.OUTBOX_BATCH_SIZE,
  );
  const auditLogService = new AuditLogService(prisma, env.GRAPHQL_MAX_PAGE_SIZE);
  const renewalService = new RenewalService(
    prisma,
    auditLogService,
    notificationService,
    outboxService,
    eventBus,
    env.WEB_PUBLIC_URL,
    logger,
  );

  const scheduler = new JobScheduler({
    env,
    pgPool,
    logger,
    metrics,
    jobs: [
      {
        name: "task-reminders",
        lockKey: "job:task-reminders",
        cronExpression: env.TASK_REMINDER_CRON,
        handler: async () => {
          await runTaskReminderSweep({
            prisma,
            notificationService,
            outboxService,
            webPublicUrl: env.WEB_PUBLIC_URL,
            logger,
          });
        },
      },
      {
        name: "email-outbox",
        lockKey: "job:email-outbox",
        cronExpression: env.OUTBOX_POLL_CRON,
        handler: async () => {
          await runEmailOutboxSweep({
            prisma,
            outboxService,
            batchSize: env.OUTBOX_BATCH_SIZE,
            logger,
          });
        },
      },
      {
        name: "stale-deals",
        lockKey: "job:stale-deals",
        cronExpression: env.STALE_DEAL_CRON,
        handler: async () => {
          await runStaleDealsSweep({
            prisma,
            staleDealRiskService,
            logger,
          });
        },
      },
      {
        name: "renewal-alerts",
        lockKey: "job:renewal-alerts",
        cronExpression: env.RENEWAL_ALERT_CRON,
        handler: async () => {
          await runRenewalAlertsSweep({
            prisma,
            renewalService,
            logger,
          });
        },
      },
      {
        name: "cleanup",
        lockKey: "job:cleanup",
        cronExpression: env.CLEANUP_CRON,
        handler: async () => {
          await runCleanupSweep({
            prisma,
            storage: storageProvider,
            logger,
          });
        },
      },
    ],
  });

  const httpServer = createServer();
  let socketRuntime: SocketRuntime | null = null;
  let apolloServer: Awaited<ReturnType<typeof createApp>>["apolloServer"] | null = null;

  if (env.RUN_MODE === "api" || env.RUN_MODE === "all") {
    const runtime = await createApp({
      env,
      logger,
      metrics,
      prisma,
      redis,
      httpServer,
      eventBus,
      storageProvider,
      emailProvider,
      disconnectUserSockets: async (organizationId, userId) => {
        if (socketRuntime) {
          await socketRuntime.disconnectUserSockets(organizationId, userId);
        }
      },
      getSocketCounts: () =>
        socketRuntime ? socketRuntime.getCounts() : { connections: 0, rooms: 0 },
    });
    apolloServer = runtime.apolloServer;
    httpServer.on("request", runtime.app);
    socketRuntime = createSocketServer({
      httpServer,
      env,
      prisma,
      redis,
      logger,
      metrics,
    });
    runtime.eventBus.attach(socketRuntime.io);

    await new Promise<void>((resolve) => {
      httpServer.listen(env.PORT, "0.0.0.0", () => {
        logger.info(
          { port: env.PORT, host: "0.0.0.0", runMode: env.RUN_MODE },
          "BizPilot API listening",
        );
        resolve();
      });
    });
  } else {
    logger.info({ runMode: env.RUN_MODE }, "BizPilot worker node initialized");
  }

  scheduler.start();

  let shuttingDown = false;
  const shutdown = async (signal: string) => {
    if (shuttingDown) {
      return;
    }
    shuttingDown = true;
    logger.info({ signal }, "Graceful shutdown initiated");

    try {
      await scheduler.stop();
      if (socketRuntime) {
        await socketRuntime.close();
      }
      if (apolloServer) {
        await apolloServer.stop();
      }
      if (httpServer.listening) {
        await new Promise<void>((resolve, reject) => {
          httpServer.close((err) => (err ? reject(err) : resolve()));
        });
      }
      await disconnectPrisma();
      await pgPool.end();
      await closeRedisClient(redis);
      logger.info("Graceful shutdown complete");
      process.exit(0);
    } catch (error) {
      logger.error({ err: error }, "Error during graceful shutdown");
      process.exit(1);
    }
  };

  process.on("SIGTERM", () => {
    void shutdown("SIGTERM");
  });
  process.on("SIGINT", () => {
    void shutdown("SIGINT");
  });
}

bootstrap().catch((error: unknown) => {
  console.error("Fatal API startup error:", error);
  process.exit(1);
});
