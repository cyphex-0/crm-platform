import { z } from "zod";

const DEFAULT_DEMO_LOGIN_PASSWORD = "BizPilot@2026";

function parseEnableDemoLogin(raw: string | undefined): boolean {
  if (raw === undefined) {
    return true;
  }
  const normalized = raw.trim().toLowerCase();
  return normalized !== "false" && normalized !== "0";
}

const publicEnvSchema = z.object({
  NEXT_PUBLIC_API_URL: z.union([z.literal(""), z.string().url()]).default("http://localhost:4000"),
  NEXT_PUBLIC_SOCKET_URL: z.string().url().default("http://localhost:4000"),
  NEXT_PUBLIC_ENABLE_DEMO_LOGIN: z.boolean().default(true),
  NEXT_PUBLIC_DEMO_PASSWORD: z.string().default(DEFAULT_DEMO_LOGIN_PASSWORD),
});

function normalizeUrlEnv(raw: string | undefined): string | undefined {
  if (raw === undefined) {
    return undefined;
  }
  return raw.trim().replace(/\/+$/, "");
}

const enableDemoLogin = parseEnableDemoLogin(process.env.NEXT_PUBLIC_ENABLE_DEMO_LOGIN);
const rawDemoPassword = process.env.NEXT_PUBLIC_DEMO_PASSWORD?.trim();
const normalizedSocketUrl = normalizeUrlEnv(process.env.NEXT_PUBLIC_SOCKET_URL);

export const publicEnv = publicEnvSchema.parse({
  NEXT_PUBLIC_API_URL: normalizeUrlEnv(process.env.NEXT_PUBLIC_API_URL),
  NEXT_PUBLIC_SOCKET_URL:
    normalizedSocketUrl && normalizedSocketUrl.length > 0 ? normalizedSocketUrl : undefined,
  NEXT_PUBLIC_ENABLE_DEMO_LOGIN: enableDemoLogin,
  NEXT_PUBLIC_DEMO_PASSWORD: enableDemoLogin
    ? rawDemoPassword && rawDemoPassword.length > 0
      ? rawDemoPassword
      : DEFAULT_DEMO_LOGIN_PASSWORD
    : "",
});
