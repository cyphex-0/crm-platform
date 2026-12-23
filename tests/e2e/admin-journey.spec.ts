import { expect, test } from "@playwright/test";
import {
  API_URL,
  TINY_PNG_BUFFER,
  apiRegisterWorkspace,
  graphqlApi,
  loginViaUi,
  uniqueId,
  waitForMailpitMessage,
} from "./helpers/e2e-utils";

test.describe("Phase 9 E2E — Admin Journey", () => {
  test("registers workspace, uploads logo, configures currency/tax, invites team via Mailpit, creates catalog/scoring/web-form, audits, and restores soft-deleted contact", async ({
    page,
  }) => {
    const run = uniqueId("admin-e2e");
    const adminEmail = `${run}@bizpilot.test`;
    const managerEmail = `${run}-mgr@bizpilot.test`;
    const rep1Email = `${run}-rep1@bizpilot.test`;
    const rep2Email = `${run}-rep2@bizpilot.test`;
    const password = "AdminPassword123!";

    // 1. Register isolated workspace and log in via UI
    const session = await apiRegisterWorkspace({
      organizationName: `Admin Corp ${run}`,
      fullName: "Workspace Admin",
      email: adminEmail,
      password,
    });
    await loginViaUi(page, adminEmail, password);

    // 2. Upload organization logo via authenticated REST endpoint & update currency/tax settings
    const formData = new FormData();
    formData.append("logo", new Blob([TINY_PNG_BUFFER], { type: "image/png" }), "logo.png");
    const logoRes = await fetch(`${API_URL}/api/v1/organizations/logo`, {
      method: "POST",
      headers: { Authorization: `Bearer ${session.accessToken}` },
      body: formData,
    });
    expect(logoRes.status).toBe(200);

    await graphqlApi(
      session.accessToken,
      `mutation UpdateSettings($input: UpdateOrganizationSettingsInput!) {
        updateOrganizationSettings(input: $input) {
          defaultCurrency
          defaultTaxRate
        }
      }`,
      { input: { defaultCurrency: "BDT", defaultTaxRate: "15.00" } },
    );

    // 3. Invite 1 Manager & 2 Reps, read real invitation emails from Mailpit, accept invites
    for (const invite of [
      { email: managerEmail, role: "MANAGER", fullName: "E2E Manager" },
      { email: rep1Email, role: "REP", fullName: "E2E Rep One" },
      { email: rep2Email, role: "REP", fullName: "E2E Rep Two" },
    ]) {
      await graphqlApi(
        session.accessToken,
        `mutation Invite($input: InviteUserInput!) {
          inviteUser(input: $input) { id email }
        }`,
        { input: { email: invite.email, role: invite.role } },
      );

      const emailMsg = await waitForMailpitMessage(invite.email, "invite");
      const tokenMatch =
        emailMsg.Text.match(/token=([A-Za-z0-9_-]+)/) ??
        emailMsg.HTML.match(/token=([A-Za-z0-9_-]+)/);
      expect(tokenMatch?.[1], `Invite token missing for ${invite.email}`).toBeTruthy();

      const acceptRes = await fetch(`${API_URL}/api/v1/auth/accept-invite`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token: tokenMatch![1],
          fullName: invite.fullName,
          password: "TeamPassword123!",
        }),
      });
      expect(acceptRes.status).toBe(200);
    }

    // 4. Add Product Catalog item with discount cap and verify /catalog renders it
    const sku = `SKU-${run.slice(-6).toUpperCase()}`;
    await graphqlApi(
      session.accessToken,
      `mutation CreateItem($input: CreateCatalogItemInput!) {
        createCatalogItem(input: $input) { id sku }
      }`,
      {
        input: {
          sku,
          name: "Enterprise ERP Suite",
          unit: "license",
          unitPrice: "12000.00",
          defaultTaxRate: "15.00",
          maxDiscountPercent: "15.00",
        },
      },
    );
    await page.goto("/catalog");
    await expect(page.getByText("Enterprise ERP Suite")).toBeVisible({ timeout: 10_000 });

    // 5. Configure Lead Scoring rule & Web-to-Lead form
    await graphqlApi(
      session.accessToken,
      `mutation UpsertRule($input: UpsertLeadScoringRuleInput!) {
        upsertLeadScoringRule(input: $input) { id }
      }`,
      {
        input: {
          name: "High Intent Referral",
          ruleType: "SOURCE_EQUALS",
          conditionJson: { source: "REFERRAL" },
          points: 25,
          isActive: true,
        },
      },
    );
    await page.goto("/settings/scoring");
    await expect(page.getByText("High Intent Referral")).toBeVisible({ timeout: 10_000 });

    const formDataOut = await graphqlApi<{
      createWebLeadForm: { form: { id: string; publicKey: string } };
    }>(
      session.accessToken,
      `mutation CreateForm($input: CreateWebLeadFormInput!) {
        createWebLeadForm(input: $input) { form { id publicKey } }
      }`,
      {
        input: {
          name: "Website Contact Form",
          allowedOriginsJson: ["http://localhost:3000"],
          autoAssign: true,
          fieldsSchemaJson: [
            { key: "firstName", label: "First Name", type: "text", required: true },
            { key: "lastName", label: "Last Name", type: "text", required: true },
            { key: "email", label: "Email", type: "email", required: true },
          ],
        },
      },
    );
    expect(formDataOut.createWebLeadForm.form.publicKey).toBeTruthy();

    // 6. Inspect Audit Log UI
    await page.goto("/audit-log");
    await expect(page.getByRole("heading", { name: /Audit Log/i })).toBeVisible({
      timeout: 10_000,
    });

    // 7. Create a Contact, soft-delete it, and restore it via Recycle Bin
    const createdContact = await graphqlApi<{ createContact: { id: string; version: number } }>(
      session.accessToken,
      `mutation CreateContact($input: CreateContactInput!) {
        createContact(input: $input) { id version }
      }`,
      {
        input: {
          firstName: "Restore",
          lastName: run,
          email: `restore-${run}@example.com`,
        },
      },
    );
    await graphqlApi(
      session.accessToken,
      `mutation SoftDelete($id: UUID!, $version: Int!) {
        softDeleteContact(id: $id, version: $version) { id }
      }`,
      { id: createdContact.createContact.id, version: createdContact.createContact.version },
    );

    await page.goto("/recycle-bin");
    await page.getByRole("tab", { name: "Contacts" }).click();
    await expect(page.getByText(`Restore ${run}`)).toBeVisible({ timeout: 10_000 });
    await page
      .locator("tr", { hasText: `Restore ${run}` })
      .getByRole("button", { name: "Restore", exact: true })
      .click();
    await page.getByRole("button", { name: "Restore record" }).click();
    await expect(page.getByText("Record restored", { exact: true })).toBeVisible({
      timeout: 10_000,
    });
  });
});
