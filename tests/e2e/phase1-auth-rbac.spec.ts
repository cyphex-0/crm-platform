import { randomUUID } from "node:crypto";
import { expect, test, type APIRequestContext } from "@playwright/test";

const MAILPIT_URL = process.env.MAILPIT_URL ?? "http://localhost:8025";

function createValidPngBuffer(): Buffer {
  return Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a6pAAAAAASUVORK5CYII=",
    "base64",
  );
}

interface MailpitListResponse {
  messages?: Array<{
    ID: string;
    To?: Array<{ Address?: string }>;
    Subject?: string;
  }>;
}

interface MailpitDetailResponse {
  HTML?: string;
  Text?: string;
}

async function waitForInviteLinkFromMailpit(
  request: APIRequestContext,
  recipientEmail: string,
): Promise<string> {
  let inviteLink: string | null = null;

  await expect
    .poll(
      async () => {
        const listRes = await request.get(`${MAILPIT_URL}/api/v1/messages`);
        if (!listRes.ok()) {
          return null;
        }
        const listBody = (await listRes.json()) as MailpitListResponse;
        const match = (listBody.messages ?? []).find((msg) =>
          (msg.To ?? []).some(
            (addr) => addr.Address?.toLowerCase() === recipientEmail.toLowerCase(),
          ),
        );
        if (!match) {
          return null;
        }

        const detailRes = await request.get(`${MAILPIT_URL}/api/v1/message/${match.ID}`);
        if (!detailRes.ok()) {
          return null;
        }
        const detail = (await detailRes.json()) as MailpitDetailResponse;
        const combined = `${detail.HTML ?? ""}\n${detail.Text ?? ""}`;
        const urlMatch = combined.match(
          /https?:\/\/[^\s"'<>]+\/accept-invite\?token=[A-Za-z0-9_-]+/,
        );
        if (urlMatch) {
          inviteLink = urlMatch[0];
          return inviteLink;
        }
        return null;
      },
      { timeout: 15_000, intervals: [250, 500, 1000] },
    )
    .not.toBeNull();

  if (!inviteLink) {
    throw new Error(`No invitation email found in Mailpit for ${recipientEmail}`);
  }
  return inviteLink;
}

test("Phase 1 E2E: register workspace, update settings & logo, invite via Mailpit, accept invite, verify RBAC & audit log, logout", async ({
  browser,
  page,
  request,
}) => {
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => {
    pageErrors.push(error.message);
  });

  const suffix = randomUUID().slice(0, 8);
  const orgName = `E2E Acme ${suffix}`;
  const orgSlug = `e2e-acme-${suffix}`;
  const adminEmail = `admin-${suffix}@example.com`;
  const repEmail = `rep-${suffix}@example.com`;
  const password = "StrongPassword123!";

  // 1. Register workspace as Admin
  await page.goto("/register");
  await page.locator("#reg-org-name").fill(orgName);
  await page.locator("#reg-org-slug").fill(orgSlug);
  await page.locator("#reg-full-name").fill("Amina Admin");
  await page.locator("#reg-email").fill(adminEmail);
  await page.locator("#reg-password").fill(password);
  await page.locator("#reg-confirm-password").fill(password);
  await page.getByRole("button", { name: "Create workspace" }).click();

  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByText(orgName).first()).toBeVisible();
  await expect(page.getByText("ADMIN").first()).toBeVisible();

  // 2. Upload valid PNG logo and update Org Settings
  await page.getByRole("link", { name: "Settings", exact: true }).click();
  await expect(page).toHaveURL(/\/settings$/);

  await page.locator('input[type="file"]').setInputFiles({
    name: "acme-logo.png",
    mimeType: "image/png",
    buffer: createValidPngBuffer(),
  });
  await expect(page.getByRole("img", { name: `${orgName} logo` }).first()).toBeVisible();

  await page.locator("#set-currency").fill("EUR");
  await page.locator("#set-tax").fill("15.25");
  await page.getByRole("button", { name: "Save workspace settings" }).click();
  await expect(page.getByText("Workspace settings saved", { exact: true })).toBeVisible();

  // Reload to prove silent cookie refresh + persisted DB settings
  await page.reload();
  await expect(page.locator("#set-currency")).toHaveValue("EUR");
  await expect(page.locator("#set-tax")).toHaveValue("15.25");

  // 3. Invite a Rep user
  await page.getByRole("link", { name: "Team & Users" }).click();
  await expect(page).toHaveURL(/\/settings\/users$/);
  await page.getByRole("button", { name: "Invite user" }).click();
  await page.locator("#invite-email").fill(repEmail);
  await page.getByRole("button", { name: "Send invitation" }).click();
  await expect(page.getByText(repEmail).first()).toBeVisible();

  // 4. Fetch real invite link from Mailpit and accept in an isolated browser context
  const inviteUrl = await waitForInviteLinkFromMailpit(request, repEmail);
  const parsedInviteUrl = new URL(inviteUrl);
  const relativeInvitePath = `${parsedInviteUrl.pathname}${parsedInviteUrl.search}`;

  const repContext = await browser.newContext();
  const repPage = await repContext.newPage();
  const repErrors: string[] = [];
  repPage.on("pageerror", (error) => {
    repErrors.push(error.message);
  });

  await repPage.goto(relativeInvitePath);
  await repPage.locator("#invite-name").fill("Tariq Rep");
  await repPage.locator("#invite-password").fill(password);
  await repPage.locator("#invite-confirm-password").fill(password);
  await repPage.getByRole("button", { name: "Activate account" }).click();

  await expect(repPage).toHaveURL(/\/dashboard$/);
  await expect(repPage.getByText("REP").first()).toBeVisible();

  // 5. Verify RBAC navigation & page-level denial for Rep
  await expect(repPage.getByRole("link", { name: "Audit Log" })).toHaveCount(0);
  await expect(repPage.getByRole("link", { name: "Recycle Bin" })).toHaveCount(0);

  await repPage.goto("/audit-log");
  await expect(repPage.getByText("Access denied")).toBeVisible();
  await expect(
    repPage.getByText("Only workspace Admins can view the immutable Audit Log."),
  ).toBeVisible();
  await repContext.close();

  // 6. Inspect Audit Log diff drawer as Admin
  await page.getByRole("link", { name: "Audit Log" }).click();
  await expect(page).toHaveURL(/\/audit-log$/);
  await page.getByLabel("Filter by action").fill("ORGANIZATION_SETTINGS_UPDATED");
  await expect(
    page.locator("code", { hasText: "ORGANIZATION_SETTINGS_UPDATED" }).first(),
  ).toBeVisible();
  await page.getByRole("button", { name: "Inspect diff" }).first().click();

  await expect(page.getByText("After JSON")).toBeVisible();
  await expect(page.getByText('"defaultCurrency": "EUR"').first()).toBeVisible();
  await page.keyboard.press("Escape");

  // 7. Logout and confirm middleware protects private routes
  await page.getByRole("button", { name: "Log out" }).click();
  await expect(page).toHaveURL(/\/login(\?|$)/);

  await page.goto("/settings");
  await expect(page).toHaveURL(/\/login\?redirect=%2Fsettings$/);

  expect(pageErrors).toEqual([]);
  expect(repErrors).toEqual([]);
});
