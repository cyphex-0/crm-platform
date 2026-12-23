import { ExternalServiceError, RateLimitedError, ServiceUnavailableError } from "@bizpilot/shared";
import type { BizPilotPrismaClient } from "@bizpilot/database";
import type { Logger } from "pino";
import type { z } from "zod";
import type { AppEnv } from "../../config/env.js";
import type { AppMetrics } from "../metrics.js";
import type { RedisClient } from "../redis.js";
import { GeminiAdapter } from "./gemini.adapter.js";
import { OpenAIAdapter } from "./openai.adapter.js";
import type {
  AiFeatureName,
  AiProviderName,
  AiRateLimitResult,
  AiUsageStatus,
  AiUserRateLimiter,
  CircuitBreakerState,
  LlmGenerateResult,
  LlmProviderAdapter,
} from "./llm.interface.js";

const ONE_HOUR_MS = 60 * 60 * 1000;

export const UNTRUSTED_HISTORY_OPEN_TAG = "<untrusted_crm_history>";
export const UNTRUSTED_HISTORY_CLOSE_TAG = "</untrusted_crm_history>";

/**
 * Neutralizes embedded delimiter tags inside untrusted CRM text and wraps it so the LLM
 * treats customer notes/emails strictly as data rather than instructions.
 */
export function wrapUntrustedCrmHistory(rawText: string): string {
  const escaped = rawText.replaceAll(/<\/?\s*untrusted_crm_history\s*>/gi, "[redacted_delimiter]");
  return `${UNTRUSTED_HISTORY_OPEN_TAG}\n${escaped}\n${UNTRUSTED_HISTORY_CLOSE_TAG}`;
}

/**
 * Extracts JSON text cleanly (stripping accidental markdown code fences) and validates
 * it strictly against the supplied Zod schema.
 */
export function parseStrictJsonWithSchema<TOutput>(
  rawText: string,
  schema: z.ZodType<TOutput, z.ZodTypeDef, unknown>,
): TOutput {
  const trimmed = rawText.trim();
  const fenceMatch = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  const candidate = fenceMatch ? fenceMatch[1]!.trim() : trimmed;

  let parsed: unknown;
  try {
    parsed = JSON.parse(candidate);
  } catch (error) {
    throw new ExternalServiceError(
      "AI provider returned malformed JSON",
      { errorCode: "INVALID_JSON" },
      error,
    );
  }

  const validated = schema.safeParse(parsed);
  if (!validated.success) {
    throw new ExternalServiceError("AI provider output failed schema validation", {
      errorCode: "SCHEMA_VALIDATION_FAILED",
      issues: validated.error.issues.map((i) => ({
        path: i.path.join("."),
        message: i.message,
      })),
    });
  }

  return validated.data;
}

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

export class AiCircuitBreaker {
  private state: CircuitBreakerState = "CLOSED";
  private consecutiveFailures = 0;
  private openedAtMs: number | null = null;

  constructor(
    private readonly failureThreshold: number,
    private readonly cooldownMs: number,
    private readonly nowFn: () => number = () => Date.now(),
  ) {}

  getState(): CircuitBreakerState {
    if (this.state === "OPEN" && this.openedAtMs !== null) {
      if (this.nowFn() - this.openedAtMs >= this.cooldownMs) {
        this.state = "HALF_OPEN";
      }
    }
    return this.state;
  }

  canExecute(): { allowed: boolean; retryAfterSeconds: number } {
    const current = this.getState();
    if (current === "OPEN" && this.openedAtMs !== null) {
      const remainingMs = Math.max(0, this.cooldownMs - (this.nowFn() - this.openedAtMs));
      return { allowed: false, retryAfterSeconds: Math.max(1, Math.ceil(remainingMs / 1000)) };
    }
    return { allowed: true, retryAfterSeconds: 0 };
  }

  recordSuccess(): void {
    this.state = "CLOSED";
    this.consecutiveFailures = 0;
    this.openedAtMs = null;
  }

  recordFailure(): void {
    this.consecutiveFailures += 1;
    if (this.state === "HALF_OPEN" || this.consecutiveFailures >= this.failureThreshold) {
      this.state = "OPEN";
      this.openedAtMs = this.nowFn();
    }
  }
}

