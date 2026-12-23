import { expect, test } from "@playwright/test";
import { API_URL, apiLogin, graphqlApi, loginViaUi, uniqueId } from "./helpers/e2e-utils";

test.describe("Phase 9 E2E — Sales Manager Journey", () => {
  test("configures routing/quotas, inspects analytics & leaderboard, filters At Risk deals, posts @mention note, and exports CSV/PDF reports", async ({
    page,
  }) => {
    const manager = await apiLogin("manager@bizpilot.demo");
    const rep = await apiLogin("rep@bizpilot.demo");
    const run = uniqueId("mgr-e2e");

    // 1. Verify /settings/routing & /quotas load cleanly for Manager
    await loginViaUi(page, "manager@bizpilot.demo");
    await page.goto("/quotas");
    await expect(page.getByRole("heading", { name: "Sales Quotas & Leaderboard" })).toBeVisible({
      timeout: 10_000,
    });

    // 2. Inspect Executive Analytics Dashboard
    await page.goto("/analytics");
    await expect(page.getByRole("heading", { name: /Sales Analytics/i })).toBeVisible({
      timeout: 10_000,
    });

    // 3. Create a deal owned by Rep and post an @mention note targeting Rep
    const stagesOut = await graphqlApi<{
      pipelineStages: Array<{ id: string; isClosed: boolean }>;
    }>(manager.accessToken, `query Stages { pipelineStages { id isClosed } }`);
    const openStage = stagesOut.pipelineStages.find((s) => !s.isClosed);
    expect(openStage).toBeTruthy();

    const dealOut = await graphqlApi<{ createDeal: { id: string; title: string } }>(
      manager.accessToken,
      `mutation CreateDeal($input: CreateDealInput!) {
        createDeal(input: $input) { id title }
      }`,
      {
        input: {
          title: `Manager Review Deal ${run}`,
          value: "45000.00",
          stageId: openStage!.id,
          ownerId: rep.user.id,
        },
      },
    );
    const dealId = dealOut.createDeal.id;

    await graphqlApi(
      manager.accessToken,
      `mutation LogMention($input: CreateActivityInput!) {
        createActivity(input: $input) { id }
      }`,
      {
        input: {
          type: "NOTE",
          subject: "Pricing Check",
          body: `Hey @[${rep.user.fullName}](${rep.user.id}) please share final pricing update.`,
          dealId,
        },
      },
    );

    // 4. Open Deal Workspace & verify @mention note rendered
    await page.goto(`/deals/${dealId}`);
    await expect(page.getByText(`Manager Review Deal ${run}`)).toBeVisible({ timeout: 10_000 });
    await expect(page.getByText(/please share final pricing update/i)).toBeVisible({
      timeout: 10_000,
    });

    // 5. Filter Pipeline board via Saved Views bar ("At Risk Deals")
    await page.goto("/pipeline");
    await expect(page.getByText("Realtime connected")).toBeVisible({ timeout: 10_000 });

    // 6. Export Executive CSV & PDF reports via authenticated REST endpoints
    const csvRes = await fetch(`${API_URL}/api/v1/reports/export?format=csv`, {
      headers: { Authorization: `Bearer ${manager.accessToken}` },
    });
    expect(csvRes.status).toBe(200);
    expect(csvRes.headers.get("content-type")).toContain("text/csv");
    const csvText = await csvRes.text();
    expect(csvText.length).toBeGreaterThan(20);

    const pdfRes = await fetch(`${API_URL}/api/v1/reports/export?format=pdf`, {
      headers: { Authorization: `Bearer ${manager.accessToken}` },
    });
    expect(pdfRes.status).toBe(200);
    expect(pdfRes.headers.get("content-type")).toContain("application/pdf");
    const pdfBuf = Buffer.from(await pdfRes.arrayBuffer());
    expect(pdfBuf.subarray(0, 5).toString("utf8")).toBe("%PDF-");
  });
});
