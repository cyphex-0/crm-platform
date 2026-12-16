import type { ReactNode } from "react";
import { cn } from "./utils";

export type BadgeVariant = "neutral" | "primary" | "success" | "warning" | "destructive";

const BADGE_CLASSES: Record<BadgeVariant, string> = {
  neutral: "border-border bg-muted text-muted-foreground",
  primary: "border-primary/25 bg-primary/10 text-primary",
  success: "border-success/30 bg-success/10 text-success",
  warning: "border-warning/30 bg-warning/10 text-warning",
  destructive: "border-destructive/30 bg-destructive/10 text-destructive",
};

export function Badge({
  variant = "neutral",
  className,
  children,
}: {
  variant?: BadgeVariant;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium",
        BADGE_CLASSES[variant],
        className,
      )}
    >
      {children}
    </span>
  );
}
