import { expect, test } from "@playwright/test";

const apiPublicUrl = process.env.API_PUBLIC_URL ?? "http://localhost:4000";

test.describe("Phase 0B smoke verification", () => {
  test("apps/api /health/ready and /graphql respond cleanly", async ({ request }) => {
    const readyRes = await request.get(`${apiPublicUrl}/health/ready`);
    expect(readyRes.status()).toBe(200);
    const readyJson = (await readyRes.json()) as {
      status: string;
      checks: { postgres: string; redis: string };
    };
    expect(readyJson.status).toBe("ready");
    expect(readyJson.checks.postgres).toBe("healthy");

    const gqlRes = await request.post(`${apiPublicUrl}/graphql`, {
      data: { query: "{ health }" },
    });
    expect(gqlRes.status()).toBe(200);
    const gqlJson = (await gqlRes.json()) as { data?: { health?: string } };
    expect(gqlJson.data?.health).toBe("ok");
  });

  test("apps/web / renders cleanly with zero console or page errors", async ({ page }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];

    page.on("console", (msg) => {
      if (msg.type() === "error") {
        consoleErrors.push(msg.text());
      }
    });
    page.on("pageerror", (err) => {
      pageErrors.push(err.message);
    });

    await page.goto("/");
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: "Your sales command center, from first lead to closed deal.",
      }),
    ).toBeVisible();
    await expect(
      page.locator("#hero").getByRole("link", { name: "Try Live Demo", exact: true }),
    ).toBeVisible();
    await expect(
      page.locator("#hero").getByRole("link", { name: "Create Workspace", exact: true }),
    ).toBeVisible();

    await page.goto("/status");
    await expect(
      page.getByRole("heading", { name: "BizPilot Multi-Tenant CRM Foundation" }),
    ).toBeVisible();

    await expect(page.getByTestId("rest-status")).toHaveText("ready", { timeout: 10_000 });
    await expect(page.getByTestId("graphql-status")).toHaveText("ok", { timeout: 10_000 });

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
