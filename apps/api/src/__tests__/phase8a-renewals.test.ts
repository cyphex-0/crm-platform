import { randomUUID } from "node:crypto";
import { Pool, disconnectPrisma, withAdvisoryLock } from "@bizpilot/database";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runRenewalAlertsSweep } from "../jobs/renewal-alerts.job.js";
import { createLogger } from "../infrastructure/logger.js";
import { createLiveTestHarness, type LiveTestHarness } from "./phase1-helpers.js";

async function registerOrganization(harness: LiveTestHarness, label: string) {
  const suffix = randomUUID().slice(0, 8);
  const response = await request(harness.runtime.app)
    .post("/api/v1/auth/register-workspace")
    .send({
      organizationName: `${label} ${suffix}`,
      fullName: `${label} Admin`,
      email: `${label.toLowerCase().replaceAll(" ", "-")}-${suffix}@example.com`,
      password: "Password123!",
    });
  expect(response.status, JSON.stringify(response.body)).toBe(201);
  return {
    id: response.body.organization.id as string,
    token: response.body.accessToken as string,
    userId: response.body.user.id as string,
  };
}

async function graphqlRequest<TData = Record<string, unknown>>(
  harness: LiveTestHarness,
  token: string,
  query: string,
  variables: Record<string, unknown> = {},
) {
  const response = await request(harness.runtime.app)
    .post("/graphql")
    .set("Authorization", `Bearer ${token}`)
    .send({ query, variables });
  expect(response.status).toBe(200);
  return response.body as {
    data?: TData;
    errors?: Array<{ message: string; extensions?: { code?: string; httpStatus?: number } }>;
  };
}

function addDaysUtc(base: Date, days: number): Date {
  return new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth(), base.getUTCDate() + days));
}

