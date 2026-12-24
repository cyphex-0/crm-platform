"use client";

import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Badge } from "../ui/badge";
import { CountUp } from "./count-up";

const RADIUS = 26;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

/**
 * One-shot Lead Score SVG ring gauge + At Risk -> Cleared transition for Section 9.
 * Renders final state (score 85, Hot, On Track) for SSR, no-JS, and reduced motion.
 */
export function ScoreGaugeDemo() {
  const ref = useRef<HTMLDivElement>(null);
  const [score, setScore] = useState(85);
  const [tier, setTier] = useState<"Warm" | "Hot">("Hot");
  const [dealAtRisk, setDealAtRisk] = useState(false);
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
      setScore(35);
      setTier("Warm");
      setDealAtRisk(true);

      timers.push(window.setTimeout(() => setScore(55), 220));
      timers.push(
        window.setTimeout(() => {
          setScore(85);
          setTier("Hot");
        }, 480),
      );
      timers.push(window.setTimeout(() => setDealAtRisk(false), 900));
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

  const strokeDashoffset = CIRCUMFERENCE * (1 - score / 100);

  return (
    <div ref={ref} className="space-y-3 rounded-md border border-border bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold text-foreground">
          Rule-Based Scoring &amp; Tiers
        </span>
        <span className="text-xs font-medium text-muted-foreground">Illustrative example</span>
      </div>

      <div className="flex flex-wrap items-center gap-4">
        {/* SVG circular score gauge */}
        <div className="relative flex h-16 w-16 shrink-0 items-center justify-center">
          <svg viewBox="0 0 64 64" className="h-16 w-16 -rotate-90" aria-hidden="true">
            <circle
              cx="32"
              cy="32"
              r={RADIUS}
              fill="none"
              stroke="hsl(var(--muted))"
              strokeWidth="5"
            />
            <circle
              cx="32"
              cy="32"
              r={RADIUS}
              fill="none"
              stroke="hsl(var(--primary))"
              strokeWidth="5"
              strokeLinecap="round"
              strokeDasharray={CIRCUMFERENCE}
              strokeDashoffset={strokeDashoffset}
              className="transition-[stroke-dashoffset] duration-500 ease-out"
            />
          </svg>
          <span className="absolute text-sm font-bold tabular-nums text-foreground">{score}</span>
        </div>

        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={tier === "Hot" ? "primary" : "warning"}>{tier}</Badge>
            <span className="text-xs text-muted-foreground">
              75+ Hot · 40–74 Warm · &lt;40 Cold
            </span>
          </div>
          <div className="flex items-center gap-1.5 text-xs">
            {dealAtRisk ? (
              <>
                <AlertTriangle className="h-3.5 w-3.5 text-warning" aria-hidden="true" />
                <span className="font-medium text-warning">At Risk · 7d inactive</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="h-3.5 w-3.5 text-success" aria-hidden="true" />
                <span className="font-medium text-success">On Track · Activity logged</span>
              </>
            )}
          </div>
        </div>
      </div>

      <ul className="divide-y divide-border text-xs">
        {[
          { rule: "Email, phone & company provided", points: 40 },
          { rule: "Referral source", points: 20 },
          { rule: "Active conversation (2+ activities)", points: 25 },
        ].map((item) => (
          <li key={item.rule} className="flex items-center justify-between py-1.5">
            <span className="text-muted-foreground">{item.rule}</span>
            <span className="font-semibold text-primary">
              <CountUp value={item.points} prefix="+" durationMs={550} />
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
