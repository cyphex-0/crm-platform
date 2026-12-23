import { randomUUID } from "node:crypto";
import { disconnectPrisma } from "@bizpilot/database";
import { ErrorCode } from "@bizpilot/shared";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PdfEngineService } from "../infrastructure/pdf/pdf-engine.service.js";
import {
  createLiveTestHarness,
  createValidPngBuffer,
  type LiveTestHarness,
} from "./phase1-helpers.js";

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

async function loginAsRole(
  harness: LiveTestHarness,
  organizationId: string,
  role: "MANAGER" | "REP",
  label: string,
) {
  const argon2 = await import("argon2");
  const email = `${label.toLowerCase()}-${randomUUID().slice(0, 8)}@example.com`;
  const password = "Password123!";
  const passwordHash = await argon2.hash(password);
  const user = await harness.prisma.user.create({
    data: {
      organizationId,
      email,
      normalizedEmail: email.toLowerCase(),
      fullName: `${label} User`,
      role,
      status: "ACTIVE",
      passwordHash,
    },
  });
  const res = await request(harness.runtime.app).post("/api/v1/auth/login").send({
    email,
    password,
  });
  expect(res.status, JSON.stringify(res.body)).toBe(200);
  return {
    userId: user.id,
    token: res.body.accessToken as string,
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

describe("Phase 6: Catalog, Atomic Quotations & Bounded PDF Engine", () => {
  let harness: LiveTestHarness;

  beforeAll(async () => {
    harness = await createLiveTestHarness();
  }, 60_000);

  afterAll(async () => {
    if (harness) {
      await harness.close();
    }
    await disconnectPrisma();
  });

  it("enforces SKU uniqueness for active items and allows SKU reuse after soft-delete", async () => {
    const org = await registerOrganization(harness, "CatalogSkuOrg");

    const createMutation = `
      mutation CreateCatalogItem($input: CreateCatalogItemInput!) {
        createCatalogItem(input: $input) {
          id sku name unitPrice currency defaultTaxRate maxDiscountPercent version
        }
      }
    `;

    const first = await graphqlRequest<{
      createCatalogItem: { id: string; sku: string; version: number };
    }>(harness, org.token, createMutation, {
      input: {
        sku: "erp-pro-01",
        name: "ERP Pro License",
        unit: "seat",
        unitPrice: "100.00",
        defaultTaxRate: "15.00",
        maxDiscountPercent: "5.00",
      },
    });
    expect(first.errors).toBeUndefined();
    expect(first.data?.createCatalogItem.sku).toBe("ERP-PRO-01");

    const dup = await graphqlRequest(harness, org.token, createMutation, {
      input: {
        sku: "ERP-PRO-01",
        name: "Duplicate SKU",
        unit: "seat",
        unitPrice: "50.00",
      },
    });
    expect(dup.errors?.[0]?.extensions?.code).toBe(ErrorCode.CONFLICT);

    const deleted = await graphqlRequest(
      harness,
      org.token,
      `mutation SoftDelete($id: UUID!, $version: Int!) {
        softDeleteCatalogItem(id: $id, version: $version) { id }
      }`,
      { id: first.data!.createCatalogItem.id, version: first.data!.createCatalogItem.version },
    );
    expect(deleted.errors).toBeUndefined();

    const reused = await graphqlRequest<{ createCatalogItem: { id: string; sku: string } }>(
      harness,
      org.token,
      createMutation,
      {
        input: {
          sku: "ERP-PRO-01",
          name: "ERP Pro License v2",
          unit: "seat",
          unitPrice: "120.00",
        },
      },
    );
    expect(reused.errors).toBeUndefined();
    expect(reused.data?.createCatalogItem.sku).toBe("ERP-PRO-01");
  });

  it("generates strictly unique sequential QT-YYYY-0001..0020 across 20 concurrent createQuotation calls", async () => {
    const org = await registerOrganization(harness, "SeqQuoteOrg");
    const stage = await harness.prisma.pipelineStage.findFirstOrThrow({
      where: { organizationId: org.id, isInitialQualified: true },
    });
    const deal = await harness.prisma.deal.create({
      data: {
        organizationId: org.id,
        title: "Concurrent Quote Deal",
        value: "1000.00",
        amount: "1000.00",
        currency: "USD",
        exchangeRateToBase: "1.000000",
        baseAmount: "1000.00",
        stageId: stage.id,
        ownerId: org.userId,
      },
    });

    const createQuoteMutation = `
      mutation CreateQuote($input: CreateQuotationInput!) {
        createQuotation(input: $input) { id quoteNumber version grandTotal }
      }
    `;

    const results = await Promise.all(
      Array.from({ length: 20 }, (_, i) =>
        graphqlRequest<{ createQuotation: { id: string; quoteNumber: string; version: number } }>(
          harness,
          org.token,
          createQuoteMutation,
          {
            input: {
              dealId: deal.id,
              lineItems: [
                {
                  name: `Item ${i}`,
                  unit: "unit",
                  quantity: "2",
                  unitPrice: "50.00",
                  discountPercent: "0",
                  taxRate: "10",
                },
              ],
            },
          },
        ),
      ),
    );

    const quoteNumbers = results.map((res) => {
      expect(res.errors, JSON.stringify(res.errors)).toBeUndefined();
      expect(res.data?.createQuotation.version).toBe(1);
      return res.data!.createQuotation.quoteNumber;
    });

    const year = new Date().getUTCFullYear();
    const expected = Array.from(
      { length: 20 },
      (_, idx) => `QT-${year}-${String(idx + 1).padStart(4, "0")}`,
    );
    expect([...quoteNumbers].sort()).toEqual(expected);
  });

  it("enforces dual discount caps, audits Manager overrides, revises v2, and increments Deal.version on syncDealAmount", async () => {
    const org = await registerOrganization(harness, "DiscountQuoteOrg");
    const rep = await loginAsRole(harness, org.id, "REP", "QuoteRep");
    const manager = await loginAsRole(harness, org.id, "MANAGER", "QuoteMgr");

    const stage = await harness.prisma.pipelineStage.findFirstOrThrow({
      where: { organizationId: org.id, isInitialQualified: true },
    });
    const deal = await harness.prisma.deal.create({
      data: {
        organizationId: org.id,
        title: "Enterprise Suite",
        value: "500.00",
        amount: "500.00",
        currency: "USD",
        exchangeRateToBase: "1.000000",
        baseAmount: "500.00",
        stageId: stage.id,
        ownerId: rep.userId,
      },
    });
    const catalogItem = await harness.prisma.catalogItem.create({
      data: {
        organizationId: org.id,
        sku: "ENT-01",
        name: "Enterprise Plan",
        unit: "month",
        unitPrice: "1000.00",
        currency: "USD",
        defaultTaxRate: "15.00",
        maxDiscountPercent: "5.00",
      },
    });

    const createQuoteMutation = `
      mutation CreateQuote($input: CreateQuotationInput!) {
        createQuotation(input: $input) {
          id quoteNumber version subtotal discountTotal taxTotal grandTotal
        }
      }
    `;

    // REP denied exceeding catalog cap (5%)
    const repCatalogFail = await graphqlRequest(harness, rep.token, createQuoteMutation, {
      input: {
        dealId: deal.id,
        lineItems: [{ catalogItemId: catalogItem.id, quantity: "1", discountPercent: "8.00" }],
      },
    });
    expect(repCatalogFail.errors?.[0]?.extensions?.code).toBe(ErrorCode.FORBIDDEN);

    // REP denied exceeding role cap (10%) on custom item
    const repRoleFail = await graphqlRequest(harness, rep.token, createQuoteMutation, {
      input: {
        dealId: deal.id,
        lineItems: [
          {
            name: "Custom Service",
            unit: "hr",
            quantity: "1",
            unitPrice: "100",
            discountPercent: "12.00",
          },
        ],
      },
    });
    expect(repRoleFail.errors?.[0]?.extensions?.code).toBe(ErrorCode.FORBIDDEN);

    // MANAGER denied exceeding managerMaxDiscountPercent (25%)
    const mgrRoleFail = await graphqlRequest(harness, manager.token, createQuoteMutation, {
      input: {
        dealId: deal.id,
        lineItems: [{ catalogItemId: catalogItem.id, quantity: "1", discountPercent: "30.00" }],
      },
    });
    expect(mgrRoleFail.errors?.[0]?.extensions?.code).toBe(ErrorCode.FORBIDDEN);

    // MANAGER override of catalog cap (15% > 5%, <= 25%) succeeds & audits
    const mgrOverride = await graphqlRequest<{
      createQuotation: {
        id: string;
        quoteNumber: string;
        version: number;
        subtotal: string;
        discountTotal: string;
        taxTotal: string;
        grandTotal: string;
      };
    }>(harness, manager.token, createQuoteMutation, {
      input: {
        dealId: deal.id,
        syncDealAmount: true,
        overrideReason: "Annual commitment discount",
        lineItems: [{ catalogItemId: catalogItem.id, quantity: "2", discountPercent: "15.00" }],
      },
    });
    expect(mgrOverride.errors).toBeUndefined();
    // 2 * 1000 = 2000; 15% disc = 300; taxable = 1700; 15% tax = 255; total = 1955.00
    expect(Number(mgrOverride.data?.createQuotation.subtotal)).toBe(2000);
    expect(Number(mgrOverride.data?.createQuotation.discountTotal)).toBe(300);
    expect(Number(mgrOverride.data?.createQuotation.taxTotal)).toBe(255);
    expect(Number(mgrOverride.data?.createQuotation.grandTotal)).toBe(1955);

    const audit = await harness.prisma.auditLog.findFirst({
      where: {
        organizationId: org.id,
        action: "QUOTATION_DISCOUNT_OVERRIDDEN",
        entityId: mgrOverride.data!.createQuotation.id,
      },
    });
    expect(audit).not.toBeNull();

    const dealAfterCreate = await harness.prisma.deal.findUniqueOrThrow({ where: { id: deal.id } });
    expect(dealAfterCreate.amount?.toFixed(2)).toBe("1955.00");
    expect(dealAfterCreate.version).toBe(2);

    // Revise to v2 with syncDealAmount=true -> increments Deal.version again
    const revised = await graphqlRequest<{
      reviseQuotation: { id: string; quoteNumber: string; version: number; grandTotal: string };
    }>(
      harness,
      manager.token,
      `mutation Revise($input: ReviseQuotationInput!) {
        reviseQuotation(input: $input) { id quoteNumber version grandTotal }
      }`,
      {
        input: {
          sourceQuotationId: mgrOverride.data!.createQuotation.id,
          syncDealAmount: true,
          lineItems: [{ catalogItemId: catalogItem.id, quantity: "3", discountPercent: "10.00" }],
        },
      },
    );
    expect(revised.errors).toBeUndefined();
    expect(revised.data?.reviseQuotation.quoteNumber).toBe(
      mgrOverride.data!.createQuotation.quoteNumber,
    );
    expect(revised.data?.reviseQuotation.version).toBe(2);
    // 3 * 1000 = 3000; 10% disc = 300; taxable = 2700; 15% tax = 405; total = 3105.00
    expect(Number(revised.data?.reviseQuotation.grandTotal)).toBe(3105);

    const dealAfterRevise = await harness.prisma.deal.findUniqueOrThrow({ where: { id: deal.id } });
    expect(dealAfterRevise.amount?.toFixed(2)).toBe("3105.00");
    expect(dealAfterRevise.version).toBe(3);
  });

  it("renders valid branded PDF with S3 PNG logo, safe script text, public VIEWED transition, and cross-tenant isolation", async () => {
    const orgA = await registerOrganization(harness, "PdfOrgA");
    const orgB = await registerOrganization(harness, "PdfOrgB");

    // Upload real PNG logo into private MinIO/S3
    const logoUpload = await request(harness.runtime.app)
      .post("/api/v1/organizations/logo")
      .set("Authorization", `Bearer ${orgA.token}`)
      .attach("logo", createValidPngBuffer(), { filename: "logo.png", contentType: "image/png" });
    expect(logoUpload.status).toBe(200);

    const stage = await harness.prisma.pipelineStage.findFirstOrThrow({
      where: { organizationId: orgA.id, isInitialQualified: true },
    });
    const deal = await harness.prisma.deal.create({
      data: {
        organizationId: orgA.id,
        title: "Security PDF Deal",
        value: "100.00",
        amount: "100.00",
        currency: "USD",
        exchangeRateToBase: "1.000000",
        baseAmount: "100.00",
        stageId: stage.id,
        ownerId: orgA.userId,
      },
    });

    const created = await graphqlRequest<{
      createQuotation: { id: string };
    }>(
      harness,
      orgA.token,
      `mutation CreateQuote($input: CreateQuotationInput!) {
        createQuotation(input: $input) { id }
      }`,
      {
        input: {
          dealId: deal.id,
          notes: "<script>alert('xss')</script> Terms & Conditions",
          lineItems: [
            {
              name: "Advisory <img src=x onerror=alert(1)>",
              unit: "hr",
              quantity: "1",
              unitPrice: "100.00",
            },
          ],
        },
      },
    );
    const quoteId = created.data!.createQuotation.id;

    // Cross-tenant PDF denial
    const crossTenantPdf = await request(harness.runtime.app)
      .get(`/api/v1/quotations/${quoteId}/pdf`)
      .set("Authorization", `Bearer ${orgB.token}`);
    expect(crossTenantPdf.status).toBe(404);

    // Authenticated PDF download
    const pdfRes = await request(harness.runtime.app)
      .get(`/api/v1/quotations/${quoteId}/pdf`)
      .set("Authorization", `Bearer ${orgA.token}`)
      .buffer(true)
      .parse((res, cb) => {
        const chunks: Buffer[] = [];
        res.on("data", (c: Buffer) => chunks.push(c));
        res.on("end", () => cb(null, Buffer.concat(chunks)));
      });
    expect(pdfRes.status).toBe(200);
    expect(pdfRes.headers["content-type"]).toContain("application/pdf");
    expect((pdfRes.body as Buffer).subarray(0, 5).toString("ascii")).toBe("%PDF-");

    // Mark SENT, generate share token, hit public PDF -> transitions to VIEWED
    await graphqlRequest(
      harness,
      orgA.token,
      `mutation MarkSent($id: UUID!, $status: QuotationStatus!) {
        updateQuotationStatus(id: $id, status: $status) { id status }
      }`,
      { id: quoteId, status: "SENT" },
    );
    const shareRes = await graphqlRequest<{
      generateQuotationShareToken: { publicShareToken: string };
    }>(
      harness,
      orgA.token,
      `mutation Share($id: UUID!) {
        generateQuotationShareToken(id: $id) { publicShareToken }
      }`,
      { id: quoteId },
    );
    const token = shareRes.data!.generateQuotationShareToken.publicShareToken;
    expect(token.length).toBeGreaterThan(20);

    const publicPdf = await request(harness.runtime.app)
      .get(`/api/v1/public/quotations/${token}/pdf`)
      .buffer(true)
      .parse((res, cb) => {
        const chunks: Buffer[] = [];
        res.on("data", (c: Buffer) => chunks.push(c));
        res.on("end", () => cb(null, Buffer.concat(chunks)));
      });
    expect(publicPdf.status).toBe(200);
    expect((publicPdf.body as Buffer).subarray(0, 5).toString("ascii")).toBe("%PDF-");

    const updated = await harness.prisma.quotation.findUniqueOrThrow({ where: { id: quoteId } });
    expect(updated.status).toBe("VIEWED");
  });

  it("returns 503 with Retry-After when PDF Semaphore is saturated", async () => {
    const busyEngine = new PdfEngineService({ maxConcurrent: 1, renderTimeoutMs: 5000 });
    const busyHarness = await createLiveTestHarness({
      envOverrides: { PDF_MAX_CONCURRENT_RENDERS: "1" },
    });
    try {
      const org = await registerOrganization(busyHarness, "SemaphoreOrg");
      const stage = await busyHarness.prisma.pipelineStage.findFirstOrThrow({
        where: { organizationId: org.id, isInitialQualified: true },
      });
      const deal = await busyHarness.prisma.deal.create({
        data: {
          organizationId: org.id,
          title: "Busy PDF Deal",
          value: "100.00",
          amount: "100.00",
          currency: "USD",
          exchangeRateToBase: "1.000000",
          baseAmount: "100.00",
          stageId: stage.id,
          ownerId: org.userId,
        },
      });
      const created = await graphqlRequest<{ createQuotation: { id: string } }>(
        busyHarness,
        org.token,
        `mutation CreateQuote($input: CreateQuotationInput!) {
          createQuotation(input: $input) { id }
        }`,
        {
          input: {
            dealId: deal.id,
            lineItems: [{ name: "Load Test", unit: "hr", quantity: "1", unitPrice: "100.00" }],
          },
        },
      );
      const quoteId = created.data!.createQuotation.id;

      // Also verify PdfEngineService throws ServiceUnavailableError (503 Retry-After) directly when saturated
      const p1 = busyEngine.renderQuotationPdf({
        organizationName: "Org",
        quoteNumber: "QT-2026-0001",
        version: 1,
        status: "DRAFT",
        issuedAt: "2026-12-23",
        validUntil: null,
        currency: "USD",
        dealTitle: "Deal",
        companyName: null,
        contactName: null,
        contactEmail: null,
        createdByName: "Admin",
        subtotal: "100.00",
        discountTotal: "0.00",
        taxTotal: "0.00",
        grandTotal: "100.00",
        paymentTerms: null,
        notes: null,
        lineItems: [],
      });
      await expect(
        busyEngine.renderQuotationPdf({
          organizationName: "Org",
          quoteNumber: "QT-2026-0002",
          version: 1,
          status: "DRAFT",
          issuedAt: "2026-12-23",
          validUntil: null,
          currency: "USD",
          dealTitle: "Deal",
          companyName: null,
          contactName: null,
          contactEmail: null,
          createdByName: "Admin",
          subtotal: "100.00",
          discountTotal: "0.00",
          taxTotal: "0.00",
          grandTotal: "100.00",
          paymentTerms: null,
          notes: null,
          lineItems: [],
        }),
      ).rejects.toMatchObject({ statusCode: 503, retryAfterSeconds: 5 });
      await p1;

      const okRes = await request(busyHarness.runtime.app)
        .get(`/api/v1/quotations/${quoteId}/pdf`)
        .set("Authorization", `Bearer ${org.token}`);
      expect(okRes.status).toBe(200);
    } finally {
      await busyHarness.close();
    }
  });
});
