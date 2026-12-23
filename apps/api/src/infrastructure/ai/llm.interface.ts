export type AiProviderName = "gemini" | "openai";
export type AiUsageStatus = "SUCCEEDED" | "FAILED" | "RATE_LIMITED" | "CIRCUIT_OPEN";
export type AiFeatureName = "EMAIL_DRAFT" | "INTERACTION_SUMMARY";
export type CircuitBreakerState = "CLOSED" | "OPEN" | "HALF_OPEN";

export interface LlmAdapterConfig {
  apiKey: string;
  model: string;
}

export interface LlmGenerateJsonInput<TOutput> {
  systemPrompt: string;
  userPrompt: string;
  timeoutMs: number;
  parseOutput: (rawText: string) => TOutput;
}

export interface LlmGenerateResult<TOutput> {
  output: TOutput;
  provider: AiProviderName;
  model: string;
  promptTokens?: number;
  completionTokens?: number;
}

export interface LlmProviderAdapter {
  readonly provider: AiProviderName;
  readonly model: string;
  generateStructured<TOutput>(
    input: LlmGenerateJsonInput<TOutput>,
  ): Promise<LlmGenerateResult<TOutput>>;
}

export interface AiRateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

/**
 * Sliding-window per-user rate limiter contract implemented with Redis in multi-replica
 * production and an in-memory per-user timestamp store when `REDIS_REQUIRED=false`.
 */
export interface AiUserRateLimiter {
  consume(userId: string, maxCallsPerHour: number): Promise<AiRateLimitResult>;
}
