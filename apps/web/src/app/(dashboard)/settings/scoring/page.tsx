"use client";

import { Pencil, Plus, RefreshCw, Trash2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ScoringRuleModal,
  type ScoringRuleItem,
} from "../../../../components/scoring/scoring-rule-modal";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  ConfirmDialog,
  ErrorFallback,
  Input,
  SkeletonTable,
} from "../../../../components/ui";
import {
  LeadScoringRuleType,
  useDeleteLeadScoringRuleMutation,
  useLeadScoringRulesQuery,
  useOrganizationSettingsQuery,
  useRecalculateOrganizationLeadScoresMutation,
  useUpdateOrganizationSettingsMutation,
  useUpsertLeadScoringRuleMutation,
} from "../../../../graphql/generated";
import { Permission, hasPermission } from "../../../../lib/permissions";
import { useAuth } from "../../../../providers/auth-provider";
import { useToast } from "../../../../providers/toast-provider";

function describeCondition(ruleType: LeadScoringRuleType, cond: Record<string, unknown>): string {
  switch (ruleType) {
    case LeadScoringRuleType.FieldPresent:
      return `Field "${String(cond.field ?? "")}" is present`;
    case LeadScoringRuleType.SourceEquals:
      return `Source equals ${String(cond.source ?? "").replaceAll("_", " ")}`;
    case LeadScoringRuleType.ActivityCountGte:
      return `At least ${String(cond.minActivities ?? 1)} activities logged`;
    case LeadScoringRuleType.EmailEngaged:
      return `At least ${String(cond.minEngagements ?? 1)} email engagement(s)`;
    case LeadScoringRuleType.InactivityPenalty:
      return `No activity for ${String(cond.inactiveDays ?? 14)}+ days`;
  }
}

