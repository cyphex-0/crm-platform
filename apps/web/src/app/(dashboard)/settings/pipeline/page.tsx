"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import * as Tabs from "@radix-ui/react-tabs";
import { hexColorSchema, percentageStringSchema } from "@bizpilot/shared";
import { ArrowDown, ArrowUp, Plus } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  ErrorFallback,
  Input,
  ModalDialog,
  SelectField,
  SkeletonTable,
} from "../../../../components/ui";
import {
  WinLossType,
  useCreatePipelineStageMutation,
  useDeactivatePipelineStageMutation,
  usePipelineStagesQuery,
  useReorderPipelineStagesMutation,
  useUpdatePipelineStageMutation,
  useUpsertWinLossReasonMutation,
  useWinLossReasonsQuery,
} from "../../../../graphql/generated";
import { Permission, hasPermission } from "../../../../lib/permissions";
import { useAuth } from "../../../../providers/auth-provider";
import { useToast } from "../../../../providers/toast-provider";

const stageFormSchema = z
  .object({
    name: z.string().trim().min(1, "Stage name is required").max(100),
    slug: z.string().trim().optional(),
    winProbability: percentageStringSchema,
    color: hexColorSchema,
    isInitialQualified: z.boolean(),
    isClosed: z.boolean(),
    isWon: z.boolean(),
    staleDaysOverride: z.string().trim().optional(),
  })
  .refine((data) => !(data.isWon && !data.isClosed), {
    path: ["isWon"],
    message: "A won stage must also be marked as closed",
  })
  .refine((data) => !(data.isInitialQualified && data.isClosed), {
    path: ["isInitialQualified"],
    message: "An initial qualified stage cannot be closed",
  });

type StageFormValues = z.infer<typeof stageFormSchema>;

