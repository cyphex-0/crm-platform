"use client";

import { Lock, ShieldAlert, ShieldCheck } from "lucide-react";
import { useEffect, useRef, useState } from "react";

/**
 * Calm dark-surface diagram illustrating strict tenant boundary enforcement.
 * Pauses animation when offscreen, when tab is hidden, or under prefers-reduced-motion.
 */
export function TenantIsolationVisual() {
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
      aria-label="Illustrative example of workspace tenant isolation blocking cross-tenant requests"
      className="mt-6 rounded-lg border border-white/10 bg-white/[0.04] p-5 backdrop-blur-sm"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold uppercase tracking-wide text-slate-300">
          Tenant Boundary Enforcement
        </span>
        <span className="text-xs font-medium text-slate-400">Illustrative example</span>
      </div>

      <div className="grid items-center gap-4 sm:grid-cols-11">
        {/* Workspace A */}
        <div className="rounded-md border border-sky-400/25 bg-slate-900/80 p-3.5 sm:col-span-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-white">
            <Lock className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
            <span>Workspace A</span>
          </div>
          <ul className="mt-2 space-y-1 text-xs text-slate-300">
            <li>Leads &amp; Deals (Scoped)</li>
            <li>Files &amp; Audit Logs</li>
          </ul>
        </div>

        {/* Boundary Shield */}
        <div className="flex flex-col items-center justify-center gap-1.5 py-2 text-center sm:col-span-3">
          <div className="tenant-block-pulse inline-flex items-center gap-1.5 rounded-full border border-rose-400/40 bg-rose-500/15 px-3 py-1 text-xs font-medium text-rose-200">
            <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Cross-tenant blocked</span>
          </div>
          <span className="text-[11px] text-slate-400">403 / 404 isolation</span>
        </div>

        {/* Workspace B */}
        <div className="rounded-md border border-emerald-400/25 bg-slate-900/80 p-3.5 sm:col-span-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-white">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
            <span>Workspace B</span>
          </div>
          <ul className="mt-2 space-y-1 text-xs text-slate-300">
            <li>Leads &amp; Deals (Scoped)</li>
            <li>Files &amp; Audit Logs</li>
          </ul>
        </div>
      </div>
    </figure>
  );
}
