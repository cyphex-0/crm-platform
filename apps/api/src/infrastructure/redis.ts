import { Redis } from "ioredis";
import type { Logger } from "pino";
import type { AppEnv } from "../config/env.js";

export type RedisClient = Redis;

export type RedisReadinessStatus =
  | { status: "healthy" }
  | { status: "unhealthy"; detail: string }
  | { status: "disabled"; detail: "disabled (single-node)" };

/**
 * Creates an `ioredis` client when `REDIS_URL` is configured, or returns `null` cleanly
 * in single-node mode (`REDIS_REQUIRED=false` and `REDIS_URL` omitted).
 */
export function createRedisClient(
  env: Pick<AppEnv, "REDIS_REQUIRED" | "REDIS_URL" | "REDIS_KEY_PREFIX">,
  logger: Logger,
): RedisClient | null {
  if (!env.REDIS_URL) {
    if (env.REDIS_REQUIRED) {
      throw new Error("REDIS_URL must be configured when REDIS_REQUIRED=true");
    }
    logger.info("REDIS_URL not set with REDIS_REQUIRED=false; running in single-node memory mode");
    return null;
  }

  const client = new Redis(env.REDIS_URL, {
    keyPrefix: env.REDIS_KEY_PREFIX,
    maxRetriesPerRequest: null,
    lazyConnect: true,
    enableReadyCheck: true,
    keepAlive: 10000,
    retryStrategy: (times) => Math.min(times * 250, 5000),
  });

  client.on("error", (err) => {
    logger.error({ err }, "Redis client error");
  });

  return client;
}

export async function checkRedisReadiness(
  redis: RedisClient | null,
  env: Pick<AppEnv, "REDIS_REQUIRED" | "REDIS_URL">,
): Promise<RedisReadinessStatus> {
  if (!redis) {
    if (env.REDIS_REQUIRED || env.REDIS_URL) {
      return { status: "unhealthy", detail: "Redis client is not initialized" };
    }
    return { status: "disabled", detail: "disabled (single-node)" };
  }

  try {
    const pong = await redis.ping();
    return pong === "PONG"
      ? { status: "healthy" }
      : { status: "unhealthy", detail: `Unexpected ping response: ${pong}` };
  } catch (error) {
    return {
      status: "unhealthy",
      detail: error instanceof Error ? error.message : "Redis ping failed",
    };
  }
}

export async function closeRedisClient(redis: RedisClient | null): Promise<void> {
  if (!redis) {
    return;
  }
  try {
    await redis.quit();
  } catch {
    redis.disconnect();
  }
}
