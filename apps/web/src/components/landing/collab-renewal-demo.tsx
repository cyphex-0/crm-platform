"use client";

import { AtSign, BellRing, MousePointer2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Badge } from "../ui/badge";

/**
 * One-shot Collaboration (@mention + presence) & Renewal Countdown (35 -> 30 days) for Section 11.
 * Renders final state during SSR, no-JS, and reduced motion.
 */
export function CollabRenewalDemo() {
  const ref = useRef<HTMLDivElement>(null);
  const [daysLeft, setDaysLeft] = useState(30);
  const [showToast, setShowToast] = useState(true);
  const [cursorMoved, setCursorMoved] = useState(true);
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
      setDaysLeft(35);
      setShowToast(false);
      setCursorMoved(false);

      [34, 33, 32, 31, 30].forEach((val, idx) => {
        timers.push(window.setTimeout(() => setDaysLeft(val), (idx + 1) * 90));
      });

      timers.push(window.setTimeout(() => setCursorMoved(true), 240));
      timers.push(window.setTimeout(() => setShowToast(true), 520));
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
    <div ref={ref} className="space-y-3 rounded-md border border-border bg-background p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <BellRing className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
          <span className="text-xs font-semibold text-foreground">
            Renewal &amp; Deal Collaboration
          </span>
        </div>
        <span className="text-xs font-medium text-muted-foreground">Illustrative example</span>
      </div>

      {/* Presence + @mention note */}
      <div className="relative flex flex-wrap items-center justify-between gap-2 rounded border border-border bg-card px-3 py-2 text-xs">
        <div className="flex items-center gap-2">
          <div className="flex -space-x-1.5" aria-label="Two teammates viewing deal">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-card bg-primary text-xs font-semibold text-primary-foreground">
              NR
            </span>
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-card bg-success text-xs font-semibold text-primary-foreground">
              TH
            </span>
          </div>
          <span className="inline-flex items-center gap-1 text-muted-foreground">
            <AtSign className="h-3 w-3 text-primary" aria-hidden="true" />
            <span className="font-medium text-foreground">Manager</span>
            <span>review discount</span>
          </span>
        </div>

        <span
          className={`inline-flex items-center gap-1 rounded bg-primary/10 px-2 py-0.5 font-medium text-primary transition-[opacity,transform] duration-300 ${
            showToast ? "translate-y-0 opacity-100" : "translate-y-1 opacity-0"
          }`}
        >
          Notification sent
        </span>

        <MousePointer2
          aria-hidden="true"
          className={`pointer-events-none absolute bottom-0.5 left-16 h-3.5 w-3.5 text-primary transition-transform duration-500 ease-out ${
            cursorMoved ? "translate-x-5 translate-y-0" : "translate-x-0 translate-y-1"
          }`}
        />
      </div>

      {/* Renewal countdown */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div>
          <p className="font-medium text-foreground">Apex Textiles Ltd · Active Customer</p>
          <p className="text-muted-foreground">
            Annual retainer expires in{" "}
            <strong className="tabular-nums text-foreground">{daysLeft} days</strong>
          </p>
        </div>
        <Badge variant="success">Create Renewal Deal</Badge>
      </div>
    </div>
  );
}
