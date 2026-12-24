"use client";

import { useEffect, useRef, type ReactNode } from "react";

/**
 * Single pointer-move listener for a grid of `.spotlight-card` children.
 * Disabled automatically on touch/coarse-pointer devices and reduced motion.
 */
export function SpotlightGrid({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  const gridRef = useRef<HTMLDivElement>(null);
  const enabledRef = useRef(false);
  const activeCardRef = useRef<HTMLElement | null>(null);
  const rafRef = useRef(0);

  useEffect(() => {
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    enabledRef.current = fine && !reduced;

    return () => {
      if (rafRef.current !== 0) {
        window.cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!enabledRef.current) {
      return;
    }

    const target =
      (e.target as HTMLElement | null)?.closest<HTMLElement>(".spotlight-card") ?? null;
    const clientX = e.clientX;
    const clientY = e.clientY;

    if (rafRef.current !== 0) {
      window.cancelAnimationFrame(rafRef.current);
    }

    rafRef.current = window.requestAnimationFrame(() => {
      rafRef.current = 0;
      if (activeCardRef.current && activeCardRef.current !== target) {
        activeCardRef.current.removeAttribute("data-spot-active");
      }
      activeCardRef.current = target;
      if (target) {
        const rect = target.getBoundingClientRect();
        target.style.setProperty("--spot-x", `${Math.round(clientX - rect.left)}px`);
        target.style.setProperty("--spot-y", `${Math.round(clientY - rect.top)}px`);
        target.setAttribute("data-spot-active", "true");
      }
    });
  };

  const handlePointerLeave = () => {
    if (activeCardRef.current) {
      activeCardRef.current.removeAttribute("data-spot-active");
      activeCardRef.current = null;
    }
  };

  return (
    <div
      ref={gridRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className={className}
    >
      {children}
    </div>
  );
}
