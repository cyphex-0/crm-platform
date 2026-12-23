"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { OrgLogoImage } from "../../../components/layout/org-logo-image";
import { UpcomingRenewalsWidget } from "../../../components/renewals/upcoming-renewals-widget";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  ErrorFallback,
  Input,
  SkeletonTable,
} from "../../../components/ui";
import {
  useMyQuotaProgressQuery,
  useOrganizationSettingsQuery,
  usePipelineStagesQuery,
  useUpdateMyPreferencesMutation,
  useWorkspaceSummaryQuery,
} from "../../../graphql/generated";
import { Permission, hasPermission } from "../../../lib/permissions";
import { useSocket } from "../../../providers/socket-provider";
import { useToast } from "../../../providers/toast-provider";

export default function DashboardPage() {
  const { showToast } = useToast();
  const { socket, lastReconnectedAt } = useSocket();
  const { data, loading, error, refetch } = useWorkspaceSummaryQuery();
  const { data: stagesData } = usePipelineStagesQuery({ variables: { includeInactive: false } });
  const { data: settingsData } = useOrganizationSettingsQuery();
  const { data: myQuotasData, refetch: refetchMyQuotas } = useMyQuotaProgressQuery({
    fetchPolicy: "cache-and-network",
  });
  const [updatePreferences, { loading: savingPrefs }] = useUpdateMyPreferencesMutation();

  const [fullName, setFullName] = useState("");
  const [availableForRouting, setAvailableForRouting] = useState(true);

  useEffect(() => {
    if (lastReconnectedAt) {
      void refetchMyQuotas();
    }
  }, [lastReconnectedAt, refetchMyQuotas]);

  useEffect(() => {
    if (!socket) return;
    const onQuotaUpdated = () => {
      void refetchMyQuotas();
    };
    socket.on("quota:updated", onQuotaUpdated);
    return () => {
      socket.off("quota:updated", onQuotaUpdated);
    };
  }, [socket, refetchMyQuotas]);

  useEffect(() => {
    if (data?.me) {
      setFullName(data.me.fullName);
      setAvailableForRouting(data.me.isAvailableForRouting);
    }
  }, [data?.me]);

  if (loading && !data) {
    return (
      <div className="space-y-6">
        <SkeletonTable rows={3} columns={3} />
      </div>
    );
  }

  if (error || !data) {
    return (
      <ErrorFallback
        title="Unable to load workspace overview"
        message={error?.message ?? "An unexpected error occurred."}
        onRetry={() => void refetch()}
      />
    );
  }

  const { me, organizationProfile } = data;
  const activeStages = stagesData?.pipelineStages ?? [];
  const myQuotas = myQuotasData?.myQuotaProgress ?? [];
  const defaultCurrency = settingsData?.organizationSettings.defaultCurrency ?? "USD";

  const handleSavePreferences = async (event: React.FormEvent) => {
    event.preventDefault();
    try {
      await updatePreferences({
        variables: {
          input: {
            fullName: fullName.trim(),
            isAvailableForRouting: availableForRouting,
          },
        },
        refetchQueries: ["WorkspaceSummary", "Me"],
      });
      showToast({ title: "Preferences saved", variant: "success" });
    } catch (err) {
      showToast({
        title: "Failed to save preferences",
        description: err instanceof Error ? err.message : undefined,
        variant: "error",
      });
    }
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <OrgLogoImage
            organizationName={organizationProfile.name}
            hasLogo={organizationProfile.hasLogo}
            cacheKey={organizationProfile.logoStorageKey ?? organizationProfile.updatedAt}
            size="lg"
          />
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">
              {organizationProfile.name}
            </h1>
            <p className="text-sm text-muted-foreground">
              Slug: <span translate="no">{organizationProfile.slug}</span> · Status:{" "}
              {organizationProfile.status}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/settings"
            className="inline-flex h-9 items-center rounded-md border border-border bg-card px-3 text-sm font-medium text-foreground hover:bg-muted"
          >
            Workspace Settings
          </Link>
          {hasPermission(me.role, Permission.AUDIT_LOG_READ) ? (
            <Link
              href="/audit-log"
              className="inline-flex h-9 items-center rounded-md border border-border bg-card px-3 text-sm font-medium text-foreground hover:bg-muted"
            >
              Audit Log
            </Link>
          ) : null}
        </div>
      </header>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Your Profile & Routing Availability</CardTitle>
            <CardDescription>
              Signed in as {me.email} with role <Badge variant="primary">{me.role}</Badge>
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={(e) => void handleSavePreferences(e)} className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="pref-full-name" className="block text-sm font-medium">
                  Full name
                </label>
                <Input
                  id="pref-full-name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                />
              </div>

              <label className="flex cursor-pointer items-center gap-2.5 text-sm text-foreground">
                <input
                  type="checkbox"
                  checked={availableForRouting}
                  onChange={(e) => setAvailableForRouting(e.target.checked)}
                  className="h-4 w-4 rounded border-border text-primary focus:ring-2 focus:ring-primary"
                />
                <span>Available for automated lead routing</span>
              </label>

              <Button type="submit" disabled={savingPrefs || fullName.trim().length === 0}>
                {savingPrefs ? "Saving…" : "Save preferences"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Active Pipeline Stages ({activeStages.length})</CardTitle>
            <CardDescription>
              Configured stage definitions and win probabilities for this workspace.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="divide-y divide-border">
              {activeStages.map((stage) => (
                <li
                  key={stage.id}
                  className="flex items-center justify-between gap-3 py-2.5 text-sm"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      aria-hidden="true"
                      className="h-3 w-3 shrink-0 rounded-full border border-border"
                      style={{ backgroundColor: stage.color }}
                    />
                    <span className="truncate font-medium text-foreground">{stage.name}</span>
                    {stage.isInitialQualified ? <Badge variant="primary">Initial</Badge> : null}
                    {stage.isClosed ? (
                      <Badge variant={stage.isWon ? "success" : "destructive"}>
                        {stage.isWon ? "Won" : "Lost"}
                      </Badge>
                    ) : null}
                  </div>
                  <span className="tabular-nums text-muted-foreground">
                    {stage.winProbability}%
                  </span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>

      {hasPermission(me.role, Permission.QUOTAS_READ) ? (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-4 space-y-0">
            <div>
              <CardTitle>My Sales Quota Progress</CardTitle>
              <CardDescription>
                Live revenue attainment updated automatically when deals close.
              </CardDescription>
            </div>
            <Link
              href="/quotas"
              className="inline-flex h-8 items-center rounded-md border border-border bg-card px-3 text-xs font-medium text-foreground hover:bg-muted"
            >
              View Leaderboard
            </Link>
          </CardHeader>
          <CardContent>
            {myQuotas.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No individual sales quotas assigned to you yet.
              </p>
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {myQuotas.map((entry) => {
                  const pct = Math.min(100, Math.max(0, Number(entry.attainmentPercent)));
                  const onTrack =
                    Number(entry.attainmentPercent) >= Number(entry.expectedPacePercent);
                  return (
                    <div
                      key={entry.quota.id}
                      className="space-y-2 rounded-lg border border-border p-4"
                    >
                      <div className="flex items-center justify-between gap-2 text-sm">
                        <span className="font-medium text-foreground">
                          {entry.quota.periodType} ({entry.quota.periodStart} –{" "}
                          {entry.quota.periodEnd})
                        </span>
                        <Badge variant={onTrack ? "success" : "warning"}>
                          {entry.attainmentPercent}%
                        </Badge>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                        <div
                          className={`h-full transition-[width] ${
                            onTrack ? "bg-success" : "bg-primary"
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <div className="flex justify-between text-xs tabular-nums text-muted-foreground">
                        <span>
                          {defaultCurrency} {Number(entry.achievedAmountBase).toLocaleString()} /{" "}
                          {Number(entry.targetAmountBase).toLocaleString()}
                        </span>
                        <span>Pace: {entry.expectedPacePercent}%</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      ) : null}

      {hasPermission(me.role, Permission.COMPANIES_READ) ? (
        <UpcomingRenewalsWidget defaultCurrency={defaultCurrency} />
      ) : null}
    </div>
  );
}
