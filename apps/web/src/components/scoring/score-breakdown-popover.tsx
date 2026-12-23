"use client";

import * as Popover from "@radix-ui/react-popover";
import { Check, Minus, X } from "lucide-react";
import { LeadScoreTier } from "../../graphql/generated";
import { Badge, type BadgeVariant } from "../ui";

interface BreakdownRuleItem {
  ruleId?: string;
  name: string;
  ruleType: string;
  points: number;
  matched: boolean;
  reason?: string;
}

interface ScoreBreakdownPayload {
  rawTotal?: number;
  clampedScore?: number;
  tier?: string;
  hotThreshold?: number;
  warmThreshold?: number;
  evaluatedAt?: string;
  rulesApplied?: BreakdownRuleItem[];
}

function tierBadgeVariant(tier: LeadScoreTier): BadgeVariant {
  if (tier === LeadScoreTier.Hot) return "destructive";
  if (tier === LeadScoreTier.Warm) return "warning";
  return "neutral";
}

function tierLabel(tier: LeadScoreTier): string {
  if (tier === LeadScoreTier.Hot) return "Hot";
  if (tier === LeadScoreTier.Warm) return "Warm";
  return "Cold";
}

function parseBreakdown(raw: unknown): ScoreBreakdownPayload | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const obj = raw as ScoreBreakdownPayload;
  if (!Array.isArray(obj.rulesApplied)) return null;
  return obj;
}

export interface ScoreBreakdownPopoverProps {
  score: number;
  scoreTier: LeadScoreTier;
  scoreBreakdownJson?: unknown;
}

/**
 * Keyboard-accessible Radix Popover showing deterministic lead score rule breakdown.
 * Reads directly from persisted `scoreBreakdownJson` with zero extra network fetches.
 */
export function ScoreBreakdownPopover({
  score,
  scoreTier,
  scoreBreakdownJson,
}: ScoreBreakdownPopoverProps) {
  const breakdown = parseBreakdown(scoreBreakdownJson);
  const matchedRules = breakdown?.rulesApplied?.filter((r) => r.matched) ?? [];
  const unmatchedRules = breakdown?.rulesApplied?.filter((r) => !r.matched) ?? [];

  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        <button
          type="button"
          aria-label={`Lead score ${score} (${tierLabel(scoreTier)}). Inspect score breakdown`}
          className="inline-flex items-center gap-1.5 rounded-md px-1 py-0.5 transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <span className="text-sm font-medium tabular-nums text-foreground">{score}</span>
          <Badge variant={tierBadgeVariant(scoreTier)}>{tierLabel(scoreTier)}</Badge>
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="start"
          sideOffset={6}
          className="z-50 w-80 rounded-lg border border-border bg-card p-4 text-card-foreground shadow-lg focus:outline-none"
        >
          <div className="flex items-start justify-between gap-2 border-b border-border pb-2.5">
            <div>
              <p className="text-sm font-semibold text-foreground">Lead Score Breakdown</p>
              {breakdown?.hotThreshold !== undefined && breakdown?.warmThreshold !== undefined ? (
                <p className="text-xs text-muted-foreground">
                  Hot ≥ {breakdown.hotThreshold} · Warm ≥ {breakdown.warmThreshold} · Cold &lt;{" "}
                  {breakdown.warmThreshold}
                </p>
              ) : null}
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-lg font-bold tabular-nums">{score}</span>
              <Badge variant={tierBadgeVariant(scoreTier)}>{tierLabel(scoreTier)}</Badge>
            </div>
          </div>

          {!breakdown ? (
            <p className="mt-3 text-xs text-muted-foreground">
              No automatic breakdown recorded yet. Scores are computed when rules are active or
              after running Recalculate All Leads.
            </p>
          ) : (
            <div className="mt-3 max-h-60 space-y-3 overflow-y-auto pr-1">
              {matchedRules.length > 0 ? (
                <div className="space-y-1.5">
                  <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                    Applied Rules
                  </p>
                  {matchedRules.map((rule, idx) => (
                    <div
                      key={rule.ruleId ?? `${rule.name}-${idx}`}
                      className="flex items-start justify-between gap-2 text-xs"
                    >
                      <div className="flex min-w-0 items-start gap-1.5">
                        <Check
                          className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success"
                          aria-hidden="true"
                        />
                        <div className="min-w-0">
                          <p className="truncate font-medium text-foreground">{rule.name}</p>
                          {rule.reason ? (
                            <p className="text-[11px] text-muted-foreground">{rule.reason}</p>
                          ) : null}
                        </div>
                      </div>
                      <span
                        className={`shrink-0 font-semibold tabular-nums ${
                          rule.points >= 0 ? "text-success" : "text-destructive"
                        }`}
                      >
                        {rule.points >= 0 ? `+${rule.points}` : rule.points}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">No active scoring rules matched.</p>
              )}

              {unmatchedRules.length > 0 ? (
                <div className="space-y-1.5 border-t border-border pt-2">
                  <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                    Not Matched
                  </p>
                  {unmatchedRules.slice(0, 6).map((rule, idx) => (
                    <div
                      key={rule.ruleId ?? `${rule.name}-un-${idx}`}
                      className="flex items-center justify-between gap-2 text-xs text-muted-foreground"
                    >
                      <span className="flex min-w-0 items-center gap-1.5 truncate">
                        <Minus className="h-3 w-3 shrink-0" aria-hidden="true" />
                        <span className="truncate">{rule.name}</span>
                      </span>
                      <span className="shrink-0 tabular-nums">
                        {rule.points >= 0 ? `+${rule.points}` : rule.points}
                      </span>
                    </div>
                  ))}
                </div>
              ) : null}

              {breakdown.rawTotal !== undefined && breakdown.rawTotal !== score ? (
                <p className="border-t border-border pt-2 text-[11px] text-muted-foreground">
                  Raw total {breakdown.rawTotal} clamped to {score} (range 0–100).
                </p>
              ) : null}
            </div>
          )}

          <Popover.Close
            aria-label="Close score breakdown"
            className="absolute right-2.5 top-2.5 rounded p-1 text-muted-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </Popover.Close>
          <Popover.Arrow className="fill-card" />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
