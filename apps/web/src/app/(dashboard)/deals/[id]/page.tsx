"use client";

import {
  AlertTriangle,
  ArrowLeft,
  Building2,
  Calendar,
  Clock,
  ContactRound,
  Pencil,
  Trash2,
  UserRound,
} from "lucide-react";
import type {
  DealPresenceParticipant,
  DealPresenceSyncPayload,
  SocketEventEnvelope,
} from "@bizpilot/shared";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import {
  ActivityEntityType,
  AiSummaryEntityType,
  useDealWorkspaceQuery,
  useMoveDealStageMutation,
  usePipelineStagesQuery,
  useSoftDeleteDealMutation,
  useUpdateDealMutation,
} from "../../../../graphql/generated";
import { Permission, hasPermission } from "../../../../lib/permissions";
import { useAuth } from "../../../../providers/auth-provider";
import { useSocket } from "../../../../providers/socket-provider";
import { useToast } from "../../../../providers/toast-provider";
import { DraftEmailModal, DraftWithAiButton } from "../../../../components/ai/draft-email-modal";
import { InteractionSummaryCard } from "../../../../components/ai/interaction-summary-card";
import { PresenceAvatarStack } from "../../../../components/collaboration/presence-avatar-stack";
import { ActivityTimelinePane } from "../../../../components/crm/activity-timeline-pane";
import { AttachmentsPane } from "../../../../components/crm/attachments-pane";
import { WinLossModal } from "../../../../components/pipeline/win-loss-modal";
import { DealQuotationsTab } from "../../../../components/quotations/deal-quotations-tab";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  ConfirmDialog,
  Input,
  ModalDialog,
  SkeletonTable,
} from "../../../../components/ui";

type WorkspaceTab = "timeline" | "attachments" | "quotations" | "history";

