import { createServer } from "node:http";
import { Pool, disconnectPrisma, getPrismaClient } from "@bizpilot/database";
import { createApp } from "./app.js";
import { parseEnv } from "./config/env.js";
import { createLogger } from "./infrastructure/logger.js";
import { createMetrics } from "./infrastructure/metrics.js";
import { closeRedisClient, createRedisClient } from "./infrastructure/redis.js";
import { JobScheduler } from "./jobs/scheduler.js";
import { createSocketServer } from "./realtime/socket-server.js";

async function bootstrap(): Promise<void> {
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
  let socketRuntime: ReturnType<typeof createSocketServer> | null = null;
  let apolloServer: Awaited<ReturnType<typeof createApp>>["apolloServer"] | null = null;

  if (env.RUN_MODE === "api" || env.RUN_MODE === "all") {
    const runtime = await createApp({
      env,
      logger,
      metrics,
      prisma,
      redis,
      httpServer,
    });
    apolloServer = runtime.apolloServer;
    httpServer.on("request", runtime.app);
    socketRuntime = createSocketServer({
      httpServer,
      env,
      redis,
      logger,
    });

    await new Promise<void>((resolve) => {
      httpServer.listen(env.PORT, () => {
        logger.info({ port: env.PORT, runMode: env.RUN_MODE }, "BizPilot API listening");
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
