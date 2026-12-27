import { expect, test, type Page } from "@playwright/test";

const DEMO_PASSWORD = process.env.SEED_DEMO_PASSWORD ?? "BizPilot@2026";

async function loginAs(page: Page, email: string) {
  await page.goto("/login");
  await page.getByRole("textbox", { name: /Email/i }).fill(email);
  await page.getByRole("textbox", { name: /Password/i }).fill(DEMO_PASSWORD);
  await page.getByRole("button", { name: /Sign in/i }).click();
  await page.waitForURL(/\/dashboard/);
}

test.describe("Phase 4: Real-Time Kanban Pipeline & Notification Sync", () => {
  test("2-browser real-time Kanban sync and Closed Won notification", async ({ browser }) => {
    const contextA = await browser.newContext();
    const contextB = await browser.newContext();
    const pageA = await contextA.newPage();
    const pageB = await contextB.newPage();

    try {
      await Promise.all([
        loginAs(pageA, "admin@bizpilot.demo"),
        loginAs(pageB, "manager@bizpilot.demo"),
      ]);

      await Promise.all([pageA.goto("/pipeline"), pageB.goto("/pipeline")]);

      await expect(pageA.getByText("Realtime connected")).toBeVisible({ timeout: 10_000 });
      await expect(pageB.getByText("Realtime connected")).toBeVisible({ timeout: 10_000 });

      const dealTitle = `E2E Sync Deal ${Date.now()}`;

      // Browser A creates a new deal on the pipeline
      await pageA.getByRole("button", { name: "New Deal" }).click();
      await pageA.getByLabel("Deal Title").fill(dealTitle);
      await pageA.getByLabel(/Value/i).fill("9500");
      await pageA.getByRole("button", { name: "Create Deal" }).click();

      // Browser B receives deal:created via Socket.IO without reloading
      await expect(pageB.getByRole("link", { name: dealTitle })).toBeVisible({ timeout: 10_000 });

      // Browser A moves the deal to "Proposal" via the accessible stage menu
      await pageA.getByRole("button", { name: `Move ${dealTitle} to another stage` }).click();
      await pageA.getByRole("menuitem", { name: "Proposal" }).click();

      // Verify Browser B sees the card inside the Proposal column without reload
      const proposalColB = pageB.locator("section[aria-label='Proposal stage']");
      await expect(proposalColB.getByRole("link", { name: dealTitle })).toBeVisible({
        timeout: 10_000,
      });

      // Browser A moves the deal to "Closed Won" -> triggers Win/Loss Reason modal
      await pageA.getByRole("button", { name: `Move ${dealTitle} to another stage` }).click();
      await pageA.getByRole("menuitem", { name: "Closed Won" }).click();
      await expect(pageA.getByText(/Close Deal as Won/i)).toBeVisible();
      await pageA.getByRole("button", { name: "Mark Closed Won" }).click();

      // Browser A sees the deal in Closed Won and receives a real-time notification badge
      const closedWonColA = pageA.locator("section[aria-label='Closed Won stage']");
      await expect(closedWonColA.getByRole("link", { name: dealTitle })).toBeVisible({
        timeout: 10_000,
      });
      await expect(pageA.getByTestId("notification-unread-badge")).toBeVisible({
        timeout: 10_000,
      });
    } finally {
      await contextA?.close().catch(() => undefined);
      await contextB?.close().catch(() => undefined);
    }
  });
});
