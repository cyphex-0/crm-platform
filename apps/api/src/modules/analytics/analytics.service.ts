import {
  BadRequestError,
  Permission,
  assertPermission,
  roundMoney,
  sanitizeCsvCell,
  toDecimal,
} from "@bizpilot/shared";
import { Prisma, type BizPilotPrismaClient } from "@bizpilot/database";
import { stringify } from "csv-stringify";
import type { Response } from "express";
import { fileTypeFromBuffer } from "file-type";
import type { Logger } from "pino";
import type {
  ExecutiveReportPdfPayload,
  PdfEngineService,
} from "../../infrastructure/pdf/pdf-engine.service.js";
import type { StorageProvider } from "../../infrastructure/storage/storage.interface.js";
import type { AuthContext } from "../../types/express.d.js";
import { getRepVisibilityWhere } from "../common/rep-visibility.js";
import type {
  AnalyticsFilter,
  CycleVelocityDto,
  FunnelConversionDto,
  LeadSourceRoiDto,
  SalesAnalyticsDashboardDto,
  WeightedForecastByMonthDto,
  WeightedForecastByStageDto,
  WinLossBreakdownDto,
} from "./analytics.interface.js";

function formatDateInTimezone(date: Date, timeZone: string): string {
  try {
    const formatter = new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
    return formatter.format(date);
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

function toUtcBoundForDate(isoDate: string, edge: "start" | "end", timeZone: string): Date {
  const [yStr, mStr, dStr] = isoDate.split("-");
  const year = Number(yStr);
  const month = Number(mStr) - 1;
  const day = Number(dStr);
  const baseUtc =
    edge === "start"
      ? Date.UTC(year, month, day, 0, 0, 0, 0)
      : Date.UTC(year, month, day, 23, 59, 59, 999);

  try {
    const noon = new Date(Date.UTC(year, month, day, 12, 0, 0));
    const tzStr = noon.toLocaleString("en-US", { timeZone });
    const utcStr = noon.toLocaleString("en-US", { timeZone: "UTC" });
    const offsetMs = new Date(tzStr).getTime() - new Date(utcStr).getTime();
    return new Date(baseUtc - offsetMs);
  } catch {
    return new Date(baseUtc);
  }
}

function resolveDateRange(
  filter: AnalyticsFilter,
  timeZone: string,
): { dateFrom: string; dateTo: string; startUtc: Date; endUtc: Date } {
  const now = new Date();
  const defaultTo = formatDateInTimezone(now, timeZone);
  const ninetyDaysAgo = new Date(now.getTime() - 90 * 86_400_000);
  const defaultFrom = formatDateInTimezone(ninetyDaysAgo, timeZone);

  const dateFrom = filter.dateFrom ?? defaultFrom;
  const dateTo = filter.dateTo ?? defaultTo;

  if (dateFrom > dateTo) {
    throw new BadRequestError("dateFrom must not be after dateTo", { dateFrom, dateTo });
  }

  return {
    dateFrom,
    dateTo,
    startUtc: toUtcBoundForDate(dateFrom, "start", timeZone),
    endUtc: toUtcBoundForDate(dateTo, "end", timeZone),
  };
}

function safePercent(numerator: string | number, denominator: string | number): string {
  const den = toDecimal(denominator);
  if (den.isZero() || den.isNegative()) {
    return "0.00";
  }
  return roundMoney(toDecimal(numerator).mul(100).div(den), 2).toFixed(2);
}

function safeDecimalStr(value: string | number | null | undefined, places = 2): string {
  if (value === null || value === undefined || value === "") {
    return roundMoney(0, places).toFixed(places);
  }
  const num = Number(value);
  if (!Number.isFinite(num)) {
    return roundMoney(0, places).toFixed(places);
  }
  return roundMoney(String(value), places).toFixed(places);
}

export class AnalyticsService {
  constructor(
    private readonly prisma: BizPilotPrismaClient,
    private readonly storage: StorageProvider,
    private readonly pdfEngine: PdfEngineService,
    private readonly logger: Logger,
  ) {}

  async getDashboard(
    actor: AuthContext,
    filter: AnalyticsFilter = {},
  ): Promise<SalesAnalyticsDashboardDto> {
    assertPermission(actor.role, Permission.ANALYTICS_READ);

    const orgSettings = await this.prisma.organizationSettings.findUnique({
      where: { organizationId: actor.organizationId },
      select: { defaultCurrency: true, timezone: true },
    });
    const defaultCurrency = orgSettings?.defaultCurrency ?? "USD";
    const timezone = orgSettings?.timezone ?? "UTC";
    const { dateFrom, dateTo, startUtc, endUtc } = resolveDateRange(filter, timezone);

    const visibility = await getRepVisibilityWhere(this.prisma, actor);
    const effectiveOwnerId = visibility.ownerId ?? filter.ownerId ?? null;
    const stageId = filter.stageId ?? null;
    const sourceFilter = filter.source ?? null;

    const dealOwnerClause = effectiveOwnerId
      ? Prisma.sql`AND d."ownerId" = ${effectiveOwnerId}::uuid`
      : Prisma.empty;
    const dealStageClause = stageId ? Prisma.sql`AND d."stageId" = ${stageId}::uuid` : Prisma.empty;
    const dealSourceClause = sourceFilter
      ? Prisma.sql`AND EXISTS (
          SELECT 1 FROM "Lead" l
          WHERE l."id" = d."sourceLeadId"
            AND l."organizationId" = ${actor.organizationId}::uuid
            AND l."source"::text = ${sourceFilter}
        )`
      : Prisma.empty;
    const leadOwnerClause = effectiveOwnerId
      ? Prisma.sql`AND l."ownerId" = ${effectiveOwnerId}::uuid`
      : Prisma.empty;
    const leadSourceClause = sourceFilter
      ? Prisma.sql`AND l."source"::text = ${sourceFilter}`
      : Prisma.empty;

    // Strict base currency expression: never sum mixed currencies blindly.
    const baseAmtExpr = Prisma.sql`
      CASE
        WHEN d."baseAmount" IS NOT NULL THEN d."baseAmount"
        WHEN d."currency" = ${defaultCurrency} THEN COALESCE(d."amount", d."value")
        ELSE NULL
      END
    `;

    // 1. KPI Aggregation CTE (open deals created in range + closed deals closed in range)
    const [kpiRow] = await this.prisma.$queryRaw<
      Array<{
        open_count: bigint | number;
        won_count: bigint | number;
        lost_count: bigint | number;
        excluded_unconverted_count: bigint | number;
        open_pipeline_base: string | null;
        weighted_forecast_base: string | null;
        won_revenue_base: string | null;
      }>
    >(Prisma.sql`
      WITH scoped_deals AS (
        SELECT
          d."id",
          d."status",
          d."createdAt",
          d."closedAt",
          ps."winProbability",
          ${baseAmtExpr} AS base_amt
        FROM "Deal" d
        INNER JOIN "PipelineStage" ps
          ON ps."id" = d."stageId" AND ps."organizationId" = d."organizationId"
        WHERE d."organizationId" = ${actor.organizationId}::uuid
          AND d."deletedAt" IS NULL
          ${dealOwnerClause}
          ${dealStageClause}
          ${dealSourceClause}
          AND (
            (d."status" = 'OPEN' AND d."createdAt" >= ${startUtc} AND d."createdAt" <= ${endUtc})
            OR (d."status" IN ('WON', 'LOST') AND d."closedAt" >= ${startUtc} AND d."closedAt" <= ${endUtc})
          )
      )
      SELECT
        COUNT(*) FILTER (WHERE status = 'OPEN')::bigint AS open_count,
        COUNT(*) FILTER (WHERE status = 'WON')::bigint AS won_count,
        COUNT(*) FILTER (WHERE status = 'LOST')::bigint AS lost_count,
        COUNT(*) FILTER (WHERE base_amt IS NULL)::bigint AS excluded_unconverted_count,
        COALESCE(SUM(base_amt) FILTER (WHERE status = 'OPEN'), 0)::text AS open_pipeline_base,
        COALESCE(
          SUM(base_amt * ("winProbability" / 100.0)) FILTER (WHERE status = 'OPEN'),
          0
        )::text AS weighted_forecast_base,
        COALESCE(SUM(base_amt) FILTER (WHERE status = 'WON'), 0)::text AS won_revenue_base
      FROM scoped_deals
    `);

    const openDealsCount = Number(kpiRow?.open_count ?? 0);
    const wonDealsCount = Number(kpiRow?.won_count ?? 0);
    const lostDealsCount = Number(kpiRow?.lost_count ?? 0);
    const excludedUnconvertedCount = Number(kpiRow?.excluded_unconverted_count ?? 0);
    const openPipelineBase = safeDecimalStr(kpiRow?.open_pipeline_base);
    const weightedForecastBase = safeDecimalStr(kpiRow?.weighted_forecast_base);
    const wonRevenueBase = safeDecimalStr(kpiRow?.won_revenue_base);
    const winRatePercent = safePercent(wonDealsCount, wonDealsCount + lostDealsCount);
    const avgDealSizeBase =
      wonDealsCount > 0
        ? roundMoney(toDecimal(wonRevenueBase).div(wonDealsCount), 2).toFixed(2)
        : "0.00";

    // 2. Weighted Forecast by Stage (open deals in range)
    const stageRows = await this.prisma.$queryRaw<
      Array<{
        stage_id: string;
        stage_name: string;
        color: string;
        stage_order: number;
        win_probability: string;
        deal_count: bigint | number;
        nominal_base: string | null;
      }>
    >(Prisma.sql`
      SELECT
        ps."id" AS stage_id,
        ps."name" AS stage_name,
        ps."color" AS color,
        ps."order" AS stage_order,
        ps."winProbability"::text AS win_probability,
        COUNT(d."id") FILTER (WHERE d."id" IS NOT NULL)::bigint AS deal_count,
        COALESCE(SUM(${baseAmtExpr}), 0)::text AS nominal_base
      FROM "PipelineStage" ps
      LEFT JOIN "Deal" d
        ON d."stageId" = ps."id"
        AND d."organizationId" = ps."organizationId"
        AND d."deletedAt" IS NULL
        AND d."status" = 'OPEN'
        AND d."createdAt" >= ${startUtc}
        AND d."createdAt" <= ${endUtc}
        ${dealOwnerClause}
        ${dealSourceClause}
      WHERE ps."organizationId" = ${actor.organizationId}::uuid
        AND ps."isActive" = true
        AND ps."isClosed" = false
        ${stageId ? Prisma.sql`AND ps."id" = ${stageId}::uuid` : Prisma.empty}
      GROUP BY ps."id", ps."name", ps."color", ps."order", ps."winProbability"
      ORDER BY ps."order" ASC
    `);

    const weightedForecastByStage: WeightedForecastByStageDto[] = stageRows.map((row) => {
      const nominal = safeDecimalStr(row.nominal_base);
      const prob = safeDecimalStr(row.win_probability);
      const weighted = roundMoney(toDecimal(nominal).mul(toDecimal(prob)).div(100), 2).toFixed(2);
      return {
        stageId: row.stage_id,
        stageName: row.stage_name,
        color: row.color,
        order: row.stage_order,
        winProbability: prob,
        dealCount: Number(row.deal_count),
        nominalAmountBase: nominal,
        weightedAmountBase: weighted,
      };
    });

    // 3. Weighted Forecast by Expected Close Month (in org timezone)
    const monthRows = await this.prisma.$queryRaw<
      Array<{
        month_key: string;
        deal_count: bigint | number;
        nominal_base: string | null;
        weighted_base: string | null;
      }>
    >(Prisma.sql`
      SELECT
        COALESCE(
          TO_CHAR(d."expectedCloseDate", 'YYYY-MM'),
          'Unscheduled'
        ) AS month_key,
        COUNT(*)::bigint AS deal_count,
        COALESCE(SUM(${baseAmtExpr}), 0)::text AS nominal_base,
        COALESCE(SUM(${baseAmtExpr} * (ps."winProbability" / 100.0)), 0)::text AS weighted_base
      FROM "Deal" d
      INNER JOIN "PipelineStage" ps
        ON ps."id" = d."stageId" AND ps."organizationId" = d."organizationId"
      WHERE d."organizationId" = ${actor.organizationId}::uuid
        AND d."deletedAt" IS NULL
        AND d."status" = 'OPEN'
        AND d."createdAt" >= ${startUtc}
        AND d."createdAt" <= ${endUtc}
        ${dealOwnerClause}
        ${dealStageClause}
        ${dealSourceClause}
      GROUP BY month_key
      ORDER BY month_key ASC
    `);

    const weightedForecastByMonth: WeightedForecastByMonthDto[] = monthRows.map((row) => ({
      monthKey: row.month_key,
      dealCount: Number(row.deal_count),
      nominalAmountBase: safeDecimalStr(row.nominal_base),
      weightedAmountBase: safeDecimalStr(row.weighted_base),
    }));

    // 4. Funnel Conversion Rates (DealStageHistory CTE)
    const activeStages = await this.prisma.pipelineStage.findMany({
      where: {
        organizationId: actor.organizationId,
        isActive: true,
        OR: [{ isClosed: false }, { isWon: true }],
      },
      orderBy: { order: "asc" },
      select: { id: true, name: true, color: true, order: true },
    });

    const stageEntries = await this.prisma.$queryRaw<
      Array<{ stage_id: string; deal_id: string }>
    >(Prisma.sql`
      WITH deal_stages AS (
        SELECT DISTINCT h."toStageId" AS stage_id, h."dealId" AS deal_id
        FROM "DealStageHistory" h
        INNER JOIN "Deal" d
          ON d."id" = h."dealId" AND d."organizationId" = h."organizationId"
        WHERE h."organizationId" = ${actor.organizationId}::uuid
          AND d."deletedAt" IS NULL
          AND h."movedAt" >= ${startUtc}
          AND h."movedAt" <= ${endUtc}
          ${dealOwnerClause}
          ${dealSourceClause}
      )
      SELECT stage_id::text, deal_id::text FROM deal_stages
    `);

    const dealsByStage = new Map<string, Set<string>>();
    for (const entry of stageEntries) {
      let set = dealsByStage.get(entry.stage_id);
      if (!set) {
        set = new Set<string>();
        dealsByStage.set(entry.stage_id, set);
      }
      set.add(entry.deal_id);
    }

    const funnelConversions: FunnelConversionDto[] = activeStages.map((stage, idx) => {
      const currentSet = dealsByStage.get(stage.id) ?? new Set<string>();
      const nextStage = activeStages[idx + 1] ?? null;
      let progressedCount = 0;
      if (nextStage) {
        // Count deals that entered this stage and also entered ANY subsequent stage
        const laterStageIds = activeStages.slice(idx + 1).map((s) => s.id);
        for (const dealId of currentSet) {
          if (laterStageIds.some((sid) => dealsByStage.get(sid)?.has(dealId))) {
            progressedCount += 1;
          }
        }
      }
      return {
        stageId: stage.id,
        stageName: stage.name,
        color: stage.color,
        order: stage.order,
        enteredDealCount: currentSet.size,
        nextStageId: nextStage?.id ?? null,
        nextStageName: nextStage?.name ?? null,
        progressedDealCount: progressedCount,
        conversionRatePercent: nextStage ? safePercent(progressedCount, currentSet.size) : "0.00",
      };
    });

    // 5. Sales Cycle Velocity (mean + median days to Closed Won; empty-set safe)
    const [velocityRow] = await this.prisma.$queryRaw<
      Array<{
        sample_size: bigint | number;
        mean_days: string | null;
        median_days: string | null;
      }>
    >(Prisma.sql`
      WITH won_cycles AS (
        SELECT
          GREATEST(EXTRACT(EPOCH FROM (d."closedAt" - d."createdAt")) / 86400.0, 0) AS cycle_days
        FROM "Deal" d
        WHERE d."organizationId" = ${actor.organizationId}::uuid
          AND d."deletedAt" IS NULL
          AND d."status" = 'WON'
          AND d."closedAt" IS NOT NULL
          AND d."closedAt" >= ${startUtc}
          AND d."closedAt" <= ${endUtc}
          ${dealOwnerClause}
          ${dealStageClause}
          ${dealSourceClause}
      )
      SELECT
        COUNT(*)::bigint AS sample_size,
        AVG(cycle_days)::text AS mean_days,
        PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY cycle_days)::text AS median_days
      FROM won_cycles
    `);

    const cycleVelocity: CycleVelocityDto = {
      sampleSize: Number(velocityRow?.sample_size ?? 0),
      meanDays: safeDecimalStr(velocityRow?.mean_days, 2),
      medianDays: safeDecimalStr(velocityRow?.median_days, 2),
    };

    // 6. Win/Loss Reason Breakdown
    const winLossRows = await this.prisma.$queryRaw<
      Array<{
        reason_type: string | null;
        reason_label: string | null;
        deal_count: bigint | number;
        total_amount_base: string | null;
      }>
    >(Prisma.sql`
      SELECT
        COALESCE(wlr."type"::text, d."status"::text) AS reason_type,
        COALESCE(wlr."label", 'Unspecified') AS reason_label,
        COUNT(d."id")::bigint AS deal_count,
        COALESCE(SUM(${baseAmtExpr}), 0)::text AS total_amount_base
      FROM "Deal" d
      LEFT JOIN "WinLossReason" wlr
        ON wlr."id" = d."winLossReasonId" AND wlr."organizationId" = d."organizationId"
      WHERE d."organizationId" = ${actor.organizationId}::uuid
        AND d."deletedAt" IS NULL
        AND d."status" IN ('WON', 'LOST')
        AND d."closedAt" >= ${startUtc}
        AND d."closedAt" <= ${endUtc}
        ${dealOwnerClause}
        ${dealStageClause}
        ${dealSourceClause}
      GROUP BY reason_type, reason_label
      ORDER BY deal_count DESC, reason_label ASC
    `);

    const totalClosedCount = winLossRows.reduce((sum, row) => sum + Number(row.deal_count), 0);
    const winLossBreakdown: WinLossBreakdownDto[] = winLossRows.map((row) => {
      const normalizedType =
        row.reason_type === "WON" || row.reason_type === "LOST" ? row.reason_type : "UNSPECIFIED";
      const dealCount = Number(row.deal_count);
      return {
        reasonType: normalizedType,
        reasonLabel: row.reason_label ?? "Unspecified",
        dealCount,
        totalAmountBase: safeDecimalStr(row.total_amount_base),
        sharePercent: safePercent(dealCount, totalClosedCount),
      };
    });

    // 7. Lead Source ROI CTE
    const sourceRows = await this.prisma.$queryRaw<
      Array<{
        source: string;
        leads_count: bigint | number;
        converted_leads_count: bigint | number;
        won_deals_count: bigint | number;
        pipeline_amount_base: string | null;
        won_revenue_base: string | null;
      }>
    >(Prisma.sql`
      WITH scoped_leads AS (
        SELECT
          l."id",
          l."source"::text AS source,
          l."status",
          l."convertedDealId"
        FROM "Lead" l
        WHERE l."organizationId" = ${actor.organizationId}::uuid
          AND l."deletedAt" IS NULL
          AND l."createdAt" >= ${startUtc}
          AND l."createdAt" <= ${endUtc}
          ${leadOwnerClause}
          ${leadSourceClause}
      ),
      lead_deals AS (
        SELECT
          sl."source",
          d."id" AS deal_id,
          d."status",
          ${baseAmtExpr} AS base_amt
        FROM scoped_leads sl
        LEFT JOIN "Deal" d
          ON (d."id" = sl."convertedDealId" OR d."sourceLeadId" = sl."id")
          AND d."organizationId" = ${actor.organizationId}::uuid
          AND d."deletedAt" IS NULL
      ),
      lead_counts AS (
        SELECT
          source,
          COUNT(*)::bigint AS leads_count,
          COUNT(*) FILTER (WHERE status = 'CONVERTED')::bigint AS converted_leads_count
        FROM scoped_leads
        GROUP BY source
      ),
      deal_rollup AS (
        SELECT
          source,
          COUNT(DISTINCT deal_id) FILTER (WHERE status = 'WON')::bigint AS won_deals_count,
          COALESCE(SUM(base_amt) FILTER (WHERE status = 'OPEN'), 0)::text AS pipeline_amount_base,
          COALESCE(SUM(base_amt) FILTER (WHERE status = 'WON'), 0)::text AS won_revenue_base
        FROM (
          SELECT DISTINCT source, deal_id, status, base_amt
          FROM lead_deals
          WHERE deal_id IS NOT NULL
        ) dedup
        GROUP BY source
      )
      SELECT
        lc.source,
        lc.leads_count,
        lc.converted_leads_count,
        COALESCE(dr.won_deals_count, 0)::bigint AS won_deals_count,
        COALESCE(dr.pipeline_amount_base, '0')::text AS pipeline_amount_base,
        COALESCE(dr.won_revenue_base, '0')::text AS won_revenue_base
      FROM lead_counts lc
      LEFT JOIN deal_rollup dr ON dr.source = lc.source
      ORDER BY lc.leads_count DESC, lc.source ASC
    `);

    const leadSourceRoi: LeadSourceRoiDto[] = sourceRows.map((row) => {
      const leadsCount = Number(row.leads_count);
      const convertedLeadsCount = Number(row.converted_leads_count);
      return {
        source: row.source,
        leadsCount,
        convertedLeadsCount,
        wonDealsCount: Number(row.won_deals_count),
        conversionRatePercent: safePercent(convertedLeadsCount, leadsCount),
        pipelineAmountBase: safeDecimalStr(row.pipeline_amount_base),
        wonRevenueBase: safeDecimalStr(row.won_revenue_base),
      };
    });

    return {
      kpis: {
        defaultCurrency,
        timezone,
        dateFrom,
        dateTo,
        openDealsCount,
        wonDealsCount,
        lostDealsCount,
        excludedUnconvertedCount,
        openPipelineBase,
        weightedForecastBase,
        wonRevenueBase,
        winRatePercent,
        avgDealSizeBase,
      },
      weightedForecastByStage,
      weightedForecastByMonth,
      funnelConversions,
      cycleVelocity,
      winLossBreakdown,
      leadSourceRoi,
    };
  }

  async exportCsvStream(actor: AuthContext, filter: AnalyticsFilter, res: Response): Promise<void> {
    assertPermission(actor.role, Permission.REPORTS_EXPORT);
    const dashboard = await this.getDashboard(actor, filter);
    const filename = `bizpilot-sales-analytics-${dashboard.kpis.dateFrom}-to-${dashboard.kpis.dateTo}.csv`;

    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Cache-Control", "private, no-store");

    const stringifier = stringify({ quoted_string: true });
    stringifier.pipe(res);

    const writeRow = (cells: unknown[]) => {
      stringifier.write(cells.map((cell) => sanitizeCsvCell(cell)));
    };

    writeRow(["Section", "Metric / Label", "Count / Secondary", "Value 1", "Value 2", "Extra"]);
    writeRow([
      "KPI",
      "Date Range",
      dashboard.kpis.timezone,
      dashboard.kpis.dateFrom,
      dashboard.kpis.dateTo,
      dashboard.kpis.defaultCurrency,
    ]);
    writeRow([
      "KPI",
      "Open Pipeline Base",
      dashboard.kpis.openDealsCount,
      dashboard.kpis.openPipelineBase,
      dashboard.kpis.defaultCurrency,
      "",
    ]);
    writeRow([
      "KPI",
      "Weighted Forecast Base",
      dashboard.kpis.openDealsCount,
      dashboard.kpis.weightedForecastBase,
      dashboard.kpis.defaultCurrency,
      "",
    ]);
    writeRow([
      "KPI",
      "Won Revenue Base",
      dashboard.kpis.wonDealsCount,
      dashboard.kpis.wonRevenueBase,
      dashboard.kpis.defaultCurrency,
      "",
    ]);
    writeRow([
      "KPI",
      "Lost Deals",
      dashboard.kpis.lostDealsCount,
      dashboard.kpis.winRatePercent,
      "Win Rate %",
      "",
    ]);
    writeRow([
      "KPI",
      "Average Won Deal Size",
      dashboard.kpis.wonDealsCount,
      dashboard.kpis.avgDealSizeBase,
      dashboard.kpis.defaultCurrency,
      "",
    ]);
    writeRow([
      "KPI",
      "Sales Cycle Velocity (Days)",
      dashboard.cycleVelocity.sampleSize,
      dashboard.cycleVelocity.meanDays,
      dashboard.cycleVelocity.medianDays,
      "Mean / Median",
    ]);

    for (const row of dashboard.weightedForecastByStage) {
      writeRow([
        "Forecast By Stage",
        row.stageName,
        row.dealCount,
        row.nominalAmountBase,
        row.weightedAmountBase,
        `${row.winProbability}%`,
      ]);
    }
    for (const row of dashboard.weightedForecastByMonth) {
      writeRow([
        "Forecast By Month",
        row.monthKey,
        row.dealCount,
        row.nominalAmountBase,
        row.weightedAmountBase,
        "",
      ]);
    }
    for (const row of dashboard.funnelConversions) {
      writeRow([
        "Funnel Conversion",
        row.stageName,
        row.enteredDealCount,
        row.progressedDealCount,
        `${row.conversionRatePercent}%`,
        row.nextStageName ?? "Terminal",
      ]);
    }
    for (const row of dashboard.winLossBreakdown) {
      writeRow([
        "Win/Loss Breakdown",
        `${row.reasonType}: ${row.reasonLabel}`,
        row.dealCount,
        row.totalAmountBase,
        `${row.sharePercent}%`,
        "",
      ]);
    }
    for (const row of dashboard.leadSourceRoi) {
      writeRow([
        "Lead Source ROI",
        row.source,
        row.leadsCount,
        row.convertedLeadsCount,
        row.wonRevenueBase,
        `${row.conversionRatePercent}%`,
      ]);
    }

    await new Promise<void>((resolve, reject) => {
      stringifier.on("end", resolve);
      stringifier.on("error", reject);
      res.on("error", reject);
      stringifier.end();
    });
  }

  private async loadLogoDataUrl(logoStorageKey: string | null): Promise<string | null> {
    if (!logoStorageKey) return null;
    try {
      const buf = await this.storage.getObjectBuffer(logoStorageKey);
      const detected = await fileTypeFromBuffer(buf);
      if (detected?.mime === "image/png" || detected?.mime === "image/jpeg") {
        return `data:${detected.mime};base64,${buf.toString("base64")}`;
      }
      return null;
    } catch (err) {
      this.logger.warn({ err, logoStorageKey }, "Skipping org logo in executive PDF report");
      return null;
    }
  }

  async exportPdfBuffer(
    actor: AuthContext,
    filter: AnalyticsFilter,
  ): Promise<{ buffer: Buffer; filename: string }> {
    assertPermission(actor.role, Permission.REPORTS_EXPORT);
    const [dashboard, org] = await Promise.all([
      this.getDashboard(actor, filter),
      this.prisma.organization.findUniqueOrThrow({
        where: { id: actor.organizationId },
        select: { name: true, logoStorageKey: true },
      }),
    ]);

    const logoDataUrl = await this.loadLogoDataUrl(org.logoStorageKey);
    const payload: ExecutiveReportPdfPayload = {
      organizationName: org.name,
      logoDataUrl,
      generatedAt: new Date().toISOString().slice(0, 16).replace("T", " ") + " UTC",
      dateFrom: dashboard.kpis.dateFrom,
      dateTo: dashboard.kpis.dateTo,
      timezone: dashboard.kpis.timezone,
      currency: dashboard.kpis.defaultCurrency,
      kpis: {
        openPipelineBase: dashboard.kpis.openPipelineBase,
        weightedForecastBase: dashboard.kpis.weightedForecastBase,
        wonRevenueBase: dashboard.kpis.wonRevenueBase,
        winRatePercent: dashboard.kpis.winRatePercent,
        avgDealSizeBase: dashboard.kpis.avgDealSizeBase,
        openDealsCount: dashboard.kpis.openDealsCount,
        wonDealsCount: dashboard.kpis.wonDealsCount,
        lostDealsCount: dashboard.kpis.lostDealsCount,
        excludedUnconvertedCount: dashboard.kpis.excludedUnconvertedCount,
      },
      cycleVelocity: dashboard.cycleVelocity,
      weightedForecastByStage: dashboard.weightedForecastByStage,
      funnelConversions: dashboard.funnelConversions,
      winLossBreakdown: dashboard.winLossBreakdown,
      leadSourceRoi: dashboard.leadSourceRoi,
    };

    const buffer = await this.pdfEngine.renderExecutiveReportPdf(payload);
    const filename = `bizpilot-executive-report-${dashboard.kpis.dateFrom}-to-${dashboard.kpis.dateTo}.pdf`;
    return { buffer, filename };
  }
}
