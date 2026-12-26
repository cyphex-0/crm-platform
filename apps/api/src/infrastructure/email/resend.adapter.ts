import { ExternalServiceError } from "@bizpilot/shared";
import type { Logger } from "pino";
import { Resend } from "resend";
import {
  sanitizeEmailErrorText,
  type EmailProviderAdapter,
  type SendEmailInput,
  type SendEmailResult,
} from "./email.interface.js";

/**
 * Transactional email adapter backed by the Resend API.
 */
export class ResendEmailAdapter implements EmailProviderAdapter {
  private readonly resend: Resend;

  constructor(
    private readonly apiKey: string,
    private readonly logger?: Logger,
  ) {
    this.resend = new Resend(apiKey);
  }

  async send(input: SendEmailInput): Promise<SendEmailResult> {
    try {
      const response = await this.resend.emails.send({
        from: `${input.fromName} <${input.fromAddress}>`,
        to: input.to,
        replyTo: input.replyTo,
        subject: input.subject,
        html: input.html,
        text: input.text,
        headers: input.headers,
      });

      if (response.error) {
        const sanitizedMessage = sanitizeEmailErrorText(response.error.message, [this.apiKey]);
        this.logger?.error(
          {
            provider: "resend",
            providerErrorName: response.error.name,
            providerErrorMessage: sanitizedMessage,
          },
          "Resend rejected transactional email",
        );
        throw new ExternalServiceError("Resend rejected transactional email", {
          provider: "resend",
          name: response.error.name,
          message: sanitizedMessage,
        });
      }

      if (!response.data?.id) {
        this.logger?.error({ provider: "resend" }, "Resend did not return a message identifier");
        throw new ExternalServiceError("Resend did not return a message identifier", {
          provider: "resend",
        });
      }

      this.logger?.info(
        {
          provider: "resend",
          providerMessageId: response.data.id,
        },
        "Transactional email dispatched via Resend API",
      );

      return { providerMessageId: response.data.id };
    } catch (error) {
      if (error instanceof ExternalServiceError) {
        throw error;
      }
      const sanitizedMessage = sanitizeEmailErrorText(
        error instanceof Error ? error.message : String(error),
        [this.apiKey],
      );
      this.logger?.error(
        { provider: "resend", errorMessage: sanitizedMessage },
        "Failed to send transactional email via Resend API",
      );
      throw new ExternalServiceError(
        `Failed to send email via Resend: ${sanitizedMessage}`,
        { provider: "resend" },
        error,
      );
    }
  }
}
