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
        "password",
        "*.password",
        "*.passwordHash",
        "*.accessToken",
        "*.refreshToken",
        "*.clientSecret",
        "*.codeVerifier",
        "*.idToken",
        "GOOGLE_CLIENT_SECRET",
      ],
      censor: "[REDACTED]",
    },
  });
}
