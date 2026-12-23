import { Card, CardContent } from "../ui";

export interface AnalyticsKpiCardProps {
  label: string;
  value: string;
  subtitle?: string;
  accent?: "default" | "primary" | "success" | "warning";
  loading?: boolean;
}

const ACCENT_CLASSES: Record<NonNullable<AnalyticsKpiCardProps["accent"]>, string> = {
  default: "text-foreground",
  primary: "text-primary",
  success: "text-emerald-700",
  warning: "text-amber-700",
};

export function AnalyticsKpiCard({
  label,
  value,
  subtitle,
  accent = "default",
  loading = false,
}: AnalyticsKpiCardProps) {
  return (
    <Card className="border-border/80 bg-card shadow-sm">
      <CardContent className="p-5">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          {label}
        </p>
        {loading ? (
          <div className="mt-2 h-8 w-32 animate-pulse rounded bg-muted" />
        ) : (
          <p
            className={`mt-1.5 text-2xl font-bold tracking-tight tabular-nums ${ACCENT_CLASSES[accent]}`}
          >
            {value}
          </p>
        )}
        {subtitle ? (
          <p className="mt-1 text-xs text-muted-foreground tabular-nums">{subtitle}</p>
        ) : null}
      </CardContent>
    </Card>
  );
}
