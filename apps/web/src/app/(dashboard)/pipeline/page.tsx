"use client";

import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCorners,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { sortableKeyboardCoordinates } from "@dnd-kit/sortable";
import { AlertTriangle, List, Plus, Search } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  SavedViewEntityType,
  useCreateDealMutation,
  useMoveDealStageMutation,
  useOrganizationUsersQuery,
  usePipelineBoardQuery,
  useStageDealsLazyQuery,
  type Phase4DealCardFieldsFragment,
} from "../../../graphql/generated";
import { SavedViewsBar, type SavedViewItem } from "../../../components/crm/saved-views-bar";
import { Permission, hasPermission } from "../../../lib/permissions";
import { useAuth } from "../../../providers/auth-provider";
import { useSocket } from "../../../providers/socket-provider";
import { useToast } from "../../../providers/toast-provider";
import { PipelineCard } from "../../../components/pipeline/pipeline-card";
import { PipelineColumn, type BoardColumnData } from "../../../components/pipeline/pipeline-column";
import { WinLossModal } from "../../../components/pipeline/win-loss-modal";
import { Button, Input, ModalDialog, SelectField, SkeletonTable } from "../../../components/ui";

interface PendingClosedMove {
  deal: Phase4DealCardFieldsFragment;
  toStageId: string;
  toStageName: string;
  isWon: boolean;
  beforeDealId?: string | null;
  afterDealId?: string | null;
}

function cloneColumns(columns: BoardColumnData[]): BoardColumnData[] {
  return columns.map((col) => ({
    ...col,
    deals: {
      ...col.deals,
      items: [...col.deals.items],
    },
  }));
}

function extractErrorCode(error: unknown): string | undefined {
  if (
    error &&
    typeof error === "object" &&
    "graphQLErrors" in error &&
    Array.isArray(
      (error as { graphQLErrors?: Array<{ extensions?: { code?: string } }> }).graphQLErrors,
    )
  ) {
    return (error as { graphQLErrors: Array<{ extensions?: { code?: string } }> }).graphQLErrors[0]
      ?.extensions?.code;
  }
  return undefined;
}

function extractErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}

