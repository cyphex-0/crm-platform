"use client";

import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import {
  AlertTriangle,
  ArrowRightLeft,
  Building2,
  Calendar,
  GripVertical,
  UserRound,
} from "lucide-react";
import Link from "next/link";
import type { Phase4DealCardFieldsFragment } from "../../graphql/generated";
import { Badge } from "../ui";

export interface StageOption {
  id: string;
  name: string;
  color: string;
  isClosed: boolean;
  isWon: boolean;
}

interface PipelineCardProps {
  deal: Phase4DealCardFieldsFragment;
  stages: StageOption[];
  canMove: boolean;
  canReopen: boolean;
  isCurrentStageClosed: boolean;
  onMoveToStage: (deal: Phase4DealCardFieldsFragment, toStageId: string) => void;
  isOverlay?: boolean;
}

function formatMoney(amount: string, currency: string): string {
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

export function PipelineCard({
  deal,
  stages,
  canMove,
  canReopen,
  isCurrentStageClosed,
  onMoveToStage,
  isOverlay = false,
}: PipelineCardProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: deal.id,
    data: {
      type: "deal",
      deal,
      stageId: deal.stageId,
    },
    disabled: !canMove || isOverlay,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const movableTargets = stages.filter((s) => {
    if (s.id === deal.stageId) return false;
    if (isCurrentStageClosed && !s.isClosed && !canReopen) return false;
    return true;
  });

  return (
    <div
      ref={isOverlay ? undefined : setNodeRef}
      style={isOverlay ? undefined : style}
      data-testid={`deal-card-${deal.id}`}
      className={`group rounded-lg border border-border bg-card p-3 shadow-sm transition-shadow hover:shadow-md ${
        isDragging ? "select-none opacity-40" : ""
      } ${isOverlay ? "rotate-1 select-none shadow-xl ring-2 ring-primary/40" : ""}`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <Link
            href={`/deals/${deal.id}`}
            className="line-clamp-2 text-sm font-semibold text-foreground hover:text-primary focus-visible:outline-none focus-visible:underline"
          >
            {deal.title}
          </Link>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {canMove && movableTargets.length > 0 && !isOverlay ? (
            <DropdownMenu.Root>
              <DropdownMenu.Trigger asChild>
                <button
                  type="button"
                  aria-label={`Move ${deal.title} to another stage`}
                  className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  <ArrowRightLeft className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </DropdownMenu.Trigger>
              <DropdownMenu.Portal>
                <DropdownMenu.Content
                  align="end"
                  sideOffset={4}
                  className="z-50 min-w-44 rounded-md border border-border bg-card p-1 shadow-lg"
                >
                  <DropdownMenu.Label className="px-2 py-1 text-[11px] font-medium text-muted-foreground">
                    Move to stage
                  </DropdownMenu.Label>
                  {movableTargets.map((target) => (
                    <DropdownMenu.Item
                      key={target.id}
                      onSelect={() => onMoveToStage(deal, target.id)}
                      className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-xs text-foreground outline-none hover:bg-muted focus:bg-muted"
                    >
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: target.color }}
                        aria-hidden="true"
                      />
                      <span>{target.name}</span>
                    </DropdownMenu.Item>
                  ))}
                </DropdownMenu.Content>
              </DropdownMenu.Portal>
            </DropdownMenu.Root>
          ) : null}

          {canMove ? (
            <button
              type="button"
              aria-label={`Drag ${deal.title}`}
              {...attributes}
              {...listeners}
              className="cursor-grab touch-none rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary active:cursor-grabbing"
            >
              <GripVertical className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          ) : null}
        </div>
      </div>

      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm font-bold tabular-nums text-foreground">
          {formatMoney(deal.amount ?? deal.value, deal.currency)}
        </span>
        {deal.isAtRisk ? (
          <span title={deal.atRiskReason ?? "Stale deal risk detected"}>
            <Badge variant="destructive">
              <AlertTriangle className="mr-1 h-3 w-3" aria-hidden="true" />
              At Risk
            </Badge>
          </span>
        ) : null}
      </div>

      <div className="mt-2.5 space-y-1 text-xs text-muted-foreground">
        {deal.company ? (
          <div className="flex items-center gap-1.5 truncate">
            <Building2 className="h-3 w-3 shrink-0" aria-hidden="true" />
            <span className="truncate">{deal.company.name}</span>
          </div>
        ) : null}
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1 truncate">
            <UserRound className="h-3 w-3 shrink-0" aria-hidden="true" />
            <span className="truncate">{deal.owner?.fullName ?? "Unassigned"}</span>
          </span>
          {deal.expectedCloseDate ? (
            <span className="flex shrink-0 items-center gap-1">
              <Calendar className="h-3 w-3" aria-hidden="true" />
              {new Date(deal.expectedCloseDate).toLocaleDateString()}
            </span>
          ) : null}
        </div>
      </div>
    </div>
  );
}
