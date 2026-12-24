"use client";

import { GitBranch, ShieldCheck } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";

/**
 * Pauses hero ambient CSS animations when #hero is off-screen or the browser tab is hidden.
 */
export function HeroAmbientController() {
  useEffect(() => {
    const hero = document.getElementById("hero");
    if (!hero) {
      return;
    }

    let inView = true;

    const syncState = () => {
      const shouldPause = !inView || document.hidden;
      if (shouldPause) {
        hero.setAttribute("data-ambient-paused", "true");
      } else {
        hero.removeAttribute("data-ambient-paused");
      }
    };

    const observer = new IntersectionObserver(
      (entries) => {
        inView = entries.some((entry) => entry.isIntersecting);
        syncState();
      },
      { threshold: 0.01 },
    );

    observer.observe(hero);
    document.addEventListener("visibilitychange", syncState);

    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", syncState);
    };
  }, []);

  return null;
}

/**
 * Wraps the hero WorkspacePreview with pointer-driven 3D tilt (fine pointers only)
 * and two subtle floating status chips.
 */
export function HeroPreviewStage({ children }: { children: ReactNode }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });
  const canTiltRef = useRef(false);

  useEffect(() => {
    const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    canTiltRef.current = finePointer && !reducedMotion;
  }, []);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!canTiltRef.current || !containerRef.current) {
      return;
    }
    const rect = containerRef.current.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({
      rx: Number((-py * 4).toFixed(2)),
      ry: Number((px * 5).toFixed(2)),
    });
  };

  const handlePointerLeave = () => {
    if (canTiltRef.current) {
      setTilt({ rx: 0, ry: 0 });
    }
  };

  return (
    <div
      ref={containerRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className="relative"
    >
      <div
        style={{
          transform: `perspective(1100px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
          transition: "transform 220ms cubic-bezier(0.16, 1, 0.3, 1)",
        }}
      >
        {children}
      </div>

      {/* Subtle floating chips (desktop only, paused when offscreen/hidden/reduced motion) */}
      <div
        aria-hidden="true"
        className="hero-chip-float pointer-events-none absolute -left-3 -top-3 hidden items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1 text-xs font-medium text-foreground shadow-md xl:inline-flex"
      >
        <GitBranch className="h-3.5 w-3.5 text-primary" />
        <span>Round-Robin Active</span>
      </div>

      <div
        aria-hidden="true"
        className="hero-chip-float-delayed pointer-events-none absolute -bottom-3 right-4 hidden items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1 text-xs font-medium text-foreground shadow-md xl:inline-flex"
      >
        <ShieldCheck className="h-3.5 w-3.5 text-success" />
        <span>Deduplication On</span>
      </div>
    </div>
  );
}