function formatDuration(seconds?: number | null): string {
  if (seconds === null || seconds === undefined) return "—";
  if (seconds < 60) return `${seconds}s`;
  const mins = Math.floor(seconds / 60);
  if (mins < 60) return `${mins}m`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ${mins % 60}m`;
  const days = Math.floor(hours / 24);
  return `${days}d ${hours % 24}h`;
}

function DealWorkspaceContent() {
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const highlightedActivityId = searchParams.get("activity");
  const dealId = params.id;
  const router = useRouter();
  const { user } = useAuth();
  const { socket, lastReconnectedAt } = useSocket();
  const { showToast } = useToast();

  const [tab, setTab] = useState<WorkspaceTab>("timeline");
  const [viewers, setViewers] = useState<DealPresenceParticipant[]>([]);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [aiEmailOpen, setAiEmailOpen] = useState(false);
  const [pendingClosedStage, setPendingClosedStage] = useState<{
    id: string;
    name: string;
    isWon: boolean;
  } | null>(null);

  const [editTitle, setEditTitle] = useState("");
  const [editValue, setEditValue] = useState("");
  const [editExpectedClose, setEditExpectedClose] = useState("");

  const { data, loading, refetch } = useDealWorkspaceQuery({
    variables: { id: dealId },
    fetchPolicy: "cache-and-network",
  });
  const { data: stagesData } = usePipelineStagesQuery({
    fetchPolicy: "cache-first",
  });

  const [moveDealStage, { loading: movingStage }] = useMoveDealStageMutation();
  const [updateDeal, { loading: updating }] = useUpdateDealMutation();
  const [softDeleteDeal, { loading: deleting }] = useSoftDeleteDealMutation();

  const deal = data?.deal;
  const stages = (stagesData?.pipelineStages ?? [])
    .filter((s) => s.isActive)
    .sort((a, b) => a.order - b.order);

  const canWrite = Boolean(user && hasPermission(user.role, Permission.DEALS_WRITE));
  const canMove = Boolean(user && hasPermission(user.role, Permission.DEALS_MOVE));
  const canReopen = Boolean(user && hasPermission(user.role, Permission.DEALS_REOPEN));
  const canDelete = Boolean(user && hasPermission(user.role, Permission.DEALS_DELETE));
  const canAttachWrite = Boolean(user && hasPermission(user.role, Permission.ATTACHMENTS_WRITE));
  const canAttachDelete = Boolean(user && hasPermission(user.role, Permission.ATTACHMENTS_DELETE));
  const canUseAi = Boolean(user && hasPermission(user.role, Permission.AI_USE));
  const canWriteTasks = Boolean(user && hasPermission(user.role, Permission.TASKS_WRITE));

  useEffect(() => {
    if (highlightedActivityId) {
      setTab("timeline");
    }
  }, [highlightedActivityId]);

  useEffect(() => {
    if (!socket || !dealId) return;
    socket.emit("deal:join", { dealId });

    const handlePresence = (event: SocketEventEnvelope<DealPresenceSyncPayload>) => {
      if (event.payload.dealId === dealId) {
        setViewers(event.payload.viewers);
      }
    };
    socket.on("deal:presence_sync", handlePresence);

    return () => {
      socket.emit("deal:leave", { dealId });
      socket.off("deal:presence_sync", handlePresence);
      setViewers([]);
    };
  }, [socket, dealId, lastReconnectedAt]);

  useEffect(() => {
    if (lastReconnectedAt) {
      void refetch();
    }
  }, [lastReconnectedAt, refetch]);

  useEffect(() => {
    if (!socket) return;
    const handleEvent = (event: { payload?: { dealId?: string } }) => {
      if (event.payload?.dealId === dealId) {
        void refetch();
      }
    };
    socket.on("deal:moved", handleEvent);
    socket.on("deal:updated", handleEvent);
    socket.on("deal:risk_updated", handleEvent);
    return () => {
      socket.off("deal:moved", handleEvent);
      socket.off("deal:updated", handleEvent);
      socket.off("deal:risk_updated", handleEvent);
    };
  }, [socket, dealId, refetch]);

  if (loading && !deal) {
    return <SkeletonTable rows={5} columns={3} />;
  }

  if (!deal) {
    return (
      <Card>
        <CardContent className="p-8 text-center">
          <p className="text-sm text-muted-foreground">Deal not found or not accessible.</p>
          <Link href="/pipeline" className="mt-4 inline-block">
            <Button variant="secondary" size="sm">
              Back to Pipeline
            </Button>
          </Link>
        </CardContent>
      </Card>
    );
  }

  const executeStageMove = async (
    toStageId: string,
    winLossReasonId?: string,
    winLossNote?: string,
  ) => {
    try {
      await moveDealStage({
        variables: {
          input: {
            dealId: deal.id,
            toStageId,
            expectedVersion: deal.version,
            winLossReasonId: winLossReasonId ?? null,
            winLossNote: winLossNote ?? null,
          },
        },
      });
      showToast({ title: "Stage updated", variant: "success" });
      await refetch();
    } catch (error) {
      showToast({
        title: "Could not move stage",
        description: error instanceof Error ? error.message : "Stage transition failed.",
        variant: "error",
      });
      await refetch();
    }
  };

  const handleStageClick = (target: (typeof stages)[number]) => {
    if (!canMove || target.id === deal.stageId) return;
    if (deal.stage?.isClosed && !target.isClosed && !canReopen) {
      showToast({
        title: "Permission required",
        description: "Only Managers or Admins can reopen closed deals.",
        variant: "error",
      });
      return;
    }
    if (target.isClosed) {
      setPendingClosedStage({ id: target.id, name: target.name, isWon: target.isWon });
      return;
    }
    void executeStageMove(target.id);
  };

  const openEditModal = () => {
    setEditTitle(deal.title);
    setEditValue(deal.amount ?? deal.value);
    setEditExpectedClose(
      deal.expectedCloseDate ? new Date(deal.expectedCloseDate).toISOString().slice(0, 10) : "",
    );
    setEditOpen(true);
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await updateDeal({
        variables: {
          id: deal.id,
          input: {
            title: editTitle.trim(),
            value: editValue.trim(),
            expectedCloseDate: editExpectedClose ? new Date(editExpectedClose).toISOString() : null,
            version: deal.version,
          },
        },
      });
      setEditOpen(false);
      showToast({ title: "Deal updated", variant: "success" });
      await refetch();
    } catch (error) {
      showToast({
        title: "Failed to update deal",
        description: error instanceof Error ? error.message : "Could not update deal.",
        variant: "error",
      });
    }
  };

  const handleDelete = async () => {
    try {
      await softDeleteDeal({
        variables: { id: deal.id, version: deal.version },
      });
      showToast({ title: "Deal moved to Recycle Bin", variant: "success" });
      router.push("/pipeline");
    } catch (error) {
      showToast({
        title: "Failed to delete deal",
        description: error instanceof Error ? error.message : "Could not delete deal.",
        variant: "error",
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <Link
            href="/pipeline"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back to Pipeline</span>
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-foreground">{deal.title}</h1>
            <Badge
              variant={
                deal.status === "WON"
                  ? "success"
                  : deal.status === "LOST"
                    ? "destructive"
                    : "primary"
              }
            >
              {deal.status}
            </Badge>
            {deal.isAtRisk ? (
              <Badge variant="destructive">
                <AlertTriangle className="mr-1 h-3 w-3" aria-hidden="true" />
                At Risk
              </Badge>
            ) : null}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <PresenceAvatarStack viewers={viewers} currentUserId={user?.id} />
          {canUseAi ? <DraftWithAiButton onClick={() => setAiEmailOpen(true)} /> : null}
          {canWrite ? (
            <Button variant="secondary" size="sm" onClick={openEditModal}>
              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Edit</span>
            </Button>
          ) : null}
          {canDelete ? (
            <Button variant="destructive" size="sm" onClick={() => setDeleteOpen(true)}>
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Delete</span>
            </Button>
          ) : null}
        </div>
      </div>

      {/* Stage Progress Bar */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-medium text-muted-foreground">
            Pipeline Stage
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-2">
            {stages.map((stage) => {
              const isCurrent = stage.id === deal.stageId;
              return (
                <button
                  key={stage.id}
                  type="button"
                  disabled={!canMove || isCurrent || movingStage}
                  onClick={() => handleStageClick(stage)}
                  className={`inline-flex items-center gap-2 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                    isCurrent
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-background text-foreground hover:bg-muted disabled:opacity-60"
                  }`}
                >
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: isCurrent ? "#ffffff" : stage.color }}
                    aria-hidden="true"
                  />
                  <span>{stage.name}</span>
                </button>
              );
            })}
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Left Metadata */}
        <Card className="lg:col-span-1">
          <CardHeader>
            <CardTitle className="text-base">Deal Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm">
            <div>
              <p className="text-xs text-muted-foreground">Amount</p>
              <p className="text-lg font-bold tabular-nums text-foreground">
                {deal.currency} {Number(deal.amount ?? deal.value).toLocaleString()}
              </p>
              {deal.baseAmount ? (
                <p className="text-xs tabular-nums text-muted-foreground">
                  Base: {Number(deal.baseAmount).toLocaleString()} (Rate:{" "}
                  {deal.exchangeRateToBase ?? "1"})
                </p>
              ) : null}
            </div>

            <div className="space-y-2 border-t border-border pt-3">
              <div className="flex items-center gap-2">
                <UserRound className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                <span className="text-muted-foreground">Owner:</span>
                <span className="font-medium text-foreground">
                  {deal.owner?.fullName ?? "Unassigned"}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <Building2 className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                <span className="text-muted-foreground">Company:</span>
                {deal.company ? (
                  <Link
                    href={`/companies/${deal.company.id}`}
                    className="font-medium text-primary hover:underline"
                  >
                    {deal.company.name}
                  </Link>
                ) : (
                  <span>—</span>
                )}
              </div>
              <div className="flex items-center gap-2">
                <ContactRound className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                <span className="text-muted-foreground">Contact:</span>
                {deal.contact ? (
                  <Link
                    href={`/contacts/${deal.contact.id}`}
                    className="font-medium text-primary hover:underline"
                  >
                    {deal.contact.firstName} {deal.contact.lastName}
                  </Link>
                ) : (
                  <span>—</span>
                )}
              </div>
              <div className="flex items-center gap-2">
                <Calendar className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                <span className="text-muted-foreground">Expected Close:</span>
                <span className="font-medium text-foreground">
                  {deal.expectedCloseDate
                    ? new Date(deal.expectedCloseDate).toLocaleDateString()
                    : "—"}
                </span>
              </div>
            </div>

            {deal.winLossReason ? (
              <div className="rounded-md border border-border bg-muted/40 p-3">
                <p className="text-xs font-semibold text-foreground">
                  {deal.winLossReason.type} Reason: {deal.winLossReason.label}
                </p>
                {deal.winLossNote ? (
                  <p className="mt-1 text-xs text-muted-foreground">{deal.winLossNote}</p>
                ) : null}
              </div>
            ) : null}
          </CardContent>
        </Card>

        {/* Right Tabs */}
        <div className="space-y-4 lg:col-span-2">
          <div className="flex gap-2 border-b border-border pb-2">
            {(
              [
                { id: "timeline", label: `Timeline (${deal.timeline.totalCount})` },
                { id: "attachments", label: `Attachments (${deal.attachments.length})` },
                { id: "quotations", label: "Quotations" },
                { id: "history", label: `Stage History (${deal.stageHistory.length})` },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                  tab === item.id
                    ? "bg-primary/10 text-primary"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {tab === "timeline" ? (
            <div className="space-y-6">
              {canUseAi ? (
                <InteractionSummaryCard
                  entityType={AiSummaryEntityType.Deal}
                  entityId={deal.id}
                  canCreateTask={canWriteTasks}
                />
              ) : null}
              <ActivityTimelinePane
                entityType={ActivityEntityType.Deal}
                entityId={deal.id}
                initialItems={deal.timeline.items}
                initialTotalCount={deal.timeline.totalCount}
                initialHasNextPage={deal.timeline.pageInfo.hasNextPage}
                initialEndCursor={deal.timeline.pageInfo.endCursor ?? null}
                highlightedActivityId={highlightedActivityId}
                onMutated={() => void refetch()}
              />
            </div>
          ) : null}

          {tab === "attachments" ? (
            <AttachmentsPane
              entityField="dealId"
              entityId={deal.id}
              attachments={deal.attachments}
              canWrite={canAttachWrite}
              canDelete={canAttachDelete}
              onMutated={() => void refetch()}
            />
          ) : null}

          {tab === "quotations" ? (
            <DealQuotationsTab
              dealId={deal.id}
              dealCurrency={deal.currency}
              onDealSynced={() => void refetch()}
            />
          ) : null}

          {tab === "history" ? (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Stage Transition History</CardTitle>
              </CardHeader>
              <CardContent className="divide-y divide-border">
                {deal.stageHistory.length === 0 ? (
                  <p className="py-4 text-sm text-muted-foreground">No stage transitions yet.</p>
                ) : (
                  deal.stageHistory.map((entry) => (
                    <div
                      key={entry.id}
                      className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"
                    >
                      <div className="space-y-0.5">
                        <p className="font-medium text-foreground">
                          {entry.fromStage ? entry.fromStage.name : "Created"} →{" "}
                          {entry.toStage?.name ?? "Unknown"}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          By {entry.movedBy?.fullName ?? "System"} •{" "}
                          {new Date(entry.movedAt).toLocaleString()}
                        </p>
                        {entry.note ? (
                          <p className="text-xs text-muted-foreground">{entry.note}</p>
                        ) : null}
                      </div>
                      <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                        <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                        {formatDuration(entry.durationInPreviousStageSeconds)}
                      </span>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          ) : null}
        </div>
      </div>

      <WinLossModal
        open={Boolean(pendingClosedStage)}
        stageName={pendingClosedStage?.name ?? ""}
        isWon={pendingClosedStage?.isWon ?? true}
        submitting={movingStage}
        onCancel={() => setPendingClosedStage(null)}
        onConfirm={(winLossReasonId, winLossNote) => {
          if (!pendingClosedStage) return;
          const targetId = pendingClosedStage.id;
          setPendingClosedStage(null);
          void executeStageMove(targetId, winLossReasonId, winLossNote);
        }}
      />

      <ModalDialog open={editOpen} onOpenChange={setEditOpen} title="Edit Deal">
        <form onSubmit={(e) => void handleEditSubmit(e)} className="space-y-4">
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-foreground">Deal Title</span>
            <Input value={editTitle} onChange={(e) => setEditTitle(e.target.value)} required />
          </label>
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-foreground">Value ({deal.currency})</span>
            <Input
              type="number"
              step="0.01"
              min="0"
              value={editValue}
              onChange={(e) => setEditValue(e.target.value)}
              required
            />
          </label>
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-foreground">Expected Close Date</span>
            <Input
              type="date"
              value={editExpectedClose}
              onChange={(e) => setEditExpectedClose(e.target.value)}
            />
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setEditOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={updating}>
              {updating ? "Saving…" : "Save Changes"}
            </Button>
          </div>
        </form>
      </ModalDialog>

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Delete Deal"
        description={`Move "${deal.title}" to the Recycle Bin?`}
        confirmLabel="Move to Recycle Bin"
        destructive
        loading={deleting}
        onConfirm={() => void handleDelete()}
      />

      <DraftEmailModal
        open={aiEmailOpen}
        onOpenChange={setAiEmailOpen}
        entityType={AiSummaryEntityType.Deal}
        entityId={deal.id}
        defaultToEmail={deal.contact?.email ?? null}
        onSent={() => void refetch()}
      />
    </div>
  );
}

export default function DealWorkspacePage() {
  return (
    <Suspense fallback={<SkeletonTable rows={5} columns={3} />}>
      <DealWorkspaceContent />
    </Suspense>
  );
}
