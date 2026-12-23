"use client";

import { Plus, Trash2, Trophy } from "lucide-react";
import { useEffect, useState } from "react";
import {
  QuotaPeriodType,
  QuotaScope,
  useDeleteSalesQuotaMutation,
  useOrganizationSettingsQuery,
  useOrganizationUsersQuery,
  useQuotaLeaderboardQuery,
  useUpsertSalesQuotaMutation,
} from "../../../graphql/generated";
import { Permission, hasPermission } from "../../../lib/permissions";
import { useAuth } from "../../../providers/auth-provider";
import { useSocket } from "../../../providers/socket-provider";
import { useToast } from "../../../providers/toast-provider";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  Input,
  ModalDialog,
  SelectField,
  SkeletonTable,
} from "../../../components/ui";

export default function QuotasPage() {
  const { user } = useAuth();
  const { socket, lastReconnectedAt } = useSocket();
  const { showToast } = useToast();

  const [periodFilter, setPeriodFilter] = useState<QuotaPeriodType | "ALL">("ALL");
  const [modalOpen, setModalOpen] = useState(false);
  const [scope, setScope] = useState<QuotaScope>(QuotaScope.Individual);
  const [periodType, setPeriodType] = useState<QuotaPeriodType>(QuotaPeriodType.Monthly);
  const [userId, setUserId] = useState("");
  const [periodStart, setPeriodStart] = useState(() => {
    const now = new Date();
    return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}-01`;
  });
  const [periodEnd, setPeriodEnd] = useState(() => {
    const now = new Date();
    const lastDay = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0));
    return lastDay.toISOString().slice(0, 10);
  });
  const [targetAmount, setTargetAmount] = useState("");

  const canManage = Boolean(user && hasPermission(user.role, Permission.QUOTAS_MANAGE));
  const canReadUsers = Boolean(user && hasPermission(user.role, Permission.USERS_READ));

  const { data: settingsData } = useOrganizationSettingsQuery();
  const defaultCurrency = settingsData?.organizationSettings.defaultCurrency ?? "USD";

  const { data, loading, refetch } = useQuotaLeaderboardQuery({
    variables: {
      periodType: periodFilter === "ALL" ? undefined : periodFilter,
    },
    fetchPolicy: "cache-and-network",
  });

  const { data: usersData } = useOrganizationUsersQuery({
    variables: { pagination: { page: 1, pageSize: 100 } },
    skip: !canReadUsers,
  });

  const [upsertQuota, { loading: saving }] = useUpsertSalesQuotaMutation();
  const [deleteQuota] = useDeleteSalesQuotaMutation();

  useEffect(() => {
    if (lastReconnectedAt) {
      void refetch();
    }
  }, [lastReconnectedAt, refetch]);

  useEffect(() => {
    if (!socket) return;
    const handleQuotaUpdate = () => {
      void refetch();
    };
    socket.on("quota:updated", handleQuotaUpdate);
    return () => {
      socket.off("quota:updated", handleQuotaUpdate);
    };
  }, [socket, refetch]);

  const activeUsers = (usersData?.organizationUsers.items ?? []).filter(
    (u) => u.status === "ACTIVE",
  );
  const leaderboard = data?.quotaLeaderboard ?? [];

  const handleSaveQuota = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetAmount.trim()) return;
    try {
      await upsertQuota({
        variables: {
          input: {
            scope,
            userId: scope === QuotaScope.Individual ? userId || activeUsers[0]?.id : null,
            periodType,
            periodStart,
            periodEnd,
            targetAmount: targetAmount.trim(),
            currency: defaultCurrency,
          },
        },
      });
      setModalOpen(false);
      setTargetAmount("");
      showToast({ title: "Sales quota saved", variant: "success" });
      await refetch();
    } catch (error) {
      showToast({
        title: "Failed to save quota",
        description: error instanceof Error ? error.message : undefined,
        variant: "error",
      });
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteQuota({ variables: { id } });
      showToast({ title: "Quota deleted", variant: "success" });
      await refetch();
    } catch (error) {
      showToast({
        title: "Failed to delete quota",
        description: error instanceof Error ? error.message : undefined,
        variant: "error",
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Sales Quotas & Leaderboard
          </h1>
          <p className="text-sm text-muted-foreground">
            Live revenue targets and attainment recalculated automatically when deals close.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <SelectField
            aria-label="Filter by period type"
            value={periodFilter}
            onChange={(e) => setPeriodFilter(e.target.value as QuotaPeriodType | "ALL")}
            className="w-40"
          >
            <option value="ALL">All Periods</option>
            <option value={QuotaPeriodType.Monthly}>Monthly</option>
            <option value={QuotaPeriodType.Quarterly}>Quarterly</option>
          </SelectField>

          {canManage ? (
            <Button
              size="sm"
              onClick={() => {
                setUserId(activeUsers[0]?.id ?? "");
                setModalOpen(true);
              }}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Set Quota</span>
            </Button>
          ) : null}
        </div>
      </div>

      {loading && leaderboard.length === 0 ? (
        <SkeletonTable rows={4} columns={4} />
      ) : leaderboard.length === 0 ? (
        <EmptyState
          title="No sales quotas configured"
          description="Set monthly or quarterly revenue targets for reps and the team."
          action={
            canManage ? (
              <Button size="sm" onClick={() => setModalOpen(true)}>
                Set First Quota
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {leaderboard.map((entry, idx) => {
            const pct = Math.min(100, Math.max(0, Number(entry.attainmentPercent)));
            const pace = Number(entry.expectedPacePercent);
            const onTrack = Number(entry.attainmentPercent) >= pace;
            return (
              <Card key={entry.quota.id}>
                <CardHeader className="flex flex-row items-start justify-between gap-2 space-y-0 pb-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      {idx === 0 ? (
                        <Trophy className="h-4 w-4 text-warning" aria-hidden="true" />
                      ) : null}
                      <CardTitle className="text-base">
                        {entry.quota.scope === QuotaScope.Team
                          ? "Team Target"
                          : (entry.quota.user?.fullName ?? "Sales Rep")}
                      </CardTitle>
                      <Badge variant="neutral">{entry.quota.periodType}</Badge>
                      <Badge variant={onTrack ? "success" : "warning"}>
                        {onTrack ? "On Pace" : "Behind Pace"}
                      </Badge>
                    </div>
                    <CardDescription className="tabular-nums">
                      {entry.quota.periodStart} to {entry.quota.periodEnd} · {entry.wonDealsCount}{" "}
                      won deals
                    </CardDescription>
                  </div>

                  {canManage ? (
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-label="Delete quota"
                      onClick={() => void handleDelete(entry.quota.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5 text-destructive" aria-hidden="true" />
                    </Button>
                  ) : null}
                </CardHeader>

                <CardContent className="space-y-3">
                  <div className="flex items-baseline justify-between text-sm tabular-nums">
                    <span className="font-bold text-foreground">
                      {defaultCurrency} {Number(entry.achievedAmountBase).toLocaleString()}
                    </span>
                    <span className="text-muted-foreground">
                      of {defaultCurrency} {Number(entry.targetAmountBase).toLocaleString()} (
                      {entry.attainmentPercent}%)
                    </span>
                  </div>

                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className={`h-full transition-[width] ${onTrack ? "bg-success" : "bg-primary"}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>

                  <div className="flex items-center justify-between text-xs tabular-nums text-muted-foreground">
                    <span>
                      Remaining gap: {defaultCurrency}{" "}
                      {Number(entry.remainingGapBase).toLocaleString()}
                    </span>
                    <span>Expected pace: {entry.expectedPacePercent}%</span>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <ModalDialog
        open={modalOpen}
        onOpenChange={setModalOpen}
        title="Set Sales Quota"
        description="Assign a monthly or quarterly revenue target."
      >
        <form onSubmit={(e) => void handleSaveQuota(e)} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-foreground">Scope</span>
              <SelectField value={scope} onChange={(e) => setScope(e.target.value as QuotaScope)}>
                <option value={QuotaScope.Individual}>Individual Rep</option>
                <option value={QuotaScope.Team}>Team-Wide</option>
              </SelectField>
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-foreground">Period Type</span>
              <SelectField
                value={periodType}
                onChange={(e) => setPeriodType(e.target.value as QuotaPeriodType)}
              >
                <option value={QuotaPeriodType.Monthly}>Monthly</option>
                <option value={QuotaPeriodType.Quarterly}>Quarterly</option>
              </SelectField>
            </label>
          </div>

          {scope === QuotaScope.Individual ? (
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-foreground">Team Member</span>
              <SelectField
                value={userId || activeUsers[0]?.id || ""}
                onChange={(e) => setUserId(e.target.value)}
                required
              >
                {activeUsers.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.fullName} ({u.role})
                  </option>
                ))}
              </SelectField>
            </label>
          ) : null}

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-foreground">Period Start</span>
              <Input
                type="date"
                value={periodStart}
                onChange={(e) => setPeriodStart(e.target.value)}
                required
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-foreground">Period End</span>
              <Input
                type="date"
                value={periodEnd}
                onChange={(e) => setPeriodEnd(e.target.value)}
                required
              />
            </label>
          </div>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-foreground">
              Target Amount ({defaultCurrency})
            </span>
            <Input
              type="number"
              step="0.01"
              min="1"
              placeholder="50000.00"
              value={targetAmount}
              onChange={(e) => setTargetAmount(e.target.value)}
              required
            />
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Saving…" : "Save Quota"}
            </Button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}