export default function PipelinePage() {
  const { user } = useAuth();
  const { socket, lastReconnectedAt } = useSocket();
  const { showToast } = useToast();

  const [search, setSearch] = useState("");
  const [ownerFilter, setOwnerFilter] = useState("");
  const [atRiskOnly, setAtRiskOnly] = useState(false);

  const [columns, setColumns] = useState<BoardColumnData[]>([]);
  const [defaultCurrency, setDefaultCurrency] = useState("USD");
  const [activeDeal, setActiveDeal] = useState<Phase4DealCardFieldsFragment | null>(null);
  const [pendingClosedMove, setPendingClosedMove] = useState<PendingClosedMove | null>(null);
  const [loadingStageId, setLoadingStageId] = useState<string | null>(null);

  const [newDealOpen, setNewDealOpen] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newValue, setNewValue] = useState("");
  const [newStageId, setNewStageId] = useState("");

  const canWrite = Boolean(user && hasPermission(user.role, Permission.DEALS_WRITE));
  const canMove = Boolean(user && hasPermission(user.role, Permission.DEALS_MOVE));
  const canReopen = Boolean(user && hasPermission(user.role, Permission.DEALS_REOPEN));
  const canReadUsers = Boolean(user && hasPermission(user.role, Permission.USERS_READ));

  const filterVariables = useMemo(
    () => ({
      filters: {
        search: search.trim() || undefined,
        ownerId: ownerFilter || undefined,
        isAtRisk: atRiskOnly ? true : undefined,
        limitPerStage: 25,
      },
    }),
    [search, ownerFilter, atRiskOnly],
  );

  const { data, loading, refetch } = usePipelineBoardQuery({
    variables: filterVariables,
    fetchPolicy: "cache-and-network",
  });

  const { data: usersData } = useOrganizationUsersQuery({
    variables: { pagination: { page: 1, pageSize: 100 } },
    skip: !canReadUsers,
  });

  const [fetchMoreStageDeals] = useStageDealsLazyQuery({
    fetchPolicy: "network-only",
  });

  const [moveDealStage, { loading: movingStage }] = useMoveDealStageMutation();
  const [createDeal, { loading: creatingDeal }] = useCreateDealMutation();

  useEffect(() => {
    if (data?.pipelineBoard) {
      setDefaultCurrency(data.pipelineBoard.defaultCurrency);
      setColumns(data.pipelineBoard.stages as BoardColumnData[]);
      if (!newStageId && data.pipelineBoard.stages.length > 0) {
        const firstOpen =
          data.pipelineBoard.stages.find((s) => !s.stage.isClosed) ?? data.pipelineBoard.stages[0];
        if (firstOpen) setNewStageId(firstOpen.stage.id);
      }
    }
  }, [data, newStageId]);

  // Reconcile on Socket.IO reconnect
  useEffect(() => {
    if (lastReconnectedAt) {
      void refetch();
    }
  }, [lastReconnectedAt, refetch]);

  // Subscribe to real-time pipeline events
  useEffect(() => {
    if (!socket) return;
    const handleSync = () => {
      void refetch();
    };
    socket.on("deal:created", handleSync);
    socket.on("deal:moved", handleSync);
    socket.on("deal:updated", handleSync);
    socket.on("deal:deleted", handleSync);
    socket.on("deal:risk_updated", handleSync);
    return () => {
      socket.off("deal:created", handleSync);
      socket.off("deal:moved", handleSync);
      socket.off("deal:updated", handleSync);
      socket.off("deal:deleted", handleSync);
      socket.off("deal:risk_updated", handleSync);
    };
  }, [socket, refetch]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const allStages = useMemo(
    () =>
      columns.map((c) => ({
        id: c.stage.id,
        name: c.stage.name,
        color: c.stage.color,
        isClosed: c.stage.isClosed,
        isWon: c.stage.isWon,
      })),
    [columns],
  );

  const commitMove = useCallback(
    async (params: {
      deal: Phase4DealCardFieldsFragment;
      toStageId: string;
      beforeDealId?: string | null;
      afterDealId?: string | null;
      winLossReasonId?: string;
      winLossNote?: string;
      targetIndex?: number;
    }) => {
      const {
        deal,
        toStageId,
        beforeDealId,
        afterDealId,
        winLossReasonId,
        winLossNote,
        targetIndex,
      } = params;
      const previousColumns = cloneColumns(columns);

      // Optimistic local move
      setColumns((prev) => {
        const next = cloneColumns(prev);
        const fromCol = next.find((c) => c.stage.id === deal.stageId);
        const toCol = next.find((c) => c.stage.id === toStageId);
        if (!fromCol || !toCol) return prev;

        const existingIdx = fromCol.deals.items.findIndex((d) => d.id === deal.id);
        if (existingIdx !== -1) {
          fromCol.deals.items.splice(existingIdx, 1);
          if (fromCol.stage.id !== toCol.stage.id) {
            fromCol.dealCount = Math.max(0, fromCol.dealCount - 1);
            toCol.dealCount += 1;
          }
        }
        const updatedDeal: Phase4DealCardFieldsFragment = {
          ...deal,
          stageId: toStageId,
          version: deal.version + 1,
        };
        const insertAt =
          targetIndex !== undefined
            ? Math.max(0, Math.min(targetIndex, toCol.deals.items.length))
            : toCol.deals.items.length;
        toCol.deals.items.splice(insertAt, 0, updatedDeal);
        return next;
      });

      try {
        await moveDealStage({
          variables: {
            input: {
              dealId: deal.id,
              toStageId,
              beforeDealId: beforeDealId ?? null,
              afterDealId: afterDealId ?? null,
              expectedVersion: deal.version,
              winLossReasonId: winLossReasonId ?? null,
              winLossNote: winLossNote ?? null,
            },
          },
        });
        await refetch();
      } catch (error) {
        setColumns(previousColumns);
        const code = extractErrorCode(error);
        if (code === "VERSION_CONFLICT") {
          showToast({
            title: "Deal changed by a teammate",
            description: "Your move was rolled back and the pipeline was refreshed.",
            variant: "error",
          });
          await refetch();
        } else {
          showToast({
            title: "Failed to move deal",
            description: extractErrorMessage(error, "Could not move deal stage."),
            variant: "error",
          });
        }
      }
    },
    [columns, moveDealStage, refetch, showToast],
  );

  const handleMoveToStage = useCallback(
    (deal: Phase4DealCardFieldsFragment, toStageId: string) => {
      const targetCol = columns.find((c) => c.stage.id === toStageId);
      if (!targetCol) return;
      const sourceCol = columns.find((c) => c.stage.id === deal.stageId);
      if (sourceCol?.stage.isClosed && !targetCol.stage.isClosed && !canReopen) {
        showToast({
          title: "Permission required",
          description: "Only Managers or Admins can reopen closed deals.",
          variant: "error",
        });
        return;
      }
      if (targetCol.stage.isClosed) {
        setPendingClosedMove({
          deal,
          toStageId,
          toStageName: targetCol.stage.name,
          isWon: targetCol.stage.isWon,
        });
        return;
      }
      void commitMove({ deal, toStageId });
    },
    [columns, canReopen, commitMove, showToast],
  );

  const handleDragStart = (event: DragStartEvent) => {
    const deal = event.active.data.current?.deal as Phase4DealCardFieldsFragment | undefined;
    if (deal) setActiveDeal(deal);
  };

  const handleDragEnd = (event: DragEndEvent) => {
    setActiveDeal(null);
    const { active, over } = event;
    if (!over) return;

    const draggedDeal = active.data.current?.deal as Phase4DealCardFieldsFragment | undefined;
    if (!draggedDeal) return;

    let targetStageId: string | null = null;
    let targetIndex: number | undefined;
    let afterDealId: string | null = null;
    let beforeDealId: string | null = null;

    const overId = String(over.id);
    if (overId.startsWith("stage:")) {
      targetStageId = overId.slice("stage:".length);
      const col = columns.find((c) => c.stage.id === targetStageId);
      const last = col?.deals.items.filter((d) => d.id !== draggedDeal.id).at(-1);
      afterDealId = last?.id ?? null;
      targetIndex = col?.deals.items.length ?? 0;
    } else {
      const overDeal = over.data.current?.deal as Phase4DealCardFieldsFragment | undefined;
      if (!overDeal) return;
      targetStageId = overDeal.stageId;
      const col = columns.find((c) => c.stage.id === targetStageId);
      if (col) {
        const itemsWithoutSelf = col.deals.items.filter((d) => d.id !== draggedDeal.id);
        const overIdx = itemsWithoutSelf.findIndex((d) => d.id === overDeal.id);
        if (overIdx !== -1) {
          targetIndex = overIdx;
          afterDealId = itemsWithoutSelf[overIdx - 1]?.id ?? null;
          beforeDealId = itemsWithoutSelf[overIdx]?.id ?? null;
        }
      }
    }

    if (!targetStageId) return;
    if (targetStageId === draggedDeal.stageId && String(over.id) === draggedDeal.id) {
      return;
    }

    const sourceCol = columns.find((c) => c.stage.id === draggedDeal.stageId);
    const targetCol = columns.find((c) => c.stage.id === targetStageId);
    if (!targetCol) return;

    if (sourceCol?.stage.isClosed && !targetCol.stage.isClosed && !canReopen) {
      showToast({
        title: "Permission required",
        description: "Only Managers or Admins can reopen closed deals.",
        variant: "error",
      });
      return;
    }

    if (targetCol.stage.isClosed && draggedDeal.stageId !== targetStageId) {
      setPendingClosedMove({
        deal: draggedDeal,
        toStageId: targetStageId,
        toStageName: targetCol.stage.name,
        isWon: targetCol.stage.isWon,
        beforeDealId,
        afterDealId,
      });
      return;
    }

    void commitMove({
      deal: draggedDeal,
      toStageId: targetStageId,
      beforeDealId,
      afterDealId,
      targetIndex,
    });
  };

  const handleLoadMore = async (stageId: string, cursor: string) => {
    setLoadingStageId(stageId);
    try {
      const res = await fetchMoreStageDeals({
        variables: {
          stageId,
          filters: filterVariables.filters,
          cursor,
          limit: 25,
        },
      });
      const page = res.data?.stageDeals;
      if (page) {
        setColumns((prev) =>
          prev.map((col) => {
            if (col.stage.id !== stageId) return col;
            const seen = new Set(col.deals.items.map((d) => d.id));
            const appended = page.items.filter((d) => !seen.has(d.id));
            return {
              ...col,
              deals: {
                items: [...col.deals.items, ...appended],
                totalCount: page.totalCount,
                pageInfo: page.pageInfo,
              },
            };
          }),
        );
      }
    } finally {
      setLoadingStageId(null);
    }
  };

  const handleCreateDeal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newValue.trim() || !newStageId) return;
    try {
      await createDeal({
        variables: {
          input: {
            title: newTitle.trim(),
            value: newValue.trim(),
            stageId: newStageId,
          },
        },
      });
      setNewDealOpen(false);
      setNewTitle("");
      setNewValue("");
      showToast({ title: "Deal created", variant: "success" });
      await refetch();
    } catch (error) {
      showToast({
        title: "Could not create deal",
        description: extractErrorMessage(error, "Check your inputs and try again."),
        variant: "error",
      });
    }
  };

  const activeUsers = (usersData?.organizationUsers.items ?? []).filter(
    (u) => u.status === "ACTIVE",
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Sales Pipeline</h1>
          <p className="text-sm text-muted-foreground">
            Drag deals across stages or use the card menu for keyboard moves. Changes sync live.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/deals">
            <Button variant="secondary" size="sm">
              <List className="h-4 w-4" aria-hidden="true" />
              <span>List View</span>
            </Button>
          </Link>
          {canWrite ? (
            <Button size="sm" onClick={() => setNewDealOpen(true)}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>New Deal</span>
            </Button>
          ) : null}
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 rounded-lg border border-border bg-card p-3">
        <div className="relative min-w-52 flex-1">
          <Search
            className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search deals…"
            aria-label="Search deals"
            className="h-9 w-full rounded-md border border-input bg-background pl-9 pr-3 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          />
        </div>

        {canReadUsers ? (
          <select
            aria-label="Filter by owner"
            value={ownerFilter}
            onChange={(e) => setOwnerFilter(e.target.value)}
            className="h-9 rounded-md border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <option value="">All owners</option>
            {activeUsers.map((u) => (
              <option key={u.id} value={u.id}>
                {u.fullName}
              </option>
            ))}
          </select>
        ) : null}

        <button
          type="button"
          onClick={() => setAtRiskOnly((prev) => !prev)}
          className={`inline-flex h-9 items-center gap-1.5 rounded-md border px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
            atRiskOnly
              ? "border-destructive bg-destructive/10 text-destructive"
              : "border-input bg-background text-muted-foreground hover:bg-muted"
          }`}
        >
          <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
          <span>At Risk Only</span>
        </button>

        <SavedViewsBar
          entityType={SavedViewEntityType.Deal}
          currentSearch={search}
          onApplyView={(view: SavedViewItem | null) => {
            if (!view) {
              setSearch("");
              setOwnerFilter("");
              setAtRiskOnly(false);
              return;
            }
            const filters =
              view.filtersJson && typeof view.filtersJson === "object"
                ? (view.filtersJson as Record<string, unknown>)
                : {};
            setSearch(typeof filters.search === "string" ? filters.search : "");
            setOwnerFilter(typeof filters.ownerId === "string" ? filters.ownerId : "");
            setAtRiskOnly(Boolean(filters.isAtRisk));
          }}
        />
      </div>

      {loading && columns.length === 0 ? (
        <SkeletonTable rows={4} columns={4} />
      ) : (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCorners}
          onDragStart={handleDragStart}
          onDragEnd={handleDragEnd}
        >
          <div className="flex gap-4 overflow-x-auto pb-4">
            {columns.map((column) => (
              <PipelineColumn
                key={column.stage.id}
                column={column}
                defaultCurrency={defaultCurrency}
                allStages={allStages}
                canMove={canMove}
                canReopen={canReopen}
                loadingMore={loadingStageId === column.stage.id}
                onLoadMore={(stageId, cursor) => void handleLoadMore(stageId, cursor)}
                onMoveToStage={handleMoveToStage}
              />
            ))}
          </div>

          <DragOverlay>
            {activeDeal ? (
              <PipelineCard
                deal={activeDeal}
                stages={allStages}
                canMove={false}
                canReopen={false}
                isCurrentStageClosed={false}
                onMoveToStage={() => undefined}
                isOverlay
              />
            ) : null}
          </DragOverlay>
        </DndContext>
      )}

      <WinLossModal
        open={Boolean(pendingClosedMove)}
        stageName={pendingClosedMove?.toStageName ?? ""}
        isWon={pendingClosedMove?.isWon ?? true}
        submitting={movingStage}
        onCancel={() => setPendingClosedMove(null)}
        onConfirm={(winLossReasonId, winLossNote) => {
          if (!pendingClosedMove) return;
          const target = pendingClosedMove;
          setPendingClosedMove(null);
          void commitMove({
            deal: target.deal,
            toStageId: target.toStageId,
            beforeDealId: target.beforeDealId,
            afterDealId: target.afterDealId,
            winLossReasonId,
            winLossNote,
          });
        }}
      />

      <ModalDialog
        open={newDealOpen}
        onOpenChange={setNewDealOpen}
        title="Create Deal"
        description="Add a new opportunity directly to the pipeline."
      >
        <form onSubmit={(e) => void handleCreateDeal(e)} className="space-y-4">
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-foreground">Deal Title</span>
            <Input
              placeholder="e.g. Annual ERP Implementation"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              required
            />
          </label>
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-foreground">Value ({defaultCurrency})</span>
            <Input
              type="number"
              step="0.01"
              min="0"
              placeholder="15000.00"
              value={newValue}
              onChange={(e) => setNewValue(e.target.value)}
              required
            />
          </label>
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-foreground">Initial Stage</span>
            <SelectField
              value={newStageId}
              onChange={(e) => setNewStageId(e.target.value)}
              required
            >
              {columns.map((c) => (
                <option key={c.stage.id} value={c.stage.id}>
                  {c.stage.name}
                </option>
              ))}
            </SelectField>
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setNewDealOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={creatingDeal}>
              {creatingDeal ? "Creating…" : "Create Deal"}
            </Button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}
