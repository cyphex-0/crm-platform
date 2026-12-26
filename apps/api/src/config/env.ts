import { z } from "zod";

const booleanStringSchema = z
  .union([z.boolean(), z.enum(["true", "false", "1", "0"])])
  .transform((val) => val === true || val === "true" || val === "1");

const optionalNonEmptyString = z
  .string()
  .optional()
  .transform((val) => {
    if (val === undefined) {
      return undefined;
    }
    const trimmed = val.trim();
    return trimmed.length > 0 ? trimmed : undefined;
  });

const envSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    RUN_MODE: z.enum(["api", "worker", "all"]).default("all"),
    PORT: z.coerce.number().int().min(1).max(65535).default(4000),
    API_PUBLIC_URL: z
      .string()
      .url()
      .transform((val) => val.replace(/\/+$/, "")),
    WEB_PUBLIC_URL: z
      .string()
      .url()
      .transform((val) => val.replace(/\/+$/, "")),
    CORS_ALLOWED_ORIGINS: z
      .string()
      .min(1)
      .transform((val) =>
        val
          .split(",")
          .map((origin) => origin.trim().replace(/\/+$/, ""))
          .filter((origin) => origin.length > 0),
      ),
    TRUST_PROXY_HOPS: z.coerce.number().int().min(0).default(1),

    DATABASE_URL: z.string().min(1),
    DATABASE_POOL_MAX: z.coerce.number().int().min(1).max(200).default(20),
    SLOW_QUERY_THRESHOLD_MS: z.coerce.number().int().min(0).default(250),
    REDIS_REQUIRED: booleanStringSchema.default(false),
    REDIS_URL: optionalNonEmptyString,
    REDIS_KEY_PREFIX: z.string().min(1).default("bizpilot:"),

    JWT_ACCESS_SECRET: z.string().min(32),
    JWT_ACCESS_TTL_SECONDS: z.coerce.number().int().min(60).default(900),
    JWT_REFRESH_SECRET: z.string().min(32),
    REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().min(1).default(30),
    GOOGLE_CLIENT_ID: optionalNonEmptyString,
    GOOGLE_CLIENT_SECRET: optionalNonEmptyString,
    GOOGLE_CALLBACK_URL: optionalNonEmptyString.transform((val) =>
      val ? val.replace(/\/+$/, "") : undefined,
    ),
    WEBHOOK_ENCRYPTION_KEY: z
      .string()
      .regex(/^[0-9a-fA-F]{64}$/, "WEBHOOK_ENCRYPTION_KEY must be a 64-char hex key (32 bytes)"),
    COOKIE_DOMAIN: optionalNonEmptyString,
    COOKIE_SECURE: booleanStringSchema.default(false),
    COOKIE_SAME_SITE: z.enum(["lax", "strict", "none"]).default("lax"),
    INVITE_TOKEN_TTL_HOURS: z.coerce.number().int().min(1).default(72),
    PASSWORD_RESET_TTL_MINUTES: z.coerce.number().int().min(5).default(30),
    LOGIN_MAX_ATTEMPTS: z.coerce.number().int().min(1).default(5),
    LOGIN_LOCKOUT_MINUTES: z.coerce.number().int().min(1).default(15),

    S3_ENDPOINT: z.string().url(),
    S3_REGION: z.string().min(1),
    S3_BUCKET: z.string().min(1),
    S3_ACCESS_KEY_ID: z.string().min(1),
    S3_SECRET_ACCESS_KEY: z.string().min(1),
    S3_FORCE_PATH_STYLE: booleanStringSchema.default(true),
    MAX_ATTACHMENT_BYTES: z.coerce.number().int().positive().default(10485760),
    ALLOWED_ATTACHMENT_MIME_TYPES: z
      .string()
      .min(1)
      .default(
        "application/pdf,image/png,image/jpeg,image/webp,text/plain,text/csv,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      )
      .transform((val) =>
        val
          .split(",")
          .map((mime) => mime.trim().toLowerCase())
          .filter((mime) => mime.length > 0),
      ),
    MAX_LOGO_BYTES: z.coerce.number().int().positive().default(2097152),
    MAX_CSV_IMPORT_BYTES: z.coerce.number().int().positive().default(20971520),
    MAX_CSV_IMPORT_ROWS: z.coerce.number().int().positive().default(25000),

    EMAIL_PROVIDER: z.enum(["resend", "smtp", "brevo"]).default("smtp"),
    RESEND_API_KEY: optionalNonEmptyString,
    BREVO_API_KEY: optionalNonEmptyString,
    SMTP_HOST: optionalNonEmptyString,
    SMTP_PORT: z.coerce.number().int().min(1).max(65535).optional(),
    SMTP_USER: optionalNonEmptyString,
    SMTP_PASS: optionalNonEmptyString,
    SMTP_SECURE: booleanStringSchema.default(false),
    EMAIL_FROM_NAME: z.string().min(1),
    EMAIL_FROM_ADDRESS: z.string().email(),
    OUTBOX_BATCH_SIZE: z.coerce.number().int().min(1).max(500).default(25),
    OUTBOX_MAX_ATTEMPTS: z.coerce.number().int().min(1).max(20).default(5),

    AI_PROVIDER: z.enum(["gemini", "openai", "disabled"]).default("disabled"),
    GEMINI_API_KEY: optionalNonEmptyString,
    GEMINI_MODEL: z.string().min(1).default("gemini-2.5-flash"),
    OPENAI_API_KEY: optionalNonEmptyString,
    OPENAI_MODEL: z.string().min(1).default("gpt-4o-mini"),
    AI_REQUEST_TIMEOUT_MS: z.coerce.number().int().min(1000).default(15000),
    AI_MAX_CALLS_PER_USER_HOUR: z.coerce.number().int().min(1).default(30),
    AI_CIRCUIT_BREAKER_THRESHOLD: z.coerce.number().int().min(1).default(5),
    AI_CIRCUIT_BREAKER_COOLDOWN_MS: z.coerce.number().int().min(1000).default(60000),

    PDF_MAX_CONCURRENT_RENDERS: z.coerce.number().int().min(1).default(4),
    PDF_RENDER_TIMEOUT_MS: z.coerce.number().int().min(1000).default(15000),
    GRAPHQL_MAX_DEPTH: z.coerce.number().int().min(1).max(50).default(10),
    GRAPHQL_MAX_COMPLEXITY: z.coerce.number().int().min(10).default(1000),
    GRAPHQL_MAX_PAGE_SIZE: z.coerce.number().int().min(1).max(500).default(100),
    GRAPHQL_INTROSPECTION_ENABLED: booleanStringSchema.default(false),
    GLOBAL_SEARCH_MAX_LIMIT_PER_TYPE: z.coerce.number().int().min(1).max(50).default(10),
    GLOBAL_SEARCH_MIN_SIMILARITY: z.coerce.number().min(0.05).max(0.95).default(0.1),
    RATE_LIMIT_AUTH_WINDOW_MS: z.coerce.number().int().min(1000).default(900000),
    RATE_LIMIT_AUTH_MAX: z.coerce.number().int().min(1).default(20),
    RATE_LIMIT_PUBLIC_LEAD_WINDOW_MS: z.coerce.number().int().min(1000).default(60000),
    RATE_LIMIT_PUBLIC_LEAD_MAX: z.coerce.number().int().min(1).default(30),
    RATE_LIMIT_GRAPHQL_WINDOW_MS: z.coerce.number().int().min(1000).default(60000),
    RATE_LIMIT_GRAPHQL_MAX: z.coerce.number().int().min(1).default(300),
    CRON_ENABLED: booleanStringSchema.default(true),
    TASK_REMINDER_CRON: z.string().min(1).default("*/5 * * * *"),
    OUTBOX_POLL_CRON: z.string().min(1).default("* * * * *"),
    STALE_DEAL_CRON: z.string().min(1).default("0 2 * * *"),
    RENEWAL_ALERT_CRON: z.string().min(1).default("0 3 * * *"),
    CLEANUP_CRON: z.string().min(1).default("30 3 * * *"),
    METRICS_BEARER_TOKEN: z.string().min(16),
  })
  .superRefine((data, ctx) => {
    if (data.CORS_ALLOWED_ORIGINS.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["CORS_ALLOWED_ORIGINS"],
        message: "CORS_ALLOWED_ORIGINS must contain at least one valid origin",
      });
    }

    if (data.REDIS_REQUIRED && !data.REDIS_URL) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["REDIS_URL"],
        message: "REDIS_URL is required when REDIS_REQUIRED=true",
      });
    }

    if (data.REDIS_URL) {
      try {
        const parsed = new URL(data.REDIS_URL);
        if (parsed.protocol !== "redis:" && parsed.protocol !== "rediss:") {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["REDIS_URL"],
            message: "REDIS_URL must use redis:// or rediss:// protocol",
          });
        }
      } catch {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["REDIS_URL"],
          message: "REDIS_URL must be a valid URL",
        });
      }
    }

    if (data.EMAIL_PROVIDER === "resend" && !data.RESEND_API_KEY) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["RESEND_API_KEY"],
        message: "RESEND_API_KEY is required when EMAIL_PROVIDER=resend",
      });
    }

    if (data.EMAIL_PROVIDER === "brevo" && !data.BREVO_API_KEY) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["BREVO_API_KEY"],
        message: "BREVO_API_KEY is required when EMAIL_PROVIDER=brevo",
      });
    }

    if (data.EMAIL_PROVIDER === "smtp") {
      if (!data.SMTP_HOST) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["SMTP_HOST"],
          message: "SMTP_HOST is required when EMAIL_PROVIDER=smtp",
        });
      }
      if (data.SMTP_PORT === undefined) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["SMTP_PORT"],
          message: "SMTP_PORT is required when EMAIL_PROVIDER=smtp",
        });
      }
    }

    if (data.AI_PROVIDER === "gemini" && !data.GEMINI_API_KEY) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["GEMINI_API_KEY"],
        message: "GEMINI_API_KEY is required when AI_PROVIDER=gemini",
      });
    }

    if (data.AI_PROVIDER === "openai" && !data.OPENAI_API_KEY) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["OPENAI_API_KEY"],
        message: "OPENAI_API_KEY is required when AI_PROVIDER=openai",
      });
    }

    if (data.GOOGLE_CALLBACK_URL) {
      try {
        const parsed = new URL(data.GOOGLE_CALLBACK_URL);
        if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["GOOGLE_CALLBACK_URL"],
            message: "GOOGLE_CALLBACK_URL must use http:// or https:// protocol",
          });
        }
      } catch {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["GOOGLE_CALLBACK_URL"],
          message: "GOOGLE_CALLBACK_URL must be a valid URL",
        });
      }
    }
  });

export type AppEnv = z.infer<typeof envSchema>;

/**
 * Parses and validates environment variables with fail-fast Zod diagnostics.
 */
export function parseEnv(rawEnv: NodeJS.ProcessEnv = process.env): AppEnv {
  const result = envSchema.safeParse(rawEnv);
  if (!result.success) {
    const formatted = result.error.issues
      .map((issue) => `${issue.path.join(".") || "env"}: ${issue.message}`)
      .join("; ");
    throw new Error(`Invalid environment configuration: ${formatted}`);
  }
  return result.data;
}
