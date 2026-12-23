import { randomUUID } from "node:crypto";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createLiveTestHarness, type LiveTestHarness } from "./phase1-helpers.js";

async function registerWorkspace(app: LiveTestHarness["runtime"]["app"], prefix: string) {
  const email = `${prefix}-${randomUUID().slice(0, 8)}@bizpilot.test`;
  const res = await request(app)
    .post("/api/v1/auth/register-workspace")
    .set("Origin", "http://localhost:3000")
    .set("X-BizPilot-Client", "web")
    .send({
      organizationName: `Org ${prefix} ${randomUUID().slice(0, 6)}`,
      fullName: `Admin ${prefix}`,
      email,
      password: "Password123!",
    });
  expect(res.status).toBe(201);
  return {
    orgId: res.body.organization.id as string,
    userId: res.body.user.id as string,
    email,
    accessToken: res.body.accessToken as string,
  };
}

describe("Phase 8B — CTE Sales Analytics & CSV/PDF Executive Exports", () => {
  let harness: LiveTestHarness;
  const createdOrgIds: string[] = [];

  beforeAll(async () => {
    harness = await createLiveTestHarness();
  });

  afterAll(async () => {
    if (createdOrgIds.length > 0) {
      await harness.prisma.organization.deleteMany({
        where: { id: { in: createdOrgIds } },
      });
    }
    await harness.close();
  });

  it("returns safe zeroed metrics on empty date ranges without decimal.js errors", async () => {
    const org = await registerWorkspace(harness.runtime.app, "analytics-empty");
    createdOrgIds.push(org.orgId);

    const dashboard = await harness.runtime.services.analyticsService.getDashboard(
      { userId: org.userId, organizationId: org.orgId, role: "ADMIN", email: org.email },
      { dateFrom: "2020-01-01", dateTo: "2020-01-31" },
    );

    expect(dashboard.kpis.openPipelineBase).toBe("0.00");
    expect(dashboard.kpis.weightedForecastBase).toBe("0.00");
    expect(dashboard.kpis.wonRevenueBase).toBe("0.00");
    expect(dashboard.kpis.winRatePercent).toBe("0.00");
    expect(dashboard.kpis.avgDealSizeBase).toBe("0.00");
    expect(dashboard.cycleVelocity).toEqual({
      sampleSize: 0,
      meanDays: "0.00",
      medianDays: "0.00",
    });
    expect(dashboard.winLossBreakdown).toEqual([]);
    expect(dashboard.leadSourceRoi).toEqual([]);
  });

  it("matches exact Decimal hand calculations, enforces baseAmount currency isolation, CSV neutralization, PDF stream, and 403 for REP", async () => {
    const orgA = await registerWorkspace(harness.runtime.app, "analytics-a");
    const orgB = await registerWorkspace(harness.runtime.app, "analytics-b");
    createdOrgIds.push(orgA.orgId, orgB.orgId);

    await harness.prisma.organizationSettings.update({
      where: { organizationId: orgA.orgId },
      data: { defaultCurrency: "USD", timezone: "Asia/Dhaka" },
    });

    const stages = await harness.prisma.pipelineStage.findMany({
      where: { organizationId: orgA.orgId, isActive: true },
      orderBy: { order: "asc" },
    });
    const stage1 = stages[0]!; // order 1
    const stage2 = stages[2]!; // Qualified
    const wonStage = stages.find((s) => s.isWon)!;
    const lostStage = stages.find((s) => s.isClosed && !s.isWon)!;

    await harness.prisma.pipelineStage.update({
      where: { id: stage1.id },
      data: { winProbability: "20.00" },
    });
    await harness.prisma.pipelineStage.update({
      where: { id: stage2.id },
      data: { winProbability: "50.00" },
    });

    const wonReason = await harness.prisma.winLossReason.findFirstOrThrow({
      where: { organizationId: orgA.orgId, type: "WON" },
    });
    const lostReason = await harness.prisma.winLossReason.findFirstOrThrow({
      where: { organizationId: orgA.orgId, type: "LOST" },
    });

    // Lead source seeding
    const webLead = await harness.prisma.lead.create({
      data: {
        organizationId: orgA.orgId,
        firstName: "=cmd|' /C calc'!A0",
        lastName: "Lead",
        fullName: "=cmd|' /C calc'!A0 Lead",
        status: "CONVERTED",
        source: "WEBSITE",
        ownerId: orgA.userId,
        createdAt: new Date("2026-06-05T04:00:00Z"),
      },
    });
    await harness.prisma.lead.create({
      data: {
        organizationId: orgA.orgId,
        firstName: "Ref",
        lastName: "Prospect",
        fullName: "Ref Prospect",
        status: "NEW",
        source: "REFERRAL",
        ownerId: orgA.userId,
        createdAt: new Date("2026-06-06T04:00:00Z"),
      },
    });

    // Open Deal 1: USD 1000 @ 20% = 200.00 weighted
    const open1 = await harness.prisma.deal.create({
      data: {
        organizationId: orgA.orgId,
        title: "Open Stage 1",
        value: "1000.00",
        amount: "1000.00",
        baseAmount: "1000.00",
        exchangeRateToBase: "1.000000",
        currency: "USD",
        status: "OPEN",
        stageId: stage1.id,
        expectedCloseDate: new Date("2026-07-15"),
        ownerId: orgA.userId,
        createdAt: new Date("2026-06-10T04:00:00Z"),
      },
    });
    // Open Deal 2: BDT converted to USD 2000 @ 50% = 1000.00 weighted
    const open2 = await harness.prisma.deal.create({
      data: {
        organizationId: orgA.orgId,
        title: "Open Stage 2",
        value: "220000.00",
        amount: "220000.00",
        baseAmount: "2000.00",
        exchangeRateToBase: "0.009091",
        currency: "BDT",
        status: "OPEN",
        stageId: stage2.id,
        expectedCloseDate: new Date("2026-08-20"),
        ownerId: orgA.userId,
        createdAt: new Date("2026-06-11T04:00:00Z"),
      },
    });
    // Open Deal 3: foreign currency WITHOUT baseAmount -> must be excluded & counted!
    await harness.prisma.deal.create({
      data: {
        organizationId: orgA.orgId,
        title: "Unconverted EUR Deal",
        value: "9999.00",
        amount: "9999.00",
        baseAmount: null,
        exchangeRateToBase: null,
        currency: "EUR",
        status: "OPEN",
        stageId: stage1.id,
        ownerId: orgA.userId,
        createdAt: new Date("2026-06-12T04:00:00Z"),
      },
    });

    // Won Deal 1: cycle = 10 days, baseAmount = 3000.00 (linked to webLead)
    await harness.prisma.deal.create({
      data: {
        organizationId: orgA.orgId,
        title: "Won Deal 1",
        value: "3000.00",
        amount: "3000.00",
        baseAmount: "3000.00",
        exchangeRateToBase: "1.000000",
        currency: "USD",
        status: "WON",
        stageId: wonStage.id,
        winLossReasonId: wonReason.id,
        sourceLeadId: webLead.id,
        ownerId: orgA.userId,
        createdAt: new Date("2026-06-01T00:00:00Z"),
        closedAt: new Date("2026-06-11T00:00:00Z"),
      },
    });
    // Won Deal 2: cycle = 20 days, baseAmount = 5000.00
    await harness.prisma.deal.create({
      data: {
        organizationId: orgA.orgId,
        title: "Won Deal 2",
        value: "5000.00",
        amount: "5000.00",
        baseAmount: "5000.00",
        exchangeRateToBase: "1.000000",
        currency: "USD",
        status: "WON",
        stageId: wonStage.id,
        winLossReasonId: wonReason.id,
        ownerId: orgA.userId,
        createdAt: new Date("2026-06-02T00:00:00Z"),
        closedAt: new Date("2026-06-22T00:00:00Z"),
      },
    });
    // Won Deal 3: cycle = 30 days, baseAmount = 4000.00 -> median = 20.00, mean = 20.00, avgSize = 4000.00
    await harness.prisma.deal.create({
      data: {
        organizationId: orgA.orgId,
        title: "+Formula Won Deal",
        value: "4000.00",
        amount: "4000.00",
        baseAmount: "4000.00",
        exchangeRateToBase: "1.000000",
        currency: "USD",
        status: "WON",
        stageId: wonStage.id,
        winLossReasonId: wonReason.id,
        ownerId: orgA.userId,
        createdAt: new Date("2026-05-20T00:00:00Z"),
        closedAt: new Date("2026-06-19T00:00:00Z"),
      },
    });
    // Lost Deal 1: win rate = 3 / (3 + 1) = 75.00%
    await harness.prisma.deal.create({
      data: {
        organizationId: orgA.orgId,
        title: "Lost Deal 1",
        value: "2500.00",
        amount: "2500.00",
        baseAmount: "2500.00",
        exchangeRateToBase: "1.000000",
        currency: "USD",
        status: "LOST",
        stageId: lostStage.id,
        winLossReasonId: lostReason.id,
        ownerId: orgA.userId,
        createdAt: new Date("2026-06-01T00:00:00Z"),
        closedAt: new Date("2026-06-15T00:00:00Z"),
      },
    });

    // Org B noise deal (must NEVER leak into Org A!)
    const orgBStage = await harness.prisma.pipelineStage.findFirstOrThrow({
      where: { organizationId: orgB.orgId, isWon: true },
    });
    await harness.prisma.deal.create({
      data: {
        organizationId: orgB.orgId,
        title: "Org B Secret Deal",
        value: "999999.00",
        amount: "999999.00",
        baseAmount: "999999.00",
        exchangeRateToBase: "1.000000",
        currency: "USD",
        status: "WON",
        stageId: orgBStage.id,
        ownerId: orgB.userId,
        createdAt: new Date("2026-06-01T00:00:00Z"),
        closedAt: new Date("2026-06-10T00:00:00Z"),
      },
    });

    // Stage history for funnel conversions (open1 & open2 entered stage1; open2 progressed to stage2)
    await harness.prisma.dealStageHistory.createMany({
      data: [
        {
          organizationId: orgA.orgId,
          dealId: open1.id,
          toStageId: stage1.id,
          movedById: orgA.userId,
          movedAt: new Date("2026-06-10T04:00:00Z"),
        },
        {
          organizationId: orgA.orgId,
          dealId: open2.id,
          toStageId: stage1.id,
          movedById: orgA.userId,
          movedAt: new Date("2026-06-11T04:00:00Z"),
        },
        {
          organizationId: orgA.orgId,
          dealId: open2.id,
          toStageId: stage2.id,
          movedById: orgA.userId,
          movedAt: new Date("2026-06-12T04:00:00Z"),
        },
      ],
    });

    const dash = await harness.runtime.services.analyticsService.getDashboard(
      { userId: orgA.userId, organizationId: orgA.orgId, role: "ADMIN", email: orgA.email },
      { dateFrom: "2026-06-01", dateTo: "2026-06-30" },
    );

    expect(dash.kpis.defaultCurrency).toBe("USD");
    expect(dash.kpis.timezone).toBe("Asia/Dhaka");
    expect(dash.kpis.openDealsCount).toBe(3);
    expect(dash.kpis.excludedUnconvertedCount).toBe(1);
    expect(dash.kpis.openPipelineBase).toBe("3000.00");
    expect(dash.kpis.weightedForecastBase).toBe("1200.00");
    expect(dash.kpis.wonDealsCount).toBe(3);
    expect(dash.kpis.lostDealsCount).toBe(1);
    expect(dash.kpis.wonRevenueBase).toBe("12000.00");
    expect(dash.kpis.winRatePercent).toBe("75.00");
    expect(dash.kpis.avgDealSizeBase).toBe("4000.00");
    expect(dash.cycleVelocity).toEqual({
      sampleSize: 3,
      meanDays: "20.00",
      medianDays: "20.00",
    });

    const funnelStage1 = dash.funnelConversions.find((f) => f.stageId === stage1.id)!;
    expect(funnelStage1.enteredDealCount).toBe(2);
    expect(funnelStage1.progressedDealCount).toBe(1);
    expect(funnelStage1.conversionRatePercent).toBe("50.00");

    const webRoi = dash.leadSourceRoi.find((s) => s.source === "WEBSITE")!;
    expect(webRoi.leadsCount).toBe(1);
    expect(webRoi.convertedLeadsCount).toBe(1);
    expect(webRoi.wonDealsCount).toBe(1);
    expect(webRoi.wonRevenueBase).toBe("3000.00");
    expect(webRoi.conversionRatePercent).toBe("100.00");

    // Verify monthly forecast buckets
    expect(dash.weightedForecastByMonth.map((m) => m.monthKey)).toEqual([
      "2026-07",
      "2026-08",
      "Unscheduled",
    ]);

    // CSV export check (formula-safe)
    const csvRes = await request(harness.runtime.app)
      .get("/api/v1/reports/export?format=csv&dateFrom=2026-06-01&dateTo=2026-06-30")
      .set("Authorization", `Bearer ${orgA.accessToken}`);
    expect(csvRes.status).toBe(200);
    expect(csvRes.headers["content-type"]).toContain("text/csv");
    expect(csvRes.text).toContain("Open Pipeline Base");
    expect(csvRes.text).toContain("12000.00");

    // PDF export check (%PDF- magic header)
    const pdfRes = await request(harness.runtime.app)
      .get("/api/v1/reports/export?format=pdf&dateFrom=2026-06-01&dateTo=2026-06-30")
      .set("Authorization", `Bearer ${orgA.accessToken}`)
      .buffer(true)
      .parse((res, cb) => {
        const chunks: Buffer[] = [];
        res.on("data", (c: Buffer) => chunks.push(c));
        res.on("end", () => cb(null, Buffer.concat(chunks)));
      });
    expect(pdfRes.status).toBe(200);
    expect(pdfRes.headers["content-type"]).toContain("application/pdf");
    expect((pdfRes.body as Buffer).subarray(0, 5).toString("ascii")).toBe("%PDF-");

    // REP role must receive 403 on both GraphQL and REST export
    const rep = await harness.prisma.user.create({
      data: {
        organizationId: orgA.orgId,
        email: `rep-${randomUUID()}@bizpilot.test`,
        normalizedEmail: `rep-${randomUUID()}@bizpilot.test`,
        fullName: "Sales Rep",
        role: "REP",
        status: "ACTIVE",
      },
    });
    const { SignJWT } = await import("jose");
    const secret = new TextEncoder().encode(harness.env.JWT_ACCESS_SECRET);
    const repToken = await new SignJWT({
      sub: rep.id,
      organizationId: orgA.orgId,
      role: "REP",
      email: rep.email,
    })
      .setProtectedHeader({ alg: "HS256" })
      .setIssuedAt()
      .setExpirationTime("15m")
      .sign(secret);

    const repExportRes = await request(harness.runtime.app)
      .get("/api/v1/reports/export?format=csv")
      .set("Authorization", `Bearer ${repToken}`);
    expect(repExportRes.status).toBe(403);

    const repGqlRes = await request(harness.runtime.app)
      .post("/graphql")
      .set("Authorization", `Bearer ${repToken}`)
      .send({ query: "{ salesAnalyticsDashboard { kpis { openPipelineBase } } }" });
    expect(repGqlRes.body.errors?.[0]?.extensions?.code).toBe("FORBIDDEN");
  });
});
