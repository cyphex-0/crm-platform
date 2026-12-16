import type { AppEnv } from "../../config/env.js";
import type { EmailProviderAdapter } from "./email.interface.js";
import { NodemailerEmailAdapter } from "./nodemailer.adapter.js";
import { ResendEmailAdapter } from "./resend.adapter.js";

/**
 * Instantiates the configured transactional email provider adapter from validated `AppEnv`.
 */
export function createEmailProvider(
  env: Pick<
    AppEnv,
    | "EMAIL_PROVIDER"
    | "RESEND_API_KEY"
    | "SMTP_HOST"
    | "SMTP_PORT"
    | "SMTP_SECURE"
    | "SMTP_USER"
    | "SMTP_PASS"
  >,
): EmailProviderAdapter {
  if (env.EMAIL_PROVIDER === "resend") {
    if (!env.RESEND_API_KEY) {
      throw new Error("RESEND_API_KEY is required when EMAIL_PROVIDER=resend");
    }
    return new ResendEmailAdapter(env.RESEND_API_KEY);
  }

  return new NodemailerEmailAdapter(env);
}
