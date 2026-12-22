import { existsSync, readFileSync } from "node:fs";
import { createServer } from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Pool, disconnectPrisma, getPrismaClient } from "@bizpilot/database";
import { createApp } from "./app.js";
import { parseEnv } from "./config/env.js";
import { createLogger } from "./infrastructure/logger.js";
import { createMetrics } from "./infrastructure/metrics.js";
import { closeRedisClient, createRedisClient } from "./infrastructure/redis.js";
import { JobScheduler } from "./jobs/scheduler.js";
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

  const scheduler = new JobScheduler({
    env,
    pgPool,
    logger,
    jobs: [],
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
      disconnectUserSockets: async (organizationId, userId) => {
        if (socketRuntime) {
          await socketRuntime.disconnectUserSockets(organizationId, userId);
        }
      },
    });
    apolloServer = runtime.apolloServer;
    httpServer.on("request", runtime.app);
    socketRuntime = createSocketServer({
      httpServer,
      env,
      prisma,
      redis,
      logger,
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
