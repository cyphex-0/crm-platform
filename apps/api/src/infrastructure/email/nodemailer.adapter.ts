import { ExternalServiceError } from "@bizpilot/shared";
import nodemailer, { type Transporter } from "nodemailer";
import type { Logger } from "pino";
import type { AppEnv } from "../../config/env.js";
import {
  sanitizeEmailErrorText,
  type EmailProviderAdapter,
  type SendEmailInput,
  type SendEmailResult,
} from "./email.interface.js";

const SMTP_CONNECTION_TIMEOUT_MS = 10_000;
const SMTP_GREETING_TIMEOUT_MS = 10_000;
const SMTP_SOCKET_TIMEOUT_MS = 15_000;

interface SmtpLikeError {
  code?: string;
  responseCode?: number;
  command?: string;
  response?: string;
  rejected?: unknown;
  message?: string;
}

/**
 * Transactional email adapter backed by SMTP via Nodemailer (Mailpit locally or production SMTP).
 */
export class NodemailerEmailAdapter implements EmailProviderAdapter {
  private readonly transporter: Transporter;
  private readonly secretsToRedact: string[];

  constructor(
    env: Pick<AppEnv, "SMTP_HOST" | "SMTP_PORT" | "SMTP_SECURE" | "SMTP_USER" | "SMTP_PASS">,
    private readonly logger?: Logger,
  ) {
    if (!env.SMTP_HOST || env.SMTP_PORT === undefined) {
      throw new Error("SMTP_HOST and SMTP_PORT are required for NodemailerEmailAdapter");
    }

    this.secretsToRedact = [
      env.SMTP_PASS,
      env.SMTP_USER,
      env.SMTP_PASS ? Buffer.from(env.SMTP_PASS, "utf8").toString("base64") : undefined,
      env.SMTP_USER ? Buffer.from(env.SMTP_USER, "utf8").toString("base64") : undefined,
    ].filter((value): value is string => Boolean(value));

    this.transporter = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_SECURE,
      connectionTimeout: SMTP_CONNECTION_TIMEOUT_MS,
      greetingTimeout: SMTP_GREETING_TIMEOUT_MS,
      socketTimeout: SMTP_SOCKET_TIMEOUT_MS,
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

      const accepted = Array.isArray(info.accepted) ? info.accepted : [];
      const rejected = Array.isArray(info.rejected) ? info.rejected : [];
      const sanitizedResponse =
        typeof info.response === "string"
          ? sanitizeEmailErrorText(info.response, this.secretsToRedact, 200)
          : undefined;

      if (rejected.length > 0 || (Array.isArray(info.accepted) && accepted.length === 0)) {
        this.logger?.error(
          {
            provider: "smtp",
            acceptedCount: accepted.length,
            rejectedCount: rejected.length,
            response: sanitizedResponse,
          },
          "SMTP server rejected transactional email recipient",
        );
        throw new ExternalServiceError("SMTP server rejected recipient", {
          provider: "smtp",
          acceptedCount: accepted.length,
          rejectedCount: rejected.length,
        });
      }

      const providerMessageId = info.messageId || `smtp-${Date.now()}`;
      this.logger?.info(
        {
          provider: "smtp",
          providerMessageId,
          acceptedCount: accepted.length,
          rejectedCount: rejected.length,
          response: sanitizedResponse,
        },
        "Transactional email dispatched via SMTP",
      );

      return { providerMessageId };
    } catch (error) {
      if (error instanceof ExternalServiceError) {
        throw error;
      }
      const smtpErr = (error ?? {}) as SmtpLikeError;
      const sanitizedMessage = sanitizeEmailErrorText(
        error instanceof Error ? error.message : String(error),
        this.secretsToRedact,
      );
      const sanitizedResponse =
        typeof smtpErr.response === "string"
          ? sanitizeEmailErrorText(smtpErr.response, this.secretsToRedact, 200)
          : undefined;
      const rejectedCount = Array.isArray(smtpErr.rejected) ? smtpErr.rejected.length : undefined;

      this.logger?.error(
        {
          provider: "smtp",
          code: smtpErr.code,
          responseCode: smtpErr.responseCode,
          command: smtpErr.command,
          response: sanitizedResponse,
          rejectedCount,
          errorMessage: sanitizedMessage,
        },
        "Failed to dispatch transactional email via SMTP",
      );

      throw new ExternalServiceError(
        smtpErr.code
          ? `Failed to dispatch email via SMTP (${smtpErr.code})`
          : "Failed to dispatch email via SMTP",
        {
          provider: "smtp",
          ...(smtpErr.code ? { code: smtpErr.code } : {}),
          ...(smtpErr.responseCode !== undefined ? { responseCode: smtpErr.responseCode } : {}),
          ...(smtpErr.command ? { command: smtpErr.command } : {}),
        },
        error,
      );
    }
  }
}
