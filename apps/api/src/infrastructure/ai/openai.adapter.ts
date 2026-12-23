import OpenAI from "openai";
import { ExternalServiceError } from "@bizpilot/shared";
import type {
  LlmAdapterConfig,
  LlmGenerateJsonInput,
  LlmGenerateResult,
  LlmProviderAdapter,
} from "./llm.interface.js";

/**
 * OpenAI structured JSON adapter using `openai`.
 * Accepts `{ apiKey, model }` via constructor for optional per-org BYOK layering.
 */
export class OpenAIAdapter implements LlmProviderAdapter {
  public readonly provider = "openai" as const;
  public readonly model: string;
  private readonly client: OpenAI;

  constructor(config: LlmAdapterConfig) {
    this.model = config.model;
    this.client = new OpenAI({ apiKey: config.apiKey });
  }

  async generateStructured<TOutput>(
    input: LlmGenerateJsonInput<TOutput>,
  ): Promise<LlmGenerateResult<TOutput>> {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), input.timeoutMs);

    try {
      const completion = await this.client.chat.completions.create(
        {
          model: this.model,
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: input.systemPrompt },
            { role: "user", content: input.userPrompt },
          ],
        },
        { signal: controller.signal },
      );

      const rawText = completion.choices[0]?.message?.content?.trim() ?? "";
      if (!rawText) {
        throw new ExternalServiceError("AI provider returned an empty response", {
          provider: this.provider,
          errorCode: "EMPTY_RESPONSE",
        });
      }

      const output = input.parseOutput(rawText);
      return {
        output,
        provider: this.provider,
        model: this.model,
        promptTokens: completion.usage?.prompt_tokens,
        completionTokens: completion.usage?.completion_tokens,
      };
    } catch (error) {
      if (error instanceof ExternalServiceError) {
        throw error;
      }
      const isTimeout =
        error instanceof Error &&
        (error.name === "AbortError" || error.name === "APIUserAbortError");
      throw new ExternalServiceError(
        isTimeout
          ? "AI provider request timed out"
          : error instanceof Error
            ? `OpenAI request failed: ${error.message}`
            : "OpenAI request failed",
        {
          provider: this.provider,
          errorCode: isTimeout ? "TIMEOUT" : "PROVIDER_ERROR",
        },
        error,
      );
    } finally {
      clearTimeout(timeoutId);
    }
  }
}