export default function LeadScoringSettingsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();

  const canRead = Boolean(user && hasPermission(user.role, Permission.SCORING_READ));
  const canManage = Boolean(user && hasPermission(user.role, Permission.SCORING_MANAGE));
  const canManageOrg = Boolean(user && hasPermission(user.role, Permission.ORG_SETTINGS_MANAGE));

  const { data, loading, error, refetch } = useLeadScoringRulesQuery({
    skip: !canRead,
  });
  const { data: settingsData, refetch: refetchSettings } = useOrganizationSettingsQuery({
    skip: !canRead,
  });

  const [upsertRule, { loading: savingRule }] = useUpsertLeadScoringRuleMutation();
  const [deleteRule, { loading: deletingRule }] = useDeleteLeadScoringRuleMutation();
  const [recalculateAll, { loading: recalculating }] =
    useRecalculateOrganizationLeadScoresMutation();
  const [updateSettings, { loading: savingThresholds }] = useUpdateOrganizationSettingsMutation();

  const [modalOpen, setModalOpen] = useState(false);
  const [editingRule, setEditingRule] = useState<ScoringRuleItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ScoringRuleItem | null>(null);
  const [hotThreshold, setHotThreshold] = useState("75");
  const [warmThreshold, setWarmThreshold] = useState("40");

  useEffect(() => {
    const settings = settingsData?.organizationSettings;
    if (settings) {
      setHotThreshold(String(settings.leadScoreHotThreshold));
      setWarmThreshold(String(settings.leadScoreWarmThreshold));
    }
  }, [settingsData]);

  if (!canRead) {
    return (
      <ErrorFallback
        title="Scoring settings unavailable"
        message="Your role does not have permission to view lead scoring rules."
      />
    );
  }

  if (loading && !data) {
    return <SkeletonTable rows={5} columns={4} />;
  }

  if (error) {
    return (
      <ErrorFallback
        title="Unable to load scoring rules"
        message={error.message}
        onRetry={() => void refetch()}
      />
    );
  }

  const rules = (data?.leadScoringRules ?? []) as ScoringRuleItem[];
  const orgSettings = settingsData?.organizationSettings;

  const handleSaveRule = async (payload: {
    id?: string;
    name: string;
    ruleType: LeadScoringRuleType;
    conditionJson: Record<string, unknown>;
    points: number;
    isActive: boolean;
  }) => {
    try {
      await upsertRule({ variables: { input: payload } });
      setModalOpen(false);
      setEditingRule(null);
      await refetch();
      showToast({
        title: payload.id ? "Scoring rule updated" : "Scoring rule created",
        variant: "success",
      });
    } catch (err) {
      showToast({
        title: "Could not save rule",
        description: err instanceof Error ? err.message : undefined,
        variant: "error",
      });
    }
  };

  const handleDeleteRule = async () => {
    if (!deleteTarget) return;
    try {
      await deleteRule({ variables: { id: deleteTarget.id } });
      setDeleteTarget(null);
      await refetch();
      showToast({ title: "Scoring rule deleted", variant: "success" });
    } catch (err) {
      showToast({
        title: "Could not delete rule",
        description: err instanceof Error ? err.message : undefined,
        variant: "error",
      });
    }
  };

  const handleRecalculate = async () => {
    try {
      const res = await recalculateAll();
      const summary = res.data?.recalculateOrganizationLeadScores;
      if (summary) {
        showToast({
          title: "Lead scores recalculated",
          description: `Processed ${summary.processedCount} lead(s): ${summary.hotCount} Hot, ${summary.warmCount} Warm, ${summary.coldCount} Cold.`,
          variant: "success",
        });
      }
    } catch (err) {
      showToast({
        title: "Recalculation failed",
        description: err instanceof Error ? err.message : undefined,
        variant: "error",
      });
    }
  };

  const handleSaveThresholds = async (e: React.FormEvent) => {
    e.preventDefault();
    const hot = Number.parseInt(hotThreshold, 10);
    const warm = Number.parseInt(warmThreshold, 10);
    if (!Number.isFinite(hot) || !Number.isFinite(warm) || warm >= hot) {
      showToast({
        title: "Invalid thresholds",
        description: "Warm threshold must be strictly lower than Hot threshold.",
        variant: "error",
      });
      return;
    }
    try {
      await updateSettings({
        variables: {
          input: {
            leadScoreHotThreshold: hot,
            leadScoreWarmThreshold: warm,
          },
        },
      });
      await refetchSettings();
      showToast({ title: "Score thresholds updated", variant: "success" });
    } catch (err) {
      showToast({
        title: "Could not update thresholds",
        description: err instanceof Error ? err.message : undefined,
        variant: "error",
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Lead Scoring &amp; Risk Rules
          </h1>
          <p className="text-sm text-muted-foreground">
            Transparent, deterministic point weights evaluated across active workspace leads.
          </p>
        </div>
        {canManage ? (
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              disabled={recalculating}
              onClick={() => void handleRecalculate()}
            >
              <RefreshCw
                className={`h-4 w-4 ${recalculating ? "animate-spin" : ""}`}
                aria-hidden="true"
              />
              <span>{recalculating ? "Recalculating..." : "Recalculate All Leads"}</span>
            </Button>
            <Button
              size="sm"
              onClick={() => {
                setEditingRule(null);
                setModalOpen(true);
              }}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Add Rule</span>
            </Button>
          </div>
        ) : null}
      </div>

      {/* Tier Thresholds & Stale Deal Summary */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Score Tier Thresholds</CardTitle>
            <CardDescription>
              Scores are clamped to 0–100 and assigned Hot, Warm, or Cold using these cutoffs.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={(e) => void handleSaveThresholds(e)} className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label htmlFor="hot-threshold" className="text-sm font-medium">
                    Hot Threshold (≥)
                  </label>
                  <Input
                    id="hot-threshold"
                    type="number"
                    min={1}
                    max={100}
                    value={hotThreshold}
                    disabled={!canManageOrg}
                    onChange={(e) => setHotThreshold(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="warm-threshold" className="text-sm font-medium">
                    Warm Threshold (≥)
                  </label>
                  <Input
                    id="warm-threshold"
                    type="number"
                    min={0}
                    max={99}
                    value={warmThreshold}
                    disabled={!canManageOrg}
                    onChange={(e) => setWarmThreshold(e.target.value)}
                  />
                </div>
              </div>
              {canManageOrg ? (
                <div className="flex justify-end">
                  <Button type="submit" size="sm" disabled={savingThresholds}>
                    {savingThresholds ? "Saving..." : "Save Thresholds"}
                  </Button>
                </div>
              ) : null}
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Stale Deal Risk Thresholds</CardTitle>
            <CardDescription>
              Daily background job flags open deals exceeding inactivity or stage duration limits.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex items-center justify-between border-b border-border pb-2">
              <span className="text-muted-foreground">Inactivity limit</span>
              <span className="font-semibold tabular-nums">
                {orgSettings?.staleDealInactivityDays ?? 7} days
              </span>
            </div>
            <div className="flex items-center justify-between border-b border-border pb-2">
              <span className="text-muted-foreground">Default stage duration limit</span>
              <span className="font-semibold tabular-nums">
                {orgSettings?.staleDealStageDays ?? 14} days
              </span>
            </div>
            <p className="text-xs text-muted-foreground">
              Adjust workspace thresholds in{" "}
              <Link href="/settings" className="font-medium text-primary hover:underline">
                Settings
              </Link>{" "}
              or configure per-stage overrides in{" "}
              <Link href="/settings/pipeline" className="font-medium text-primary hover:underline">
                Pipeline &amp; Reasons
              </Link>
              .
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Rules Table */}
      <Card>
        <CardHeader>
          <CardTitle>Scoring Rules ({rules.length})</CardTitle>
          <CardDescription>
            Active rules are evaluated automatically on lead create/update, activity logging, and
            Web-to-Lead capture.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {rules.length === 0 ? (
            <div className="p-6 text-sm text-muted-foreground">
              No scoring rules configured yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-y border-border bg-muted/40 text-xs font-medium text-muted-foreground">
                  <tr>
                    <th className="px-4 py-2.5">Rule</th>
                    <th className="px-4 py-2.5">Condition</th>
                    <th className="px-4 py-2.5">Points</th>
                    <th className="px-4 py-2.5">Status</th>
                    {canManage ? <th className="px-4 py-2.5 text-right">Actions</th> : null}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {rules.map((rule) => (
                    <tr key={rule.id} className="hover:bg-muted/20">
                      <td className="px-4 py-3 font-medium text-foreground">{rule.name}</td>
                      <td className="px-4 py-3 text-muted-foreground">
                        {describeCondition(rule.ruleType, rule.conditionJson ?? {})}
                      </td>
                      <td className="px-4 py-3 tabular-nums">
                        <span
                          className={`font-semibold ${
                            rule.points >= 0 ? "text-success" : "text-destructive"
                          }`}
                        >
                          {rule.points >= 0 ? `+${rule.points}` : rule.points}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant={rule.isActive ? "success" : "neutral"}>
                          {rule.isActive ? "Active" : "Paused"}
                        </Badge>
                      </td>
                      {canManage ? (
                        <td className="px-4 py-3 text-right">
                          <div className="flex justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              aria-label={`Edit ${rule.name}`}
                              onClick={() => {
                                setEditingRule(rule);
                                setModalOpen(true);
                              }}
                            >
                              <Pencil className="h-4 w-4" aria-hidden="true" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              aria-label={`Delete ${rule.name}`}
                              onClick={() => setDeleteTarget(rule)}
                            >
                              <Trash2 className="h-4 w-4 text-destructive" aria-hidden="true" />
                            </Button>
                          </div>
                        </td>
                      ) : null}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <ScoringRuleModal
        open={modalOpen}
        onOpenChange={setModalOpen}
        editingRule={editingRule}
        saving={savingRule}
        onSubmit={handleSaveRule}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Delete scoring rule"
        description={`Delete "${deleteTarget?.name ?? ""}"? Run Recalculate All Leads afterward to refresh existing lead scores.`}
        confirmLabel={deletingRule ? "Deleting..." : "Delete Rule"}
        destructive
        onConfirm={() => void handleDeleteRule()}
      />
    </div>
  );
}
