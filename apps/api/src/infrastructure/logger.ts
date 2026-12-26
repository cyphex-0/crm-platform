import pino, { type Logger } from "pino";
import type { AppEnv } from "../config/env.js";

export function createLogger(env: Pick<AppEnv, "NODE_ENV">): Logger {
  return pino({
    level: env.NODE_ENV === "test" ? "silent" : env.NODE_ENV === "production" ? "info" : "debug",
    redact: {
      paths: [
        "req.headers.authorization",
        "req.headers.cookie",
        'req.headers["x-bizpilot-signature"]',
        'req.headers["api-key"]',
        'headers["api-key"]',
        "password",
        "*.password",
        "*.passwordHash",
        "*.accessToken",
        "*.refreshToken",
        "*.clientSecret",
        "*.codeVerifier",
        "*.idToken",
        "*.apiKey",
        "*.inviteUrl",
        "*.rawInviteToken",
        "GOOGLE_CLIENT_SECRET",
        "SMTP_PASS",
        "RESEND_API_KEY",
        "BREVO_API_KEY",
      ],
      censor: "[REDACTED]",
    },
  });
}
