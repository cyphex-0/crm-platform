import { ExternalServiceError } from "@bizpilot/shared";
import { Resend } from "resend";
import type { EmailProviderAdapter, SendEmailInput, SendEmailResult } from "./email.interface.js";

/**
 * Transactional email adapter backed by the Resend API.
 */
export class ResendEmailAdapter implements EmailProviderAdapter {
  private readonly resend: Resend;

  constructor(apiKey: string) {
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
        throw new ExternalServiceError("Resend rejected transactional email", {
          name: response.error.name,
          message: response.error.message,
        });
      }

      if (!response.data?.id) {
        throw new ExternalServiceError("Resend did not return a message identifier");
      }

      return { providerMessageId: response.data.id };
    } catch (error) {
      if (error instanceof ExternalServiceError) {
        throw error;
      }
      throw new ExternalServiceError("Failed to send email via Resend", { to: input.to }, error);
    }
  }
}