describe("Phase 8A: Post-Sale Lifecycle, Tiered Renewal Cron & Renewal Deals", () => {
  let harness: LiveTestHarness;
  let pgPool: Pool;

  beforeAll(async () => {
    harness = await createLiveTestHarness();
    pgPool = new Pool({ connectionString: process.env.DATABASE_URL, max: 4 });
  });

  afterAll(async () => {
    await pgPool.end();
    await harness.close();
    await disconnectPrisma();
  });

  it("enforces multi-tier [30, 14, 7] renewal alert idempotency, skips idle job logs, and resets tier on date change", async () => {
    const org = await registerOrganization(harness, "Renewal Tier Org");
    const logger = createLogger(harness.env);

    // Explicitly set UTC timezone and [30, 14, 7] lead days for deterministic assertions.
    await harness.prisma.organizationSettings.update({
      where: { organizationId: org.id },
      data: { timezone: "UTC", renewalAlertLeadDaysJson: [30, 14, 7] },
    });

    const contractEndDate = new Date("2027-06-30T00:00:00.000Z");
    const company = await harness.prisma.company.create({
      data: {
        organizationId: org.id,
        name: "Apex Renewals Ltd.",
        lifecycleStatus: "ACTIVE_CUSTOMER",
        contractStartDate: new Date("2026-07-01T00:00:00.000Z"),
        contractEndDate,
        expectedRenewalAmount: "50000.00",
        ownerId: org.userId,
      },
    });

    // 1. 45 days before expiry -> 0 alerts AND idle jobExecutionLog skipped.
    const day45 = addDaysUtc(contractEndDate, -45);
    const sweep45 = await runRenewalAlertsSweep({
      prisma: harness.prisma,
      renewalService: harness.runtime.services.renewalService,
      logger,
      now: day45,
    });
    expect(sweep45.alertedCount).toBe(0);
    expect(
      await harness.prisma.jobExecutionLog.count({
        where: { jobName: "renewal-alerts", status: "SUCCEEDED" },
      }),
    ).toBe(0);

    // 2. 28 days before expiry -> fires tier "30".
    const day28 = addDaysUtc(contractEndDate, -28);
    const sweep28 = await runRenewalAlertsSweep({
      prisma: harness.prisma,
      renewalService: harness.runtime.services.renewalService,
      logger,
      now: day28,
    });
    expect(sweep28.alertedCount).toBe(1);
    expect(
      (await harness.prisma.company.findUniqueOrThrow({ where: { id: company.id } }))
        .renewalAlertTierSent,
    ).toBe("30");

    // Re-running on same day -> idempotent, 0 new alerts.
    const sweep28Repeat = await runRenewalAlertsSweep({
      prisma: harness.prisma,
      renewalService: harness.runtime.services.renewalService,
      logger,
      now: day28,
    });
    expect(sweep28Repeat.alertedCount).toBe(0);

    // 3. 13 days before expiry -> advances to tier "14".
    const sweep13 = await runRenewalAlertsSweep({
      prisma: harness.prisma,
      renewalService: harness.runtime.services.renewalService,
      logger,
      now: addDaysUtc(contractEndDate, -13),
    });
    expect(sweep13.alertedCount).toBe(1);
    expect(
      (await harness.prisma.company.findUniqueOrThrow({ where: { id: company.id } }))
        .renewalAlertTierSent,
    ).toBe("14");

    // 4. 5 days before expiry -> advances to tier "7".
    const sweep5 = await runRenewalAlertsSweep({
      prisma: harness.prisma,
      renewalService: harness.runtime.services.renewalService,
      logger,
      now: addDaysUtc(contractEndDate, -5),
    });
    expect(sweep5.alertedCount).toBe(1);
    expect(
      (await harness.prisma.company.findUniqueOrThrow({ where: { id: company.id } }))
        .renewalAlertTierSent,
    ).toBe("7");

    expect(
      await harness.prisma.notification.count({
        where: { organizationId: org.id, entityId: company.id, type: "CONTRACT_RENEWAL" },
      }),
    ).toBe(3);

    // 5. Updating contractEndDate resets renewalAlertTierSent to null.
    const updateRes = await graphqlRequest<{
      updateCompanyLifecycle: { id: string; renewalAlertTierSent: string | null; version: number };
    }>(
      harness,
      org.token,
      `mutation UpdateLc($input: UpdateCompanyLifecycleInput!) {
        updateCompanyLifecycle(input: $input) { id renewalAlertTierSent version }
      }`,
      {
        input: {
          companyId: company.id,
          version: company.version,
          lifecycleStatus: "ACTIVE_CUSTOMER",
          contractEndDate: "2028-06-30",
          expectedRenewalAmount: "65000.00",
        },
      },
    );
    expect(updateRes.errors).toBeUndefined();
    expect(updateRes.data!.updateCompanyLifecycle.renewalAlertTierSent).toBeNull();
  });

  it("enforces pinned advisory lock exclusion and creates 1-click renewal deals with decimal.js baseAmount", async () => {
    const org = await registerOrganization(harness, "Renewal Deal Org");

    // Verify advisory lock skips overlapping tick.
    const lockResult = await withAdvisoryLock(pgPool, "job:renewal-alerts", async () => {
      const inner = await withAdvisoryLock(pgPool, "job:renewal-alerts", async () => "ran");
      return inner;
    });
    expect(lockResult.acquired).toBe(true);
    if (lockResult.acquired) {
      expect(lockResult.result.acquired).toBe(false);
    }

    // Configure USD exchange rate relative to org defaultCurrency (e.g. 120.50).
    await harness.prisma.organizationSettings.update({
      where: { organizationId: org.id },
      data: { defaultCurrency: "BDT" },
    });
    await harness.prisma.organizationCurrencyRate.create({
      data: {
        organizationId: org.id,
        currencyCode: "USD",
        rateToBase: "120.500000",
      },
    });

    const stage = await harness.prisma.pipelineStage.findFirstOrThrow({
      where: { organizationId: org.id, isInitialQualified: true },
    });

    const company = await harness.prisma.company.create({
      data: {
        organizationId: org.id,
        name: "Global Textiles Ltd.",
        lifecycleStatus: "ACTIVE_CUSTOMER",
        contractEndDate: addDaysUtc(new Date(), 20),
        expectedRenewalAmount: "2000.00",
        ownerId: org.userId,
      },
    });
    const contact = await harness.prisma.contact.create({
      data: {
        organizationId: org.id,
        companyId: company.id,
        firstName: "Karim",
        lastName: "Ahmed",
        email: "karim@globaltextiles.example",
        isPrimary: true,
        ownerId: org.userId,
      },
    });
    const sourceDeal = await harness.prisma.deal.create({
      data: {
        organizationId: org.id,
        title: "FY26 Initial Implementation",
        value: "1500.00",
        amount: "1500.00",
        currency: "USD",
        exchangeRateToBase: "120.500000",
        baseAmount: "180750.00",
        status: "WON",
        stageId: stage.id,
        companyId: company.id,
        contactId: contact.id,
        ownerId: org.userId,
      },
    });

    const renewRes = await graphqlRequest<{
      createRenewalDeal: {
        id: string;
        sourceDealId: string | null;
        companyId: string | null;
        contactId: string | null;
        currency: string;
        value: string;
        baseAmount: string | null;
      };
    }>(
      harness,
      org.token,
      `mutation Renew($input: CreateRenewalDealInput!) {
        createRenewalDeal(input: $input) {
          id
          sourceDealId
          companyId
          contactId
          currency
          value
          baseAmount
        }
      }`,
      {
        input: {
          companyId: company.id,
          sourceDealId: sourceDeal.id,
          title: "FY27 Annual Renewal",
          value: "1234.56",
          currency: "USD",
        },
      },
    );
    expect(renewRes.errors).toBeUndefined();
    const created = renewRes.data!.createRenewalDeal;
    expect(created.sourceDealId).toBe(sourceDeal.id);
    expect(created.companyId).toBe(company.id);
    expect(created.contactId).toBe(contact.id);
    expect(created.currency).toBe("USD");
    // 1234.56 * 120.50 = 148764.48 (exact Decimal ROUND_HALF_UP)
    expect(created.baseAmount).toBe("148764.48");

    expect(
      await harness.prisma.activity.count({
        where: { organizationId: org.id, dealId: created.id, type: "SYSTEM" },
      }),
    ).toBe(1);
    expect(
      await harness.prisma.auditLog.count({
        where: { organizationId: org.id, entityId: created.id, action: "RENEWAL_DEAL_CREATED" },
      }),
    ).toBe(1);

    const upcomingRes = await graphqlRequest<{
      upcomingRenewals: Array<{ companyId: string; daysRemaining: number }>;
    }>(
      harness,
      org.token,
      `query Upcoming { upcomingRenewals(withinDays: 60) { companyId daysRemaining } }`,
    );
    expect(upcomingRes.errors).toBeUndefined();
    expect(upcomingRes.data!.upcomingRenewals.some((r) => r.companyId === company.id)).toBe(true);
  });
});
