"use client";

import { useDroppable } from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";
import type { Phase4DealCardFieldsFragment } from "../../graphql/generated";
import { Button } from "../ui";
import { PipelineCard, type StageOption } from "./pipeline-card";

export interface BoardColumnData {
  stage: {
    id: string;
    name: string;
    slug: string;
    order: number;
    winProbability: string;
    color: string;
    isClosed: boolean;
    isWon: boolean;
  };
  dealCount: number;
  totalAmountBase: string;
  weightedAmountBase: string;
  deals: {
    items: Phase4DealCardFieldsFragment[];
    totalCount: number;
    pageInfo: {
      hasNextPage: boolean;
      endCursor?: string | null;
    };
  };
}

interface PipelineColumnProps {
  column: BoardColumnData;
  defaultCurrency: string;
  allStages: StageOption[];
  canMove: boolean;
  canReopen: boolean;
  loadingMore: boolean;
  onLoadMore: (stageId: string, cursor: string) => void;
  onMoveToStage: (deal: Phase4DealCardFieldsFragment, toStageId: string) => void;
}

function formatBaseAmount(amount: string, currency: string): string {
  const num = Number(amount);
  if (!Number.isFinite(num)) return `${currency} ${amount}`;
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
      maximumFractionDigits: 0,
    }).format(num);
  } catch {
    return `${currency} ${num.toLocaleString()}`;
  }
}

export function PipelineColumn({
  column,
  defaultCurrency,
  allStages,
  canMove,
  canReopen,
  loadingMore,
  onLoadMore,
  onMoveToStage,
}: PipelineColumnProps) {
  const { setNodeRef, isOver } = useDroppable({
    id: `stage:${column.stage.id}`,
    data: {
      type: "stage",
      stageId: column.stage.id,
    },
  });

  const dealIds = column.deals.items.map((d) => d.id);

  return (
    <section
      aria-label={`${column.stage.name} stage`}
      data-testid={`pipeline-column-${column.stage.id}`}
      className={`flex w-80 shrink-0 flex-col rounded-xl border bg-muted/40 transition-colors ${
        isOver ? "border-primary bg-primary/5" : "border-border"
      }`}
    >
      <header className="sticky top-0 z-10 rounded-t-xl border-b border-border bg-card/95 px-3.5 py-3 backdrop-blur">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-full"
              style={{ backgroundColor: column.stage.color }}
              aria-hidden="true"
            />
            <h2 className="truncate text-sm font-semibold text-foreground">{column.stage.name}</h2>
          </div>
          <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-semibold tabular-nums text-muted-foreground">
            {column.dealCount}
          </span>
        </div>

        <div className="mt-1.5 flex items-center justify-between text-xs tabular-nums text-muted-foreground">
          <span className="font-medium text-foreground">
            {formatBaseAmount(column.totalAmountBase, defaultCurrency)}
          </span>
          <span>
            Weighted: {formatBaseAmount(column.weightedAmountBase, defaultCurrency)} (
            {Number(column.stage.winProbability)}%)
          </span>
        </div>
      </header>

      <div ref={setNodeRef} className="flex min-h-[14rem] flex-1 flex-col gap-2.5 p-2.5">
        <SortableContext items={dealIds} strategy={verticalListSortingStrategy}>
          {column.deals.items.length === 0 ? (
            <div className="flex flex-1 items-center justify-center rounded-lg border border-dashed border-border p-4 text-center text-xs text-muted-foreground">
              No deals in {column.stage.name}
            </div>
          ) : (
            column.deals.items.map((deal) => (
              <PipelineCard
                key={deal.id}
                deal={deal}
                stages={allStages}
                canMove={canMove}
                canReopen={canReopen}
                isCurrentStageClosed={column.stage.isClosed}
                onMoveToStage={onMoveToStage}
              />
            ))
          )}
        </SortableContext>

        {column.deals.pageInfo.hasNextPage && column.deals.pageInfo.endCursor ? (
          <Button
            variant="ghost"
            size="sm"
            disabled={loadingMore}
            onClick={() => onLoadMore(column.stage.id, column.deals.pageInfo.endCursor!)}
            className="w-full text-xs"
          >
            {loadingMore
              ? "Loading…"
              : `Load more (${column.dealCount - column.deals.items.length} remaining)`}
          </Button>
        ) : null}
      </div>
    </section>
  );
}
