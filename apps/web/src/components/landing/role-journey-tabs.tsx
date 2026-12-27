"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { useId, useRef, useState, type KeyboardEvent } from "react";
import { Badge, type BadgeVariant } from "../ui/badge";

export interface RoleJourneyItem {
  title: string;
  role: "ADMIN" | "MANAGER" | "REP";
  badgeVariant: BadgeVariant;
  summary: string;
  steps: readonly string[];
  email: string;
}

/**
 * Accessible tablist for Admin / Sales Manager / Sales Representative journeys.
 * Renders the first tab visibly during SSR and without JS.
 */
export function RoleJourneyTabs({ roles }: { roles: readonly RoleJourneyItem[] }) {
  const [activeIndex, setActiveIndex] = useState(0);
  const baseId = useId();
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const active = roles[activeIndex] ?? roles[0];
  if (!active) {
    return null;
  }

  const handleKeyDown = (e: KeyboardEvent<HTMLButtonElement>, idx: number) => {
    let next = idx;
    if (e.key === "ArrowRight") {
      next = (idx + 1) % roles.length;
    } else if (e.key === "ArrowLeft") {
      next = (idx - 1 + roles.length) % roles.length;
    } else if (e.key === "Home") {
      next = 0;
    } else if (e.key === "End") {
      next = roles.length - 1;
    } else {
      return;
    }
    e.preventDefault();
    setActiveIndex(next);
    tabRefs.current[next]?.focus();
  };

  return (
    <div className="mt-10 space-y-6">
      {/* Accessible Tablist with sliding active indicator */}
      <div
        role="tablist"
        aria-label="Workspace role journeys"
        className="relative grid grid-cols-1 gap-1.5 rounded-lg border border-border bg-muted/50 p-1.5 sm:grid-cols-3"
      >
        {roles.map((item, idx) => {
          const isSelected = idx === activeIndex;
          return (
            <button
              key={item.role}
              ref={(el) => {
                tabRefs.current[idx] = el;
              }}
              id={`${baseId}-tab-${item.role}`}
              type="button"
              role="tab"
              aria-selected={isSelected}
              aria-controls={`${baseId}-panel-${item.role}`}
              tabIndex={isSelected ? 0 : -1}
              onClick={() => setActiveIndex(idx)}
              onKeyDown={(e) => handleKeyDown(e, idx)}
              className={`relative flex items-center justify-center gap-2.5 rounded-md px-4 py-3 text-center text-sm font-semibold transition-[background-color,color,box-shadow] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 ${
                isSelected
                  ? "bg-card text-foreground shadow-sm"
                  : "text-muted-foreground hover:bg-card/60 hover:text-foreground"
              }`}
            >
              <span>{item.title}</span>
              <Badge variant={item.badgeVariant}>{item.role}</Badge>
            </button>
          );
        })}
      </div>

      {/* Active Tabpanel */}
      <div
        key={active.role}
        id={`${baseId}-panel-${active.role}`}
        role="tabpanel"
        aria-labelledby={`${baseId}-tab-${active.role}`}
        className="surface-card hero-enter rounded-lg border border-border bg-card p-6 sm:p-8"
      >
        <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
          <div className="min-w-0 space-y-4 lg:col-span-5">
            <div className="flex items-center gap-2.5">
              <h3 className="text-xl font-semibold text-foreground">{active.title}</h3>
              <Badge variant={active.badgeVariant}>{active.role}</Badge>
            </div>
            <p className="text-base leading-relaxed text-muted-foreground">{active.summary}</p>
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
              <p translate="no" className="text-sm font-medium text-muted-foreground">
                {active.email}
              </p>
              <div className="flex flex-wrap items-center gap-2.5">
                <Link
                  href="/login"
                  className="inline-flex h-10 items-center justify-center whitespace-nowrap rounded-md border border-border bg-background px-4 text-sm font-medium text-foreground transition-colors hover:border-primary/35 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                >
                  Open Quick Test Login
                </Link>
                <Link
                  href="/login"
                  className="group inline-flex h-10 items-center justify-center gap-2 whitespace-nowrap rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                >
                  <span>Test as {active.role}</span>
                  <ArrowRight
                    className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </Link>
              </div>
            </div>
          </div>

          <ol className="grid gap-4 sm:grid-cols-2 lg:col-span-7">
            {active.steps.map((step, stepIndex) => (
              <li
                key={step}
                className="flex gap-3 rounded-md border border-border bg-background p-4 text-base leading-relaxed text-muted-foreground"
              >
                <span className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold tabular-nums text-primary">
                  {stepIndex + 1}
                </span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </div>
  );
}
