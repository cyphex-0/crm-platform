import { ExternalServiceError } from "@bizpilot/shared";
import type { Logger } from "pino";
import {
  sanitizeEmailErrorText,
  type EmailProviderAdapter,
  type SendEmailInput,
  type SendEmailResult,
} from "./email.interface.js";

const BREVO_SEND_URL = "https://api.brevo.com/v3/smtp/email";
const BREVO_TIMEOUT_MS = 10_000;

interface BrevoApiResponse {
  messageId?: string;
  code?: string;
  message?: string;
}

/**
 * Transactional email adapter backed by Brevo's HTTPS v3 REST API (port 443).
 * Safe for Render Free Web Services where outbound SMTP ports (25/465/587) are blocked.
 */
export class BrevoEmailAdapter implements EmailProviderAdapter {
  constructor(
    private readonly apiKey: string,
    private readonly logger?: Logger,
    private readonly fetchImpl: typeof fetch = fetch,
  ) {
    if (!apiKey || apiKey.trim().length === 0) {
      throw new Error("BREVO_API_KEY is required for BrevoEmailAdapter");
    }
  }

  async send(input: SendEmailInput): Promise<SendEmailResult> {
    const payload: Record<string, unknown> = {
      sender: {
        name: input.fromName,
        email: input.fromAddress,
      },
      to: [{ email: input.to }],
      subject: input.subject,
      htmlContent: input.html,
    };

    if (input.text && input.text.length > 0) {
      payload.textContent = input.text;
    }
    if (input.replyTo) {
      payload.replyTo = { email: input.replyTo };
    }
    if (input.headers && Object.keys(input.headers).length > 0) {
      payload.headers = input.headers;
    }

    try {
      const response = await this.fetchImpl(BREVO_SEND_URL, {
        method: "POST",
        headers: {
          accept: "application/json",
          "content-type": "application/json",
          "api-key": this.apiKey,
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(BREVO_TIMEOUT_MS),
      });

      const rawBody = await response.text();
      let parsed: BrevoApiResponse | null = null;
      if (rawBody.length > 0) {
        try {
          parsed = JSON.parse(rawBody) as BrevoApiResponse;
        } catch {
          parsed = null;
        }
      }

      if (!response.ok) {
        const sanitizedMessage = sanitizeEmailErrorText(
          parsed?.message ?? (rawBody || `HTTP ${response.status}`),
          [this.apiKey],
        );
        const errorCode = parsed?.code
          ? sanitizeEmailErrorText(parsed.code, [this.apiKey], 64)
          : undefined;
        this.logger?.error(
          {
            provider: "brevo",
            statusCode: response.status,
            providerErrorCode: errorCode,
            providerErrorMessage: sanitizedMessage,
          },
          "Brevo API rejected transactional email",
        );
        throw new ExternalServiceError(
          `Brevo rejected transactional email (HTTP ${response.status}): ${sanitizedMessage}`,
          {
            provider: "brevo",
            statusCode: response.status,
            ...(errorCode ? { code: errorCode } : {}),
          },
        );
      }

      const messageId = typeof parsed?.messageId === "string" ? parsed.messageId.trim() : "";
      if (!messageId) {
        this.logger?.error(
          { provider: "brevo", statusCode: response.status },
          "Brevo API response missing messageId",
        );
        throw new ExternalServiceError("Brevo did not return a message identifier", {
          provider: "brevo",
          statusCode: response.status,
        });
      }

      this.logger?.info(
        {
          provider: "brevo",
          statusCode: response.status,
          providerMessageId: messageId,
        },
        "Transactional email dispatched via Brevo API",
      );

      return { providerMessageId: messageId };
    } catch (error) {
      if (error instanceof ExternalServiceError) {
        throw error;
      }
      const rawMessage = error instanceof Error ? error.message : String(error);
      const sanitizedMessage = sanitizeEmailErrorText(rawMessage, [this.apiKey]);
      const errorName = error instanceof Error ? error.name : undefined;
      this.logger?.error(
        {
          provider: "brevo",
          errorName,
          errorMessage: sanitizedMessage,
        },
        "Failed to send transactional email via Brevo API",
      );
      throw new ExternalServiceError(
        `Failed to send email via Brevo API: ${sanitizedMessage}`,
        { provider: "brevo", ...(errorName ? { code: errorName } : {}) },
        error,
      );
    }
  }
}
