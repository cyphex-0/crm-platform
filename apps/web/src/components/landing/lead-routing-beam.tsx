"use client";

import { FileSpreadsheet, GitBranch, Globe, GitMerge, UserCheck, UsersRound } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Badge } from "../ui/badge";

const SOURCES = [
  { label: "Website form", icon: Globe },
  { label: "CSV import", icon: FileSpreadsheet },
  { label: "Manual entry", icon: UsersRound },
  { label: "Referral", icon: GitBranch },
] as const;

const REPS = ["Rep A", "Rep B", "Rep C"] as const;

/**
 * Animated SVG beam diagram explaining Lead Capture -> Deduplication -> Round-Robin Routing.
 * Uses at most 2 looping beam animations, paused when offscreen, hidden, or under reduced motion.
 */
export function LeadRoutingBeamDiagram() {
  const ref = useRef<HTMLElement>(null);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) {
      return;
    }

    let inView = true;
    const sync = () => setPaused(!inView || document.hidden);

    const observer = new IntersectionObserver(
      (entries) => {
        inView = entries.some((entry) => entry.isIntersecting);
        sync();
      },
      { threshold: 0.01 },
    );

    observer.observe(el);
    document.addEventListener("visibilitychange", sync);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", sync);
    };
  }, []);

  return (
    <figure
      ref={ref}
      data-ambient-paused={paused ? "true" : undefined}
      aria-label="Illustrative example of lead sources routing through deduplication to sales reps"
      className="surface-card relative mt-8 overflow-hidden rounded-lg border border-border bg-background p-5 sm:p-6"
    >
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Capture → Deduplicate → Round-Robin Flow
        </span>
        <span className="text-xs font-medium text-muted-foreground">Illustrative example</span>
      </div>

      <div className="relative grid min-h-[210px] items-center gap-6 md:grid-cols-12">
        {/* Left: 4 source nodes */}
        <ul className="relative z-10 grid grid-cols-2 gap-3 md:col-span-4 md:grid-cols-1">
          {SOURCES.map((src) => {
            const Icon = src.icon;
            return (
              <li
                key={src.label}
                className="flex items-center gap-2.5 rounded-md border border-border bg-card px-3.5 py-2.5 text-sm font-medium text-foreground shadow-sm"
              >
                <Icon className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                <span className="truncate">{src.label}</span>
              </li>
            );
          })}
        </ul>

        {/* Center: BizPilot Dedupe & Routing Hub */}
        <div className="relative z-10 flex flex-col items-center justify-center gap-2 md:col-span-4">
          <div className="flex flex-col items-center gap-2 rounded-lg border border-primary/45 bg-card px-5 py-4 text-center shadow-sm">
            <span className="text-sm font-semibold text-foreground" translate="no">
              BizPilot Routing Hub
            </span>
            <Badge variant="primary" className="gap-1">
              <GitMerge className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Duplicate merged</span>
            </Badge>
          </div>
        </div>

        {/* Right: 3 Round-Robin Rep Avatars */}
        <ul className="relative z-10 grid grid-cols-3 gap-3 md:col-span-4 md:grid-cols-1">
          {REPS.map((rep) => (
            <li
              key={rep}
              className="flex items-center justify-between gap-2 rounded-md border border-border bg-card px-3.5 py-3 text-sm font-medium text-foreground shadow-sm"
            >
              <span className="inline-flex items-center gap-2">
                <UserCheck className="h-4 w-4 shrink-0 text-success" aria-hidden="true" />
                <span>{rep}</span>
              </span>
              <span className="hidden text-xs text-muted-foreground sm:inline">Assigned</span>
            </li>
          ))}
        </ul>

        {/* Desktop SVG connecting beams (strictly 2 active looping beams) */}
        <svg
          aria-hidden="true"
          viewBox="0 0 600 200"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 hidden h-full w-full md:block"
        >
          {/* Base tracks */}
          <path
            d="M 190 24 C 245 24, 245 100, 290 100"
            stroke="hsl(var(--border))"
            strokeWidth="2"
            fill="none"
          />
          <path
            d="M 190 74 C 245 74, 245 100, 290 100"
            stroke="hsl(var(--border))"
            strokeWidth="2"
            fill="none"
          />
          <path
            d="M 190 126 C 245 126, 245 100, 290 100"
            stroke="hsl(var(--border))"
            strokeWidth="2"
            fill="none"
          />
          <path
            d="M 190 176 C 245 176, 245 100, 290 100"
            stroke="hsl(var(--border))"
            strokeWidth="2"
            fill="none"
          />

          <path
            d="M 310 100 C 355 100, 355 34, 410 34"
            stroke="hsl(var(--border))"
            strokeWidth="2"
            fill="none"
          />
          <path d="M 310 100 L 410 100" stroke="hsl(var(--border))" strokeWidth="2" fill="none" />
          <path
            d="M 310 100 C 355 100, 355 166, 410 166"
            stroke="hsl(var(--border))"
            strokeWidth="2"
            fill="none"
          />

          {/* 2 high-visibility animated beams */}
          <path
            d="M 190 24 C 245 24, 245 100, 290 100"
            stroke="hsl(var(--primary))"
            strokeWidth="2.75"
            fill="none"
            className="beam-flow"
          />
          <path
            d="M 310 100 C 355 100, 355 166, 410 166"
            stroke="hsl(var(--success))"
            strokeWidth="2.75"
            fill="none"
            className="beam-flow"
            style={{ animationDelay: "0.7s" }}
          />
        </svg>
      </div>
    </figure>
  );
}
