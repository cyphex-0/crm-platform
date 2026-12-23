"use client";

import { AlertTriangle, Clock } from "lucide-react";
import dynamic from "next/dynamic";
import { useMemo, useState } from "react";
import {
  AnalyticsFilterBar,
  type AnalyticsFilterState,
} from "../../../components/analytics/analytics-filter-bar";
import { AnalyticsKpiCard } from "../../../components/analytics/analytics-kpi-card";
import { Card, CardContent, EmptyState } from "../../../components/ui";
import {
  type LeadSource,
  UserStatus,
  useOrganizationUsersQuery,
  usePipelineStagesQuery,
  useSalesAnalyticsDashboardQuery,
} from "../../../graphql/generated";
import { Permission, hasPermission } from "../../../lib/permissions";
import { useAuth } from "../../../providers/auth-provider";

const AnalyticsChartsGrid = dynamic(
  () => import("../../../components/analytics/analytics-charts").then((m) => m.AnalyticsChartsGrid),
  {
    ssr: false,
    loading: () => (
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="h-80 animate-pulse rounded-lg border border-border bg-card" />
        <div className="h-80 animate-pulse rounded-lg border border-border bg-card" />
      </div>
    ),
  },
);

function getDefaultDateRange(): { dateFrom: string; dateTo: string } {
  const now = new Date();
  const dateTo = now.toISOString().slice(0, 10);
  const dateFrom = new Date(now.getTime() - 90 * 86_400_000).toISOString().slice(0, 10);
  return { dateFrom, dateTo };
}

function formatMoney(amount: string | undefined, currency: string): string {
  const num = Number(amount ?? 0);
  return `${currency} ${num.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export default function AnalyticsPage() {
  const { user } = useAuth();
  const canReadAnalytics = Boolean(user && hasPermission(user.role, Permission.ANALYTICS_READ));
  const canExportReports = Boolean(user && hasPermission(user.role, Permission.REPORTS_EXPORT));

  const [filters, setFilters] = useState<AnalyticsFilterState>(() => ({
    ...getDefaultDateRange(),
    ownerId: "",
    stageId: "",
    source: "",
  }));

  const queryFilter = useMemo(
    () => ({
      dateFrom: filters.dateFrom || null,
      dateTo: filters.dateTo || null,
      ownerId: filters.ownerId || null,
      stageId: filters.stageId || null,
      source: (filters.source || null) as LeadSource | null,
    }),
    [filters],
  );

  const { data, loading, error } = useSalesAnalyticsDashboardQuery({
    variables: { filter: queryFilter },
    skip: !canReadAnalytics,
    fetchPolicy: "cache-and-network",
  });

  const { data: usersData } = useOrganizationUsersQuery({
    variables: { filter: { status: UserStatus.Active }, pagination: { page: 1, pageSize: 100 } },
    skip: !canReadAnalytics,
  });

  const { data: stagesData } = usePipelineStagesQuery({
    skip: !canReadAnalytics,
  });

  if (!canReadAnalytics) {
    return (
      <Card>
        <CardContent className="p-10">
          <EmptyState
            title="Analytics access restricted"
            description="Sales Analytics & Forecasting is available to Sales Managers and Workspace Admins."
          />
        </CardContent>
      </Card>
    );
  }

  const dashboard = data?.salesAnalyticsDashboard;
  const kpis = dashboard?.kpis;
  const currency = kpis?.defaultCurrency ?? "USD";

  const owners = (usersData?.organizationUsers.items ?? []).map((u) => ({
    id: u.id,
    label: u.fullName,
  }));
  const stages = (stagesData?.pipelineStages ?? [])
    .filter((s) => s.isActive)
    .sort((a, b) => a.order - b.order)
    .map((s) => ({ id: s.id, label: s.name }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Sales Analytics & Forecasting
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Probability-weighted pipeline, funnel conversion rates, cycle velocity, and lead source
            ROI
            {kpis ? ` · ${kpis.timezone} · ${kpis.defaultCurrency}` : ""}
          </p>
        </div>

        {dashboard ? (
          <div className="inline-flex items-center gap-2 rounded-lg border border-border bg-card px-3.5 py-2 text-sm shadow-sm">
            <Clock className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
            <span className="text-muted-foreground">Cycle velocity:</span>
            <span className="font-semibold tabular-nums text-foreground">
              {dashboard.cycleVelocity.meanDays}d mean
            </span>
            <span className="text-muted-foreground">·</span>
            <span className="font-semibold tabular-nums text-foreground">
              {dashboard.cycleVelocity.medianDays}d median
            </span>
            <span className="text-xs text-muted-foreground">
              (n={dashboard.cycleVelocity.sampleSize})
            </span>
          </div>
        ) : null}
      </div>

      <AnalyticsFilterBar
        value={filters}
        onChange={setFilters}
        owners={owners}
        stages={stages}
        canExport={canExportReports}
      />

      {kpis && kpis.excludedUnconvertedCount > 0 ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <p>
            <strong>{kpis.excludedUnconvertedCount}</strong> foreign-currency deal
            {kpis.excludedUnconvertedCount === 1 ? "" : "s"} without a base currency conversion rate{" "}
            {kpis.excludedUnconvertedCount === 1 ? "was" : "were"} excluded from monetary sums to
            prevent mixed-currency totals.
          </p>
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <AnalyticsKpiCard
          label="Open Pipeline"
          value={formatMoney(kpis?.openPipelineBase, currency)}
          subtitle={`${kpis?.openDealsCount ?? 0} active deals`}
          loading={loading && !kpis}
        />
        <AnalyticsKpiCard
          label="Weighted Forecast"
          value={formatMoney(kpis?.weightedForecastBase, currency)}
          subtitle="Stage probability-adjusted"
          accent="primary"
          loading={loading && !kpis}
        />
        <AnalyticsKpiCard
          label="Won Revenue"
          value={formatMoney(kpis?.wonRevenueBase, currency)}
          subtitle={`${kpis?.wonDealsCount ?? 0} won · Avg ${formatMoney(kpis?.avgDealSizeBase, currency)}`}
          accent="success"
          loading={loading && !kpis}
        />
        <AnalyticsKpiCard
          label="Win Rate"
          value={`${kpis?.winRatePercent ?? "0.00"}%`}
          subtitle={`${kpis?.wonDealsCount ?? 0} won / ${kpis?.lostDealsCount ?? 0} lost`}
          loading={loading && !kpis}
        />
      </div>

      <AnalyticsChartsGrid
        data={dashboard}
        loading={loading && !dashboard}
        errorMessage={error?.message ?? null}
      />
    </div>
  );
}
