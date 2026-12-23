import { GoogleGenAI } from "@google/genai";
import { ExternalServiceError } from "@bizpilot/shared";
import type {
  LlmAdapterConfig,
  LlmGenerateJsonInput,
  LlmGenerateResult,
  LlmProviderAdapter,
} from "./llm.interface.js";

/**
 * Google Gemini structured JSON adapter using `@google/genai`.
 * Accepts `{ apiKey, model }` via constructor for optional per-org BYOK layering.
 */
export class GeminiAdapter implements LlmProviderAdapter {
  public readonly provider = "gemini" as const;
  public readonly model: string;
  private readonly client: GoogleGenAI;

  constructor(config: LlmAdapterConfig) {
    this.model = config.model;
    this.client = new GoogleGenAI({ apiKey: config.apiKey });
  }

  async generateStructured<TOutput>(
    input: LlmGenerateJsonInput<TOutput>,
  ): Promise<LlmGenerateResult<TOutput>> {
    const controller = new AbortController();
    let timeoutId: ReturnType<typeof setTimeout> | undefined;

    const timeoutPromise = new Promise<never>((_, reject) => {
      timeoutId = setTimeout(() => {
        controller.abort();
        reject(
          new ExternalServiceError("AI provider request timed out", {
            provider: this.provider,
            timeoutMs: input.timeoutMs,
            errorCode: "TIMEOUT",
          }),
        );
      }, input.timeoutMs);
    });

    try {
      const response = await Promise.race([
        this.client.models.generateContent({
          model: this.model,
          contents: input.userPrompt,
          config: {
            systemInstruction: input.systemPrompt,
            responseMimeType: "application/json",
          },
        }),
        timeoutPromise,
      ]);

      const rawText = response.text?.trim() ?? "";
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
        promptTokens: response.usageMetadata?.promptTokenCount,
        completionTokens: response.usageMetadata?.candidatesTokenCount,
      };
    } catch (error) {
      if (error instanceof ExternalServiceError) {
        throw error;
      }
      throw new ExternalServiceError(
        error instanceof Error
          ? `Gemini request failed: ${error.message}`
          : "Gemini request failed",
        {
          provider: this.provider,
          errorCode:
            error instanceof Error && error.name === "AbortError" ? "TIMEOUT" : "PROVIDER_ERROR",
        },
        error,
      );
    } finally {
      if (timeoutId !== undefined) {
        clearTimeout(timeoutId);
      }
    }
  }
}
