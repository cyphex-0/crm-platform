import { expect, type Page } from "@playwright/test";

export const API_URL = (process.env.API_PUBLIC_URL ?? "http://localhost:4000").replace(/\/+$/, "");
export const WEB_URL = (process.env.WEB_PUBLIC_URL ?? "http://localhost:3000").replace(/\/+$/, "");
export const MAILPIT_URL = (process.env.MAILPIT_URL ?? "http://localhost:8025").replace(/\/+$/, "");
export const DEMO_PASSWORD = process.env.SEED_DEMO_PASSWORD ?? "BizPilot@2026";

/** Minimal valid 1×1 transparent PNG buffer for logo upload tests. */
export const TINY_PNG_BUFFER = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64",
);

export function uniqueId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export async function loginViaUi(page: Page, email: string, password = DEMO_PASSWORD) {
  await page.goto("/login");
  await page.getByRole("textbox", { name: /Email/i }).fill(email);
  await page.getByRole("textbox", { name: /Password/i }).fill(password);
  await page.getByRole("button", { name: /Sign in/i }).click();
  await page.waitForURL(/\/dashboard/, { timeout: 15_000 });
}

export async function apiLogin(
  email: string,
  password = DEMO_PASSWORD,
): Promise<{
  accessToken: string;
  user: { id: string; email: string; role: string; fullName: string };
  organization: { id: string; name: string; slug: string };
}> {
  const res = await fetch(`${API_URL}/api/v1/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  expect(res.status, `apiLogin failed for ${email}`).toBe(200);
  return (await res.json()) as {
    accessToken: string;
    user: { id: string; email: string; role: string; fullName: string };
    organization: { id: string; name: string; slug: string };
  };
}

export async function apiRegisterWorkspace(input: {
  organizationName: string;
  fullName: string;
  email: string;
  password: string;
}): Promise<{
  accessToken: string;
  user: { id: string; email: string; role: string; fullName: string };
  organization: { id: string; name: string; slug: string };
}> {
  const res = await fetch(`${API_URL}/api/v1/auth/register-workspace`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  expect(res.status, `apiRegisterWorkspace failed for ${input.email}`).toBe(201);
  return (await res.json()) as {
    accessToken: string;
    user: { id: string; email: string; role: string; fullName: string };
    organization: { id: string; name: string; slug: string };
  };
}

export async function graphqlApi<TData = Record<string, unknown>>(
  accessToken: string,
  query: string,
  variables: Record<string, unknown> = {},
): Promise<TData> {
  const res = await fetch(`${API_URL}/graphql`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify({ query, variables }),
  });
  const body = (await res.json()) as {
    data?: TData;
    errors?: Array<{ message: string; extensions?: { code?: string } }>;
  };
  expect(res.status, `GraphQL HTTP error: ${JSON.stringify(body)}`).toBe(200);
  expect(body.errors, `GraphQL errors: ${JSON.stringify(body.errors)}`).toBeUndefined();
  return body.data as TData;
}

interface MailpitMessageSummary {
  ID: string;
  To: Array<{ Address: string }>;
  Subject: string;
}

interface MailpitMessageDetail {
  ID: string;
  HTML: string;
  Text: string;
}

/**
 * Polls Mailpit REST API for the most recent message addressed to `recipientEmail`.
 */
export async function waitForMailpitMessage(
  recipientEmail: string,
  subjectIncludes?: string,
  timeoutMs = 15_000,
): Promise<MailpitMessageDetail> {
  const deadline = Date.now() + timeoutMs;
  const target = recipientEmail.toLowerCase();

  while (Date.now() < deadline) {
    const listRes = await fetch(`${MAILPIT_URL}/api/v1/messages?limit=50`);
    if (listRes.ok) {
      const list = (await listRes.json()) as { messages?: MailpitMessageSummary[] };
      const match = (list.messages ?? []).find((msg) => {
        const matchesTo = msg.To?.some((t) => t.Address.toLowerCase() === target);
        const matchesSubject = subjectIncludes
          ? msg.Subject.toLowerCase().includes(subjectIncludes.toLowerCase())
          : true;
        return matchesTo && matchesSubject;
      });
      if (match) {
        const detailRes = await fetch(`${MAILPIT_URL}/api/v1/message/${match.ID}`);
        if (detailRes.ok) {
          return (await detailRes.json()) as MailpitMessageDetail;
        }
      }
    }
    await new Promise((r) => setTimeout(r, 300));
  }

  throw new Error(
    `Timed out waiting for Mailpit message to ${recipientEmail}${subjectIncludes ? ` matching "${subjectIncludes}"` : ""}`,
  );
}
