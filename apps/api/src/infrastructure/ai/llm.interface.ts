export interface LlmGenerateJsonInput<TOutput> {
  systemPrompt: string;
  userPrompt: string;
  timeoutMs: number;
  parseOutput: (rawText: string) => TOutput;
}

export interface LlmGenerateResult<TOutput> {
  output: TOutput;
  provider: "gemini" | "openai";
  model: string;
  promptTokens?: number;
  completionTokens?: number;
}

export interface LlmProviderAdapter {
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