export default function PipelineSettingsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const canManage = user ? hasPermission(user.role, Permission.ORG_SETTINGS_MANAGE) : false;

  const { data, loading, error, refetch } = usePipelineStagesQuery({
    variables: { includeInactive: true },
  });
  const { data: reasonsData, refetch: refetchReasons } = useWinLossReasonsQuery({
    variables: { includeInactive: true },
  });

  const [createStage, { loading: creating }] = useCreatePipelineStageMutation();
  const [updateStage, { loading: updating }] = useUpdatePipelineStageMutation();
  const [reorderStages] = useReorderPipelineStagesMutation();
  const [deactivateStage, { loading: deactivatingStage }] = useDeactivatePipelineStageMutation();
  const [upsertReason, { loading: savingReason }] = useUpsertWinLossReasonMutation();

  const [stageModalOpen, setStageModalOpen] = useState(false);
  const [editingStageId, setEditingStageId] = useState<string | null>(null);
  const [deactivateStageTarget, setDeactivateStageTarget] = useState<{
    id: string;
    name: string;
  } | null>(null);
  const [migrateToStageId, setMigrateToStageId] = useState("");
  const [reasonTab, setReasonTab] = useState<WinLossType>(WinLossType.Won);
  const [newReasonLabel, setNewReasonLabel] = useState("");

  const stageForm = useForm<StageFormValues>({
    resolver: zodResolver(stageFormSchema),
    defaultValues: {
      name: "",
      slug: "",
      winProbability: "50.00",
      color: "#3B82F6",
      isInitialQualified: false,
      isClosed: false,
      isWon: false,
      staleDaysOverride: "",
    },
  });

  if (loading && !data) {
    return <SkeletonTable rows={7} columns={5} />;
  }

  if (error || !data) {
    return (
      <ErrorFallback
        title="Unable to load pipeline stages"
        message={error?.message ?? "Please retry."}
        onRetry={() => void refetch()}
      />
    );
  }

  const allStages = data.pipelineStages;
  const activeStages = allStages.filter((s) => s.isActive);
  const inactiveStages = allStages.filter((s) => !s.isActive);
  const reasons = (reasonsData?.winLossReasons ?? []).filter((r) => r.type === reasonTab);

  const openCreateModal = () => {
    setEditingStageId(null);
    stageForm.reset({
      name: "",
      slug: "",
      winProbability: "50.00",
      color: "#3B82F6",
      isInitialQualified: false,
      isClosed: false,
      isWon: false,
      staleDaysOverride: "",
    });
    setStageModalOpen(true);
  };

  const openEditModal = (stage: (typeof allStages)[number]) => {
    setEditingStageId(stage.id);
    stageForm.reset({
      name: stage.name,
      slug: stage.slug,
      winProbability: stage.winProbability,
      color: stage.color,
      isInitialQualified: stage.isInitialQualified,
      isClosed: stage.isClosed,
      isWon: stage.isWon,
      staleDaysOverride: stage.staleDaysOverride ? String(stage.staleDaysOverride) : "",
    });
    setStageModalOpen(true);
  };

  const handleStageSubmit = async (values: StageFormValues) => {
    const staleOverride =
      values.staleDaysOverride && values.staleDaysOverride.length > 0
        ? Number.parseInt(values.staleDaysOverride, 10)
        : null;

    try {
      if (editingStageId) {
        await updateStage({
          variables: {
            id: editingStageId,
            input: {
              name: values.name,
              slug: values.slug || undefined,
              winProbability: values.winProbability,
              color: values.color,
              isInitialQualified: values.isInitialQualified,
              isClosed: values.isClosed,
              isWon: values.isWon,
              staleDaysOverride: staleOverride,
            },
          },
          refetchQueries: ["PipelineStages"],
        });
        showToast({ title: "Pipeline stage updated", variant: "success" });
      } else {
        await createStage({
          variables: {
            input: {
              name: values.name,
              slug: values.slug || undefined,
              winProbability: values.winProbability,
              color: values.color,
              isInitialQualified: values.isInitialQualified,
              isClosed: values.isClosed,
              isWon: values.isWon,
              staleDaysOverride: staleOverride,
            },
          },
          refetchQueries: ["PipelineStages"],
        });
        showToast({ title: "Pipeline stage created", variant: "success" });
      }
      setStageModalOpen(false);
    } catch (err) {
      showToast({
        title: "Stage update failed",
        description: err instanceof Error ? err.message : undefined,
        variant: "error",
      });
    }
  };

  const handleMoveStage = async (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= activeStages.length) {
      return;
    }
    const reordered = [...activeStages];
    const [moved] = reordered.splice(index, 1);
    if (!moved) {
      return;
    }
    reordered.splice(targetIdx, 0, moved);

    try {
      await reorderStages({
        variables: { stageIds: reordered.map((s) => s.id) },
        refetchQueries: ["PipelineStages"],
      });
      showToast({ title: "Stage order updated", variant: "success" });
    } catch (err) {
      showToast({
        title: "Reorder failed",
        description: err instanceof Error ? err.message : undefined,
        variant: "error",
      });
    }
  };

  const handleDeactivateStageSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!deactivateStageTarget) {
      return;
    }
    try {
      await deactivateStage({
        variables: {
          stageId: deactivateStageTarget.id,
          migrateDealsToStageId: migrateToStageId || undefined,
        },
        refetchQueries: ["PipelineStages"],
      });
      setDeactivateStageTarget(null);
      setMigrateToStageId("");
      showToast({ title: "Pipeline stage deactivated", variant: "success" });
    } catch (err) {
      showToast({
        title: "Cannot deactivate stage",
        description: err instanceof Error ? err.message : undefined,
        variant: "error",
      });
    }
  };

  const handleAddReason = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!newReasonLabel.trim()) {
      return;
    }
    try {
      await upsertReason({
        variables: {
          input: {
            type: reasonTab,
            label: newReasonLabel.trim(),
            isActive: true,
          },
        },
      });
      setNewReasonLabel("");
      await refetchReasons();
      showToast({ title: "Win/Loss reason added", variant: "success" });
    } catch (err) {
      showToast({
        title: "Unable to save reason",
        description: err instanceof Error ? err.message : undefined,
        variant: "error",
      });
    }
  };

  const handleToggleReason = async (reason: (typeof reasons)[number]) => {
    try {
      await upsertReason({
        variables: {
          input: {
            id: reason.id,
            type: reason.type,
            label: reason.label,
            isActive: !reason.isActive,
          },
        },
      });
      await refetchReasons();
    } catch (err) {
      showToast({
        title: "Unable to update reason",
        description: err instanceof Error ? err.message : undefined,
        variant: "error",
      });
    }
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Pipeline Stages & Win/Loss Reasons
          </h1>
          <p className="text-sm text-muted-foreground">
            Configure behavioral pipeline stages, probabilities, and standardized deal outcomes.
          </p>
        </div>
        {canManage ? (
          <Button onClick={openCreateModal}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Add stage</span>
          </Button>
        ) : null}
      </header>

      <Card>
        <CardHeader>
          <CardTitle>Active Pipeline Stages ({activeStages.length})</CardTitle>
          <CardDescription>
            Workspaces must retain at least 1 active open stage, 1 initial qualified stage, 1 WON
            stage, and 1 LOST stage.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto rounded-md border border-border">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-muted/50 text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Order</th>
                  <th className="px-4 py-2.5 font-medium">Stage</th>
                  <th className="px-4 py-2.5 font-medium">Win Prob</th>
                  <th className="px-4 py-2.5 font-medium">Flags</th>
                  {canManage ? (
                    <th className="px-4 py-2.5 text-right font-medium">Actions</th>
                  ) : null}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {activeStages.map((stage, idx) => (
                  <tr key={stage.id}>
                    <td className="px-4 py-3 tabular-nums">
                      <div className="flex items-center gap-1.5">
                        <span className="w-5 text-muted-foreground">{stage.order}</span>
                        {canManage ? (
                          <div className="flex gap-1">
                            <button
                              type="button"
                              aria-label={`Move ${stage.name} up`}
                              disabled={idx === 0}
                              onClick={() => void handleMoveStage(idx, -1)}
                              className="rounded border border-border p-1 text-muted-foreground hover:bg-muted disabled:opacity-40"
                            >
                              <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              aria-label={`Move ${stage.name} down`}
                              disabled={idx === activeStages.length - 1}
                              onClick={() => void handleMoveStage(idx, 1)}
                              className="rounded border border-border p-1 text-muted-foreground hover:bg-muted disabled:opacity-40"
                            >
                              <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        ) : null}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <span
                          aria-hidden="true"
                          className="h-3.5 w-3.5 shrink-0 rounded-full border border-border"
                          style={{ backgroundColor: stage.color }}
                        />
                        <div>
                          <div className="font-medium text-foreground">{stage.name}</div>
                          <div className="text-xs text-muted-foreground" translate="no">
                            {stage.slug}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 tabular-nums">{stage.winProbability}%</td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1.5">
                        {stage.isInitialQualified ? (
                          <Badge variant="primary">Initial qualified</Badge>
                        ) : null}
                        {stage.isClosed ? (
                          <Badge variant={stage.isWon ? "success" : "destructive"}>
                            {stage.isWon ? "Closed Won" : "Closed Lost"}
                          </Badge>
                        ) : (
                          <Badge variant="neutral">Open</Badge>
                        )}
                      </div>
                    </td>
                    {canManage ? (
                      <td className="px-4 py-3 text-right">
                        <div className="flex justify-end gap-2">
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => openEditModal(stage)}
                          >
                            Edit
                          </Button>
                          <Button
                            variant="destructive"
                            size="sm"
                            onClick={() => {
                              setDeactivateStageTarget({ id: stage.id, name: stage.name });
                              setMigrateToStageId("");
                            }}
                          >
                            Deactivate
                          </Button>
                        </div>
                      </td>
                    ) : null}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {inactiveStages.length > 0 ? (
            <p className="mt-4 text-xs text-muted-foreground">
              Inactive stages ({inactiveStages.length}):{" "}
              {inactiveStages.map((s) => s.name).join(", ")}
            </p>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Win / Loss Reasons</CardTitle>
          <CardDescription>
            Standardized closing reasons required when moving deals into Closed Won or Closed Lost.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Tabs.Root
            value={reasonTab}
            onValueChange={(value) => setReasonTab(value as WinLossType)}
          >
            <Tabs.List className="inline-flex rounded-md border border-border bg-muted p-1">
              <Tabs.Trigger
                value={WinLossType.Won}
                className="rounded px-3 py-1.5 text-sm font-medium text-muted-foreground data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:shadow-sm"
              >
                Won Reasons
              </Tabs.Trigger>
              <Tabs.Trigger
                value={WinLossType.Lost}
                className="rounded px-3 py-1.5 text-sm font-medium text-muted-foreground data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:shadow-sm"
              >
                Lost Reasons
              </Tabs.Trigger>
            </Tabs.List>
          </Tabs.Root>

          {canManage ? (
            <form onSubmit={(e) => void handleAddReason(e)} className="flex flex-wrap gap-3">
              <Input
                aria-label="New win/loss reason label"
                placeholder={`Add ${reasonTab.toLowerCase()} reason…`}
                value={newReasonLabel}
                onChange={(e) => setNewReasonLabel(e.target.value)}
                className="max-w-sm"
              />
              <Button type="submit" variant="secondary" disabled={savingReason}>
                {savingReason ? "Adding…" : "Add reason"}
              </Button>
            </form>
          ) : null}

          {reasons.length === 0 ? (
            <EmptyState
              title="No reasons configured"
              description="Add a standardized reason above."
            />
          ) : (
            <ul className="divide-y divide-border rounded-md border border-border">
              {reasons.map((reason) => (
                <li
                  key={reason.id}
                  className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm"
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className={
                        reason.isActive
                          ? "font-medium text-foreground"
                          : "text-muted-foreground line-through"
                      }
                    >
                      {reason.label}
                    </span>
                    <Badge variant={reason.isActive ? "success" : "neutral"}>
                      {reason.isActive ? "Active" : "Inactive"}
                    </Badge>
                  </div>
                  {canManage ? (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => void handleToggleReason(reason)}
                    >
                      {reason.isActive ? "Disable" : "Enable"}
                    </Button>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      {/* Create / Edit Stage Modal */}
      <ModalDialog
        open={stageModalOpen}
        onOpenChange={setStageModalOpen}
        title={editingStageId ? "Edit pipeline stage" : "Create pipeline stage"}
        description="Configure stage name, win probability, color, and lifecycle flags."
      >
        <form
          onSubmit={(e) => void stageForm.handleSubmit(handleStageSubmit)(e)}
          className="space-y-4"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="stage-name" className="block text-sm font-medium">
                Stage name
              </label>
              <Input
                id="stage-name"
                hasError={Boolean(stageForm.formState.errors.name)}
                {...stageForm.register("name")}
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="stage-slug" className="block text-sm font-medium">
                Slug (optional)
              </label>
              <Input id="stage-slug" spellCheck={false} {...stageForm.register("slug")} />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="stage-prob" className="block text-sm font-medium">
                Win probability (%)
              </label>
              <Input
                id="stage-prob"
                inputMode="decimal"
                hasError={Boolean(stageForm.formState.errors.winProbability)}
                {...stageForm.register("winProbability")}
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="stage-color" className="block text-sm font-medium">
                Color hex
              </label>
              <Input
                id="stage-color"
                placeholder="#3B82F6…"
                hasError={Boolean(stageForm.formState.errors.color)}
                {...stageForm.register("color")}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="stage-stale" className="block text-sm font-medium">
              Stale days override (optional)
            </label>
            <Input
              id="stage-stale"
              type="number"
              min={1}
              placeholder="Uses org default if blank…"
              {...stageForm.register("staleDaysOverride")}
            />
          </div>

          <div className="space-y-2 pt-1">
            <label className="flex cursor-pointer items-center gap-2 text-sm">
              <input
                type="checkbox"
                className="h-4 w-4 rounded border-border"
                {...stageForm.register("isInitialQualified")}
              />
              <span>Initial qualified stage (Lead-to-Deal landing stage)</span>
            </label>
            <label className="flex cursor-pointer items-center gap-2 text-sm">
              <input
                type="checkbox"
                className="h-4 w-4 rounded border-border"
                {...stageForm.register("isClosed")}
              />
              <span>Closed stage</span>
            </label>
            <label className="flex cursor-pointer items-center gap-2 text-sm">
              <input
                type="checkbox"
                className="h-4 w-4 rounded border-border"
                {...stageForm.register("isWon")}
              />
              <span>Won stage (requires Closed)</span>
            </label>
            {stageForm.formState.errors.isWon ? (
              <p className="text-xs text-destructive">{stageForm.formState.errors.isWon.message}</p>
            ) : null}
            {stageForm.formState.errors.isInitialQualified ? (
              <p className="text-xs text-destructive">
                {stageForm.formState.errors.isInitialQualified.message}
              </p>
            ) : null}
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <Button variant="secondary" onClick={() => setStageModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={creating || updating}>
              {creating || updating ? "Saving…" : editingStageId ? "Save stage" : "Create stage"}
            </Button>
          </div>
        </form>
      </ModalDialog>

      {/* Deactivate Stage Modal */}
      <ModalDialog
        open={Boolean(deactivateStageTarget)}
        onOpenChange={(open) => {
          if (!open) {
            setDeactivateStageTarget(null);
          }
        }}
        title={`Deactivate "${deactivateStageTarget?.name ?? ""}"`}
        description="Select a target active stage if any non-deleted deals currently reside in this stage."
      >
        <form onSubmit={(e) => void handleDeactivateStageSubmit(e)} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="migrate-stage" className="block text-sm font-medium">
              Migrate deals to stage (optional unless stage has deals)
            </label>
            <SelectField
              id="migrate-stage"
              value={migrateToStageId}
              onChange={(e) => setMigrateToStageId(e.target.value)}
            >
              <option value="">No migration (only when empty)</option>
              {activeStages
                .filter((s) => s.id !== deactivateStageTarget?.id)
                .map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
            </SelectField>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <Button variant="secondary" onClick={() => setDeactivateStageTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="destructive" disabled={deactivatingStage}>
              {deactivatingStage ? "Deactivating…" : "Deactivate stage"}
            </Button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}