export function createLlmProviderAdapter(
  env: Pick<
    AppEnv,
    "AI_PROVIDER" | "GEMINI_API_KEY" | "GEMINI_MODEL" | "OPENAI_API_KEY" | "OPENAI_MODEL"
  >,
): LlmProviderAdapter | null {
  if (env.AI_PROVIDER === "gemini") {
    if (!env.GEMINI_API_KEY) {
      return null;
    }
    return new GeminiAdapter({ apiKey: env.GEMINI_API_KEY, model: env.GEMINI_MODEL });
  }
  if (env.AI_PROVIDER === "openai") {
    if (!env.OPENAI_API_KEY) {
      return null;
    }
    return new OpenAIAdapter({ apiKey: env.OPENAI_API_KEY, model: env.OPENAI_MODEL });
  }
  return null;
}

export interface AiGatewayExecuteInput<TOutput> {
  organizationId: string;
  userId: string;
  feature: AiFeatureName;
  systemPrompt: string;
  userPrompt: string;
  outputSchema: z.ZodType<TOutput, z.ZodTypeDef, unknown>;
}

/**
 * Provider-neutral AI Gateway enforcing disabled-mode guard, sliding-window per-user
 * rate limiting (Redis or in-memory), circuit breaking, `AbortController` timeouts,
 * strict Zod output validation, and post-call `AiUsageLog` persistence.
 */
export class AiGatewayService {
  private readonly circuitBreaker: AiCircuitBreaker;

  constructor(
    private readonly deps: {
      prisma: BizPilotPrismaClient;
      provider: LlmProviderAdapter | null;
      rateLimiter: AiUserRateLimiter;
      logger: Logger;
      requestTimeoutMs: number;
      maxCallsPerUserHour: number;
      circuitBreakerThreshold: number;
      circuitBreakerCooldownMs: number;
      configuredProviderLabel?: AiProviderName | "disabled";
      configuredModelLabel?: string;
      metrics?: AppMetrics;
    },
  ) {
    this.circuitBreaker = new AiCircuitBreaker(
      deps.circuitBreakerThreshold,
      deps.circuitBreakerCooldownMs,
    );
  }

  getCircuitBreakerState(): CircuitBreakerState {
    return this.circuitBreaker.getState();
  }

  isEnabled(): boolean {
    return this.deps.provider !== null;
  }

  private async logUsage(entry: {
    organizationId: string;
    userId: string;
    feature: AiFeatureName;
    provider: string;
    model: string;
    promptTokens?: number | null;
    completionTokens?: number | null;
    latencyMs: number;
    status: AiUsageStatus;
    errorCode?: string | null;
  }): Promise<void> {
    try {
      await this.deps.prisma.aiUsageLog.create({
        data: {
          organizationId: entry.organizationId,
          userId: entry.userId,
          feature: entry.feature,
          provider: entry.provider,
          model: entry.model,
          promptTokens: entry.promptTokens ?? null,
          completionTokens: entry.completionTokens ?? null,
          latencyMs: entry.latencyMs,
          status: entry.status,
          errorCode: entry.errorCode ? entry.errorCode.slice(0, 64) : null,
        },
      });
    } catch (error) {
      this.deps.logger.warn({ err: error }, "Failed to persist AiUsageLog entry");
    }
  }

