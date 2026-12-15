import { RateLimitedError } from "@bizpilot/shared";
import rateLimit, { type RateLimitRequestHandler } from "express-rate-limit";
import { RedisStore, type RedisReply } from "rate-limit-redis";
import type { RedisClient } from "../infrastructure/redis.js";

export interface RateLimiterOptions {
  windowMs: number;
  max: number;
  prefix: string;
  redis: RedisClient | null;
}

/**
 * Builds an Express rate limiter backed by Redis in multi-replica mode and falling back
 * cleanly to express-rate-limit's in-memory store when `redis` is `null` (single-node mode).
 */
export function createRateLimiter(options: RateLimiterOptions): RateLimitRequestHandler {
  const store = options.redis
    ? new RedisStore({
        prefix: options.prefix,
        sendCommand: (...args: string[]) =>
          options.redis!.call(args[0] ?? "", ...args.slice(1)) as Promise<RedisReply>,
      })
    : undefined;

  return rateLimit({
    windowMs: options.windowMs,
    limit: options.max,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    store,
    handler: (_req, _res, next) => {
      const retryAfterSeconds = Math.max(1, Math.ceil(options.windowMs / 1000));
      next(new RateLimitedError("Too many requests; please try again later", retryAfterSeconds));
    },
  });
}
