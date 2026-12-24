"use client";

import { Building2, Handshake, Search, User } from "lucide-react";
import { useEffect, useRef, useState } from "react";

const RESULTS = [
  { type: "Company", label: "Apex Textiles Ltd", icon: Building2 },
  { type: "Contact", label: "Nadia Rahman · Apex Textiles", icon: User },
  { type: "Deal", label: "Warehouse Suite · Apex Textiles", icon: Handshake },
] as const;

/**
 * Compact one-shot Ctrl+K Command Palette demo for Section 6.
 * Renders final state ("apex" + 3 results) during SSR, without JS, and under reduced motion.
 */
export function CommandPaletteDemo() {
  const ref = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("apex");
  const [showResults, setShowResults] = useState(true);
  const [activityLabel, setActivityLabel] = useState("Just now");
  const playedRef = useRef(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || playedRef.current) {
      return;
    }

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }

    const timers: number[] = [];

    const play = () => {
      if (playedRef.current) {
        return;
      }
      playedRef.current = true;
      setQuery("a");
      setShowResults(false);
      setActivityLabel("2m ago");

      const steps = ["ap", "ape", "apex"];
      steps.forEach((word, i) => {
        timers.push(
          window.setTimeout(
            () => {
              setQuery(word);
              if (i === steps.length - 1) {
                setShowResults(true);
              }
            },
            (i + 1) * 140,
          ),
        );
      });

      timers.push(window.setTimeout(() => setActivityLabel("Just now"), 720));
    };

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          observer.disconnect();
          play();
        }
      },
      { threshold: 0.25 },
    );

    observer.observe(el);

    return () => {
      observer.disconnect();
      for (const id of timers) {
        window.clearTimeout(id);
      }
    };
  }, []);

  return (
    <div
      ref={ref}
      aria-label="Illustrative example of Ctrl+K global command search"
      className="surface-card mb-4 overflow-hidden rounded-lg border border-border bg-card"
    >
      <div className="flex items-center justify-between gap-2 border-b border-border bg-muted/35 px-3.5 py-2 text-xs">
        <div className="flex items-center gap-2 font-medium text-foreground">
          <Search className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
          <span translate="no">{query}</span>
        </div>
        <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
          <span>Last activity: {activityLabel}</span>
          <kbd className="rounded border border-border bg-card px-1.5 py-0.5 font-sans text-[10px]">
            Ctrl+K
          </kbd>
        </div>
      </div>

      <ul
        className={`divide-y divide-border text-xs transition-opacity duration-200 ${
          showResults ? "opacity-100" : "opacity-40"
        }`}
      >
        {RESULTS.map((item, idx) => {
          const Icon = item.icon;
          return (
            <li
              key={item.label}
              className={`flex items-center justify-between px-3.5 py-2 ${
                idx === 0
                  ? "bg-primary/[0.06] font-medium text-foreground"
                  : "text-muted-foreground"
              }`}
            >
              <span className="inline-flex items-center gap-2">
                <Icon className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                <span>{item.label}</span>
              </span>
              <span className="text-[11px]">{item.type}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
