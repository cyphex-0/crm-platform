"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { SalesAnalyticsDashboardQuery } from "../../graphql/generated";
import { AnalyticsChartCard } from "./analytics-chart-card";

type DashboardData = SalesAnalyticsDashboardQuery["salesAnalyticsDashboard"];

const PALETTE = {
  primary: "#1D4ED8",
  teal: "#0F766E",
  amber: "#B45309",
  crimson: "#B91C1C",
  slate: "#475569",
  grid: "#E2E8F0",
  axis: "#334155",
} as const;

function formatCompactMoney(val: number, currency: string): string {
  if (Math.abs(val) >= 1_000_000) return `${currency} ${(val / 1_000_000).toFixed(1)}M`;
  if (Math.abs(val) >= 1_000) return `${currency} ${(val / 1_000).toFixed(1)}K`;
  return `${currency} ${val.toFixed(0)}`;
}

export interface AnalyticsChartsGridProps {
  data?: DashboardData;
  loading: boolean;
  errorMessage?: string | null;
}

export function AnalyticsChartsGrid({ data, loading, errorMessage }: AnalyticsChartsGridProps) {
  const currency = data?.kpis.defaultCurrency ?? "USD";

  const stageChartData = (data?.weightedForecastByStage ?? []).map((row) => ({
    name: row.stageName,
    nominal: Number(row.nominalAmountBase),
    weighted: Number(row.weightedAmountBase),
    dealCount: row.dealCount,
    probability: row.winProbability,
  }));

  const monthChartData = (data?.weightedForecastByMonth ?? []).map((row) => ({
    name: row.monthKey,
    nominal: Number(row.nominalAmountBase),
    weighted: Number(row.weightedAmountBase),
    dealCount: row.dealCount,
  }));

  const funnelChartData = (data?.funnelConversions ?? []).map((row) => ({
    name: row.stageName,
    entered: row.enteredDealCount,
    progressed: row.progressedDealCount,
    conversionRate: Number(row.conversionRatePercent),
    color: row.color || PALETTE.primary,
  }));

  const winLossData = (data?.winLossBreakdown ?? []).map((row) => ({
    name: `${row.reasonType === "WON" ? "Won" : row.reasonType === "LOST" ? "Lost" : "Other"}: ${row.reasonLabel}`,
    count: row.dealCount,
    amount: Number(row.totalAmountBase),
    share: row.sharePercent,
    type: row.reasonType,
  }));

  const sourceRoi = data?.leadSourceRoi ?? [];

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <AnalyticsChartCard
        title="Weighted Forecast by Stage"
        description={`Nominal vs probability-weighted open pipeline (${currency})`}
        loading={loading}
        errorMessage={errorMessage}
        isEmpty={stageChartData.every((r) => r.dealCount === 0)}
        accessibleSummary={
          <table>
            <thead>
              <tr>
                <th>Stage</th>
                <th>Nominal</th>
                <th>Weighted</th>
              </tr>
            </thead>
            <tbody>
              {stageChartData.map((r) => (
                <tr key={r.name}>
                  <td>{r.name}</td>
                  <td>{r.nominal.toFixed(2)}</td>
                  <td>{r.weighted.toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        }
      >
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={stageChartData} margin={{ top: 8, right: 12, left: 4, bottom: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={PALETTE.grid} vertical={false} />
              <XAxis dataKey="name" tick={{ fill: PALETTE.axis, fontSize: 12 }} />
              <YAxis
                tick={{ fill: PALETTE.axis, fontSize: 11 }}
                tickFormatter={(v) => formatCompactMoney(Number(v), "")}
              />
              <Tooltip
                formatter={(val: number, name: string) => [
                  `${currency} ${Number(val).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
                  name === "nominal" ? "Nominal Pipeline" : "Weighted Forecast",
                ]}
              />
              <Legend />
              <Bar dataKey="nominal" name="Nominal" fill={PALETTE.slate} radius={[4, 4, 0, 0]} />
              <Bar
                dataKey="weighted"
                name="Weighted"
                fill={PALETTE.primary}
                radius={[4, 4, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </AnalyticsChartCard>

      <AnalyticsChartCard
        title="Weighted Forecast by Close Month"
        description="Expected close revenue distribution across upcoming months"
        loading={loading}
        errorMessage={errorMessage}
        isEmpty={monthChartData.length === 0}
      >
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={monthChartData} margin={{ top: 8, right: 12, left: 4, bottom: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={PALETTE.grid} vertical={false} />
              <XAxis dataKey="name" tick={{ fill: PALETTE.axis, fontSize: 12 }} />
              <YAxis
                tick={{ fill: PALETTE.axis, fontSize: 11 }}
                tickFormatter={(v) => formatCompactMoney(Number(v), "")}
              />
              <Tooltip
                formatter={(val: number, name: string) => [
                  `${currency} ${Number(val).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
                  name === "nominal" ? "Nominal" : "Weighted",
                ]}
              />
              <Legend />
              <Bar dataKey="nominal" name="Nominal" fill="#94A3B8" radius={[4, 4, 0, 0]} />
              <Bar dataKey="weighted" name="Weighted" fill={PALETTE.teal} radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </AnalyticsChartCard>

      <AnalyticsChartCard
        title="Stage Funnel Conversions"
        description="Deals entering each active stage and progressing forward"
        loading={loading}
        errorMessage={errorMessage}
        isEmpty={funnelChartData.every((r) => r.entered === 0)}
      >
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={funnelChartData} margin={{ top: 8, right: 12, left: 4, bottom: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={PALETTE.grid} vertical={false} />
              <XAxis dataKey="name" tick={{ fill: PALETTE.axis, fontSize: 12 }} />
              <YAxis allowDecimals={false} tick={{ fill: PALETTE.axis, fontSize: 11 }} />
              <Tooltip
                formatter={(val: number, name: string) => [
                  val,
                  name === "entered" ? "Entered Stage" : "Progressed to Next",
                ]}
              />
              <Legend />
              <Bar dataKey="entered" name="Entered" fill={PALETTE.primary} radius={[4, 4, 0, 0]} />
              <Bar
                dataKey="progressed"
                name="Progressed"
                fill={PALETTE.teal}
                radius={[4, 4, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </AnalyticsChartCard>

      <AnalyticsChartCard
        title="Win / Loss Reason Breakdown"
        description="Closed deals grouped by outcome and standardized reason"
        loading={loading}
        errorMessage={errorMessage}
        isEmpty={winLossData.length === 0}
      >
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={winLossData}
              layout="vertical"
              margin={{ top: 8, right: 20, left: 16, bottom: 8 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke={PALETTE.grid} horizontal={false} />
              <XAxis
                type="number"
                allowDecimals={false}
                tick={{ fill: PALETTE.axis, fontSize: 11 }}
              />
              <YAxis
                type="category"
                dataKey="name"
                width={140}
                tick={{ fill: PALETTE.axis, fontSize: 11 }}
              />
              <Tooltip
                formatter={(val: number) => [`${val} deal${val === 1 ? "" : "s"}`, "Count"]}
              />
              <Bar dataKey="count" name="Deals" radius={[0, 4, 4, 0]}>
                {winLossData.map((entry) => (
                  <Cell
                    key={entry.name}
                    fill={
                      entry.type === "WON"
                        ? PALETTE.teal
                        : entry.type === "LOST"
                          ? PALETTE.crimson
                          : PALETTE.slate
                    }
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </AnalyticsChartCard>

      <AnalyticsChartCard
        title="Lead Source ROI"
        description={`Lead volume, conversion efficiency, and closed revenue (${currency})`}
        loading={loading}
        errorMessage={errorMessage}
        isEmpty={sourceRoi.length === 0}
        className="lg:col-span-2"
      >
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-border text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                <th className="py-2.5 pr-4">Source</th>
                <th className="px-3 py-2.5 text-right">Leads</th>
                <th className="px-3 py-2.5 text-right">Converted</th>
                <th className="px-3 py-2.5 text-right">Conv %</th>
                <th className="px-3 py-2.5 text-right">Won Deals</th>
                <th className="px-3 py-2.5 text-right">Open Pipeline</th>
                <th className="py-2.5 pl-3 text-right">Won Revenue</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/70">
              {sourceRoi.map((row) => (
                <tr key={row.source} className="hover:bg-muted/40">
                  <td className="py-2.5 pr-4 font-medium text-foreground">
                    {row.source.replaceAll("_", " ")}
                  </td>
                  <td className="px-3 py-2.5 text-right tabular-nums text-foreground">
                    {row.leadsCount}
                  </td>
                  <td className="px-3 py-2.5 text-right tabular-nums text-foreground">
                    {row.convertedLeadsCount}
                  </td>
                  <td className="px-3 py-2.5 text-right tabular-nums text-foreground">
                    {row.conversionRatePercent}%
                  </td>
                  <td className="px-3 py-2.5 text-right tabular-nums text-foreground">
                    {row.wonDealsCount}
                  </td>
                  <td className="px-3 py-2.5 text-right tabular-nums text-muted-foreground">
                    {currency}{" "}
                    {Number(row.pipelineAmountBase).toLocaleString(undefined, {
                      minimumFractionDigits: 2,
                    })}
                  </td>
                  <td className="py-2.5 pl-3 text-right font-semibold tabular-nums text-emerald-700">
                    {currency}{" "}
                    {Number(row.wonRevenueBase).toLocaleString(undefined, {
                      minimumFractionDigits: 2,
                    })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </AnalyticsChartCard>
    </div>
  );
}
