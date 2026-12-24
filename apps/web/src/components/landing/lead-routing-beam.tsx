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
 * Pauses automatically when offscreen, when tab is hidden, or under prefers-reduced-motion.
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
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Capture → Deduplicate → Round-Robin Flow
        </span>
        <span className="text-xs font-medium text-muted-foreground">Illustrative example</span>
      </div>

      <div className="relative grid items-center gap-6 md:grid-cols-12">
        {/* Left: 4 source nodes */}
        <ul className="relative z-10 grid grid-cols-2 gap-2.5 md:col-span-4 md:grid-cols-1">
          {SOURCES.map((src) => {
            const Icon = src.icon;
            return (
              <li
                key={src.label}
                className="flex items-center gap-2 rounded-md border border-border bg-card px-3 py-2 text-xs font-medium text-foreground shadow-sm"
              >
                <Icon className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                <span className="truncate">{src.label}</span>
              </li>
            );
          })}
        </ul>

        {/* Center: BizPilot Dedupe & Routing Hub */}
        <div className="relative z-10 flex flex-col items-center justify-center gap-2 md:col-span-4">
          <div className="flex flex-col items-center gap-1.5 rounded-lg border border-primary/40 bg-card px-4 py-3 text-center shadow-sm">
            <span className="text-xs font-semibold text-foreground" translate="no">
              BizPilot Routing Hub
            </span>
            <Badge variant="primary" className="gap-1">
              <GitMerge className="h-3 w-3" aria-hidden="true" />
              <span>Duplicate merged</span>
            </Badge>
          </div>
        </div>

        {/* Right: 3 Round-Robin Rep Avatars */}
        <ul className="relative z-10 grid grid-cols-3 gap-2.5 md:col-span-4 md:grid-cols-1">
          {REPS.map((rep) => (
            <li
              key={rep}
              className="flex items-center justify-between gap-2 rounded-md border border-border bg-card px-3 py-2 text-xs font-medium text-foreground shadow-sm"
            >
              <span className="inline-flex items-center gap-2">
                <UserCheck className="h-3.5 w-3.5 shrink-0 text-success" aria-hidden="true" />
                <span>{rep}</span>
              </span>
              <span className="hidden text-[11px] text-muted-foreground sm:inline">Assigned</span>
            </li>
          ))}
        </ul>

        {/* Desktop SVG connecting beams */}
        <svg
          aria-hidden="true"
          viewBox="0 0 600 180"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 hidden h-full w-full md:block"
        >
          {/* Sources -> Hub */}
          <path
            d="M 190 22 C 245 22, 245 90, 290 90"
            stroke="hsl(var(--border))"
            strokeWidth="1.5"
            fill="none"
          />
          <path
            d="M 190 68 C 245 68, 245 90, 290 90"
            stroke="hsl(var(--border))"
            strokeWidth="1.5"
            fill="none"
          />
          <path
            d="M 190 112 C 245 112, 245 90, 290 90"
            stroke="hsl(var(--border))"
            strokeWidth="1.5"
            fill="none"
          />
          <path
            d="M 190 158 C 245 158, 245 90, 290 90"
            stroke="hsl(var(--border))"
            strokeWidth="1.5"
            fill="none"
          />

          <path
            d="M 190 22 C 245 22, 245 90, 290 90"
            stroke="hsl(var(--primary))"
            strokeWidth="2"
            fill="none"
            className="beam-flow"
          />
          <path
            d="M 190 112 C 245 112, 245 90, 290 90"
            stroke="hsl(var(--primary))"
            strokeWidth="2"
            fill="none"
            className="beam-flow"
            style={{ animationDelay: "0.9s" }}
          />

          {/* Hub -> Reps */}
          <path
            d="M 310 90 C 355 90, 355 32, 410 32"
            stroke="hsl(var(--border))"
            strokeWidth="1.5"
            fill="none"
          />
          <path d="M 310 90 L 410 90" stroke="hsl(var(--border))" strokeWidth="1.5" fill="none" />
          <path
            d="M 310 90 C 355 90, 355 148, 410 148"
            stroke="hsl(var(--border))"
            strokeWidth="1.5"
            fill="none"
          />

          <path
            d="M 310 90 C 355 90, 355 32, 410 32"
            stroke="hsl(var(--success))"
            strokeWidth="2"
            fill="none"
            className="beam-flow"
            style={{ animationDelay: "0.4s" }}
          />
          <path
            d="M 310 90 C 355 90, 355 148, 410 148"
            stroke="hsl(var(--success))"
            strokeWidth="2"
            fill="none"
            className="beam-flow"
            style={{ animationDelay: "1.4s" }}
          />
        </svg>
      </div>
    </figure>
  );
}
