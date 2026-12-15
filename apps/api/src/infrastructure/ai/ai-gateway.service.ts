import type { AiRateLimitResult, AiUserRateLimiter } from "./llm.interface.js";
import type { RedisClient } from "../redis.js";

const ONE_HOUR_MS = 60 * 60 * 1000;

/**
 * In-memory per-user sliding-window rate limiter used in single-node mode when `REDIS_URL`
 * is omitted and `REDIS_REQUIRED=false`.
 */
export class InMemoryAiUserRateLimiter implements AiUserRateLimiter {
  private readonly timestampsByUser = new Map<string, number[]>();

  async consume(userId: string, maxCallsPerHour: number): Promise<AiRateLimitResult> {
    const now = Date.now();
    const windowStart = now - ONE_HOUR_MS;
    const existing = (this.timestampsByUser.get(userId) ?? []).filter((ts) => ts > windowStart);

    if (existing.length >= maxCallsPerHour) {
      const oldest = existing[0] ?? now;
      const retryAfterSeconds = Math.max(1, Math.ceil((oldest + ONE_HOUR_MS - now) / 1000));
      this.timestampsByUser.set(userId, existing);
      return { allowed: false, remaining: 0, retryAfterSeconds };
    }

    existing.push(now);
    this.timestampsByUser.set(userId, existing);
    return {
      allowed: true,
      remaining: Math.max(0, maxCallsPerHour - existing.length),
      retryAfterSeconds: 0,
    };
  }
}

export class RedisAiUserRateLimiter implements AiUserRateLimiter {
  constructor(private readonly redis: RedisClient) {}

  async consume(userId: string, maxCallsPerHour: number): Promise<AiRateLimitResult> {
    const now = Date.now();
    const windowStart = now - ONE_HOUR_MS;
    const key = `ai:ratelimit:${userId}`;
    const member = `${now}:${Math.random().toString(36).slice(2, 10)}`;

    const pipeline = this.redis.multi();
    pipeline.zremrangebyscore(key, 0, windowStart);
    pipeline.zcard(key);
    const preCheck = await pipeline.exec();
    const currentCount = Number(preCheck?.[1]?.[1] ?? 0);

    if (currentCount >= maxCallsPerHour) {
      const oldestEntries = await this.redis.zrange(key, 0, 0, "WITHSCORES");
      const oldestScore = Number(oldestEntries[1] ?? now);
      const retryAfterSeconds = Math.max(1, Math.ceil((oldestScore + ONE_HOUR_MS - now) / 1000));
      return { allowed: false, remaining: 0, retryAfterSeconds };
    }

    await this.redis.multi().zadd(key, now, member).pexpire(key, ONE_HOUR_MS).exec();

    return {
      allowed: true,
      remaining: Math.max(0, maxCallsPerHour - (currentCount + 1)),
      retryAfterSeconds: 0,
    };
  }
}

export function createAiUserRateLimiter(redis: RedisClient | null): AiUserRateLimiter {
  return redis ? new RedisAiUserRateLimiter(redis) : new InMemoryAiUserRateLimiter();
}
