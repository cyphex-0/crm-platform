"use client";

import { FolderKanban } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Badge } from "../ui/badge";

interface StageCol {
  stage: string;
  dotClass: string;
  cards: Array<{
    title: string;
    meta: string;
    badge?: { label: string; variant: "warning" | "success" };
  }>;
}

const PIPELINE_COLUMNS: readonly StageCol[] = [
  {
    stage: "New",
    dotClass: "bg-muted-foreground",
    cards: [{ title: "Retail POS Inquiry", meta: "10% win prob." }],
  },
  {
    stage: "Contacted",
    dotClass: "bg-primary/70",
    cards: [{ title: "Logistics Portal", meta: "20% win prob." }],
  },
  {
    stage: "Qualified",
    dotClass: "bg-primary",
    cards: [{ title: "ERP Rollout", meta: "40% win prob." }],
  },
  {
    stage: "Proposal",
    dotClass: "bg-warning",
    cards: [
      {
        title: "Annual Retainer",
        meta: "Quote sent",
        badge: { label: "At Risk", variant: "warning" },
      },
    ],
  },
  {
    stage: "Negotiation",
    dotClass: "bg-primary",
    cards: [{ title: "Cloud Migration", meta: "80% win prob." }],
  },
  {
    stage: "Closed Won",
    dotClass: "bg-success",
    cards: [
      {
        title: "Warehouse Suite",
        meta: "Reason logged",
        badge: { label: "Active Customer", variant: "success" },
      },
    ],
  },
  {
    stage: "Closed Lost",
    dotClass: "bg-destructive",
    cards: [{ title: "Legacy Upgrade", meta: "Budget Freeze" }],
  },
];

/**
 * Scroll-scrubbed 7-stage Kanban pipeline story (passive IntersectionObserver + rAF).
 * Defaults to the settled Closed Won state for SSR, no-JS, and prefers-reduced-motion.
 */
export function PipelineStoryBoard() {
  const containerRef = useRef<HTMLElement>(null);
  const [progress, setProgress] = useState<number>(1);
  const [wonPulse, setWonPulse] = useState(false);
  const prevWonRef = useRef(true);
  const wonPulseTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) {
      return;
    }

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setProgress(1);
      return;
    }

    let inView = false;
    let rafId = 0;

    const updateProgress = () => {
      rafId = 0;
      if (!el) {
        return;
      }
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight || 900;
      // Map viewport entry (bottom -> top-third) to 0..1 without trapping scroll.
      const raw = (vh * 0.88 - rect.top) / (vh * 0.52);
      const clamped = Math.min(1, Math.max(0, raw));
      setProgress(clamped);

      const isWon = clamped >= 0.78;
      if (isWon && !prevWonRef.current) {
        setWonPulse(true);
        if (wonPulseTimerRef.current !== null) {
          window.clearTimeout(wonPulseTimerRef.current);
        }
        wonPulseTimerRef.current = window.setTimeout(() => {
          wonPulseTimerRef.current = null;
          setWonPulse(false);
        }, 650);
      }
      prevWonRef.current = isWon;
    };

    const onScroll = () => {
      if (inView && rafId === 0) {
        rafId = window.requestAnimationFrame(updateProgress);
      }
    };

    const observer = new IntersectionObserver(
      (entries) => {
        inView = entries.some((entry) => entry.isIntersecting);
        if (inView) {
          updateProgress();
        }
      },
      { threshold: 0.01 },
    );

    observer.observe(el);
    updateProgress();
    window.addEventListener("scroll", onScroll, { passive: true });

    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", onScroll);
      if (rafId !== 0) {
        window.cancelAnimationFrame(rafId);
      }
      if (wonPulseTimerRef.current !== null) {
        window.clearTimeout(wonPulseTimerRef.current);
        wonPulseTimerRef.current = null;
      }
    };
  }, []);

  // Map 0..1 progress to stage index 0..5 (New -> Closed Won)
  const activeCol = Math.min(5, Math.floor(progress * 5.99));

  return (
    <figure
      ref={containerRef}
      aria-label="Illustrative example of seven-stage Kanban sales pipeline"
      className="surface-elevated overflow-hidden rounded-lg border border-border bg-card"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-muted/40 px-4 py-2.5">
        <div className="flex items-center gap-2">
          <FolderKanban className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
          <span className="text-xs font-semibold text-foreground">
            7-Stage Sales Pipeline Board
          </span>
        </div>
        <span className="text-xs font-medium text-muted-foreground">
          Illustrative example · Scroll-linked progression
        </span>
      </div>

      {/* Thin scroll-scrubbed stage progress bar */}
      <div aria-hidden="true" className="h-1 w-full bg-muted/50">
        <div
          className="h-full w-full origin-left bg-primary transition-transform duration-75 ease-out"
          style={{ transform: `scaleX(${Math.max(0.08, progress)})` }}
        />
      </div>

      <div className="overflow-x-auto p-4">
        <div className="grid min-w-[880px] grid-cols-7 gap-2.5">
          {PIPELINE_COLUMNS.map((col, colIndex) => {
            const isActiveStage = activeCol === colIndex;
            const isWonStage = colIndex === 5;
            return (
              <div
                key={col.stage}
                className={`flex flex-col rounded-md border p-2.5 transition-[border-color,background-color,box-shadow] duration-200 ${
                  isActiveStage
                    ? isWonStage
                      ? "border-success/60 bg-success/[0.04] shadow-sm"
                      : "border-primary/50 bg-primary/[0.03] shadow-sm"
                    : "border-border bg-background"
                } ${isWonStage && wonPulse ? "ring-2 ring-success/35" : ""}`}
              >
                <div className="flex items-center gap-1.5">
                  <span
                    className={`h-2 w-2 shrink-0 rounded-full ${col.dotClass}`}
                    aria-hidden="true"
                  />
                  <span className="truncate text-xs font-semibold text-foreground">
                    {col.stage}
                  </span>
                </div>
                <div className="mt-2 space-y-2">
                  {col.cards.map((card) => (
                    <div
                      key={card.title}
                      className="space-y-1 rounded border border-border bg-card p-2 shadow-sm"
                    >
                      <p className="text-xs font-medium leading-snug text-foreground">
                        {card.title}
                      </p>
                      <p className="text-xs text-muted-foreground">{card.meta}</p>
                      {card.badge ? (
                        <Badge
                          variant={card.badge.variant}
                          className={`px-1.5 py-0.5 text-xs transition-opacity duration-200 ${
                            isWonStage && activeCol < 5 ? "opacity-0" : "opacity-100"
                          }`}
                        >
                          {card.badge.label}
                        </Badge>
                      ) : null}
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </figure>
  );
}