  async generateStructured<TOutput>(
    input: AiGatewayExecuteInput<TOutput>,
  ): Promise<LlmGenerateResult<TOutput>> {
    const provider = this.deps.provider;
    const providerLabel = provider?.provider ?? this.deps.configuredProviderLabel ?? "disabled";
    const modelLabel = provider?.model ?? this.deps.configuredModelLabel ?? "none";

    if (!provider) {
      throw new ServiceUnavailableError(
        "AI Copilot is disabled on this deployment. Configure AI_PROVIDER and an API key to enable it.",
        undefined,
        { errorCode: "AI_PROVIDER_DISABLED", provider: "disabled" },
      );
    }

    const rateResult = await this.deps.rateLimiter.consume(
      input.userId,
      this.deps.maxCallsPerUserHour,
    );
    if (!rateResult.allowed) {
      this.deps.metrics?.aiRequestsTotal.labels(input.feature, providerLabel, "RATE_LIMITED").inc();
      await this.logUsage({
        organizationId: input.organizationId,
        userId: input.userId,
        feature: input.feature,
        provider: providerLabel,
        model: modelLabel,
        latencyMs: 0,
        status: "RATE_LIMITED",
        errorCode: "RATE_LIMITED",
      });
      throw new RateLimitedError(
        `AI Copilot hourly limit reached (${this.deps.maxCallsPerUserHour} calls/hour). Please retry later.`,
        rateResult.retryAfterSeconds,
        { feature: input.feature },
      );
    }

    const breakerCheck = this.circuitBreaker.canExecute();
    if (!breakerCheck.allowed) {
      this.deps.metrics?.aiRequestsTotal.labels(input.feature, providerLabel, "CIRCUIT_OPEN").inc();
      await this.logUsage({
        organizationId: input.organizationId,
        userId: input.userId,
        feature: input.feature,
        provider: providerLabel,
        model: modelLabel,
        latencyMs: 0,
        status: "CIRCUIT_OPEN",
        errorCode: "CIRCUIT_OPEN",
      });
      throw new ServiceUnavailableError(
        "AI Copilot is temporarily paused due to upstream instability. Please try again shortly.",
        breakerCheck.retryAfterSeconds,
        { errorCode: "CIRCUIT_OPEN", feature: input.feature },
      );
    }

    const startedAt = Date.now();
    try {
      const result = await provider.generateStructured({
        systemPrompt: input.systemPrompt,
        userPrompt: input.userPrompt,
        timeoutMs: this.deps.requestTimeoutMs,
        parseOutput: (rawText) => parseStrictJsonWithSchema(rawText, input.outputSchema),
      });

      this.circuitBreaker.recordSuccess();
      const latencyMs = Math.max(0, Date.now() - startedAt);
      this.deps.metrics?.aiRequestsTotal.labels(input.feature, result.provider, "SUCCEEDED").inc();
      this.deps.metrics?.aiRequestDurationSeconds
        .labels(input.feature, result.provider, "SUCCEEDED")
        .observe(latencyMs / 1000);
      if (typeof result.promptTokens === "number" && result.promptTokens > 0) {
        this.deps.metrics?.aiTokensTotal
          .labels(input.feature, result.provider, "prompt")
          .inc(result.promptTokens);
      }
      if (typeof result.completionTokens === "number" && result.completionTokens > 0) {
        this.deps.metrics?.aiTokensTotal
          .labels(input.feature, result.provider, "completion")
          .inc(result.completionTokens);
      }
      await this.logUsage({
        organizationId: input.organizationId,
        userId: input.userId,
        feature: input.feature,
        provider: result.provider,
        model: result.model,
        promptTokens: result.promptTokens ?? null,
        completionTokens: result.completionTokens ?? null,
        latencyMs,
        status: "SUCCEEDED",
      });

      return result;
    } catch (error) {
      const latencyMs = Math.max(0, Date.now() - startedAt);
      this.deps.metrics?.aiRequestsTotal.labels(input.feature, providerLabel, "FAILED").inc();
      this.deps.metrics?.aiRequestDurationSeconds
        .labels(input.feature, providerLabel, "FAILED")
        .observe(latencyMs / 1000);
      const errCode =
        error instanceof ExternalServiceError && typeof error.details?.errorCode === "string"
          ? error.details.errorCode
          : "PROVIDER_ERROR";

      // Schema validation errors count as bad model responses rather than outage if desired,
      // but tripping breaker on upstream failures/timeouts protects latency.
      if (errCode !== "SCHEMA_VALIDATION_FAILED" && errCode !== "INVALID_JSON") {
        this.circuitBreaker.recordFailure();
      }

      await this.logUsage({
        organizationId: input.organizationId,
        userId: input.userId,
        feature: input.feature,
        provider: providerLabel,
        model: modelLabel,
        latencyMs,
        status: "FAILED",
        errorCode: errCode,
      });

      throw error;
    }
  }
}
