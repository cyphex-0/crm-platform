import { ExternalServiceError } from "@bizpilot/shared";
import nodemailer, { type Transporter } from "nodemailer";
import type { AppEnv } from "../../config/env.js";
import type { EmailProviderAdapter, SendEmailInput, SendEmailResult } from "./email.interface.js";

/**
 * Transactional email adapter backed by SMTP via Nodemailer (Mailpit locally or production SMTP).
 */
export class NodemailerEmailAdapter implements EmailProviderAdapter {
  private readonly transporter: Transporter;

  constructor(
    env: Pick<AppEnv, "SMTP_HOST" | "SMTP_PORT" | "SMTP_SECURE" | "SMTP_USER" | "SMTP_PASS">,
  ) {
    if (!env.SMTP_HOST || env.SMTP_PORT === undefined) {
      throw new Error("SMTP_HOST and SMTP_PORT are required for NodemailerEmailAdapter");
    }

    this.transporter = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_SECURE,
      auth:
        env.SMTP_USER && env.SMTP_PASS
          ? {
              user: env.SMTP_USER,
              pass: env.SMTP_PASS,
            }
          : undefined,
    });
  }

  async send(input: SendEmailInput): Promise<SendEmailResult> {
    try {
      const info = await this.transporter.sendMail({
        from: `"${input.fromName.replaceAll('"', "")}" <${input.fromAddress}>`,
        to: input.to,
        replyTo: input.replyTo,
        subject: input.subject,
        html: input.html,
        text: input.text,
        headers: input.headers,
      });

      return {
        providerMessageId: info.messageId || `smtp-${Date.now()}`,
      };
    } catch (error) {
      throw new ExternalServiceError("Failed to dispatch email via SMTP", { to: input.to }, error);
    }
  }
}
