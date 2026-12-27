"use client";

import { useState } from "react";

interface StagePoint {
  stage: string;
  short: string;
  probability: number;
  x: number;
  y: number;
}

const STAGE_POINTS: readonly StagePoint[] = [
  { stage: "New", short: "New", probability: 10, x: 16, y: 92 },
  { stage: "Contacted", short: "Cont.", probability: 20, x: 68, y: 82 },
  { stage: "Qualified", short: "Qual.", probability: 40, x: 120, y: 64 },
  { stage: "Proposal", short: "Prop.", probability: 60, x: 172, y: 46 },
  { stage: "Negotiation", short: "Neg.", probability: 80, x: 224, y: 28 },
  { stage: "Closed Won", short: "Won", probability: 100, x: 276, y: 12 },
];

const LINE_PATH = "M 16 92 L 68 82 L 120 64 L 172 46 L 224 28 L 276 12";
const AREA_PATH = `${LINE_PATH} L 276 104 L 16 104 Z`;

/**
 * 6-point illustrative stage win-probability area/line chart with self-drawing path
 * and keyboard-accessible hover/focus tooltip.
 */
export function ForecastChart() {
  const [activeIndex, setActiveIndex] = useState<number>(4);
  const activePoint = STAGE_POINTS[activeIndex] ?? STAGE_POINTS[4];

  return (
    <div className="mt-4 rounded-md border border-border bg-background/70 p-3.5">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-medium text-muted-foreground">Stage Win-Probability Curve</span>
        {activePoint ? (
          <span
            aria-live="polite"
            className="rounded bg-primary/10 px-2 py-0.5 font-semibold text-primary tabular-nums"
          >
            {activePoint.stage}: {activePoint.probability}% win prob.
          </span>
        ) : null}
      </div>

      <svg
        viewBox="0 0 292 112"
        className="h-28 w-full"
        role="img"
        aria-label="Six-stage weighted forecast progression from New 10% to Closed Won 100%"
      >
        <defs>
          <linearGradient id="forecastAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity="0.22" />
            <stop offset="100%" stopColor="hsl(var(--primary))" stopOpacity="0.01" />
          </linearGradient>
        </defs>

        {/* Horizontal guide lines */}
        <line x1="16" y1="28" x2="276" y2="28" stroke="hsl(var(--border))" strokeDasharray="3 3" />
        <line x1="16" y1="64" x2="276" y2="64" stroke="hsl(var(--border))" strokeDasharray="3 3" />
        <line x1="16" y1="104" x2="276" y2="104" stroke="hsl(var(--border))" />

        {/* Active stage vertical marker */}
        {activePoint ? (
          <line
            x1={activePoint.x}
            y1={activePoint.y}
            x2={activePoint.x}
            y2="104"
            stroke="hsl(var(--primary) / 0.35)"
            strokeDasharray="2 2"
          />
        ) : null}

        {/* Gradient area */}
        <path d={AREA_PATH} fill="url(#forecastAreaGrad)" />

        {/* Self-drawing line */}
        <path
          d={LINE_PATH}
          fill="none"
          stroke="hsl(var(--primary))"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="svg-draw-path"
        />

        {/* Data points */}
        {STAGE_POINTS.map((pt, idx) => {
          const isActive = idx === activeIndex;
          return (
            <g key={pt.stage}>
              {isActive ? (
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={8}
                  fill={idx === 5 ? "hsl(var(--success) / 0.2)" : "hsl(var(--primary) / 0.2)"}
                />
              ) : null}
              <circle
                cx={pt.x}
                cy={pt.y}
                r={isActive ? 5 : 3.5}
                fill={idx === 5 ? "hsl(var(--success))" : "hsl(var(--primary))"}
                stroke="hsl(var(--card))"
                strokeWidth="1.5"
              />
            </g>
          );
        })}
      </svg>

      {/* Keyboard-accessible stage markers */}
      <div className="mt-2 grid grid-cols-3 gap-1.5 sm:grid-cols-6">
        {STAGE_POINTS.map((pt, idx) => {
          const isActive = idx === activeIndex;
          return (
            <button
              key={pt.stage}
              type="button"
              onMouseEnter={() => setActiveIndex(idx)}
              onFocus={() => setActiveIndex(idx)}
              onClick={() => setActiveIndex(idx)}
              aria-label={`${pt.stage}: ${pt.probability}% win probability`}
              aria-pressed={isActive}
              className={`rounded border px-1.5 py-1.5 text-center text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                isActive
                  ? "border-primary bg-primary font-semibold text-primary-foreground shadow-sm"
                  : "border-border bg-card font-medium text-muted-foreground hover:border-primary/40 hover:bg-muted hover:text-foreground"
              }`}
            >
              {pt.short}
            </button>
          );
        })}
      </div>
    </div>
  );
}
