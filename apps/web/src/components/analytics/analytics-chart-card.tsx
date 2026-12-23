import type { ReactNode } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, EmptyState } from "../ui";

export interface AnalyticsChartCardProps {
  title: string;
  description?: string;
  loading?: boolean;
  isEmpty?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
  errorMessage?: string | null;
  children: ReactNode;
  className?: string;
  accessibleSummary?: ReactNode;
}

export function AnalyticsChartCard({
  title,
  description,
  loading = false,
  isEmpty = false,
  emptyTitle = "No data in selected range",
  emptyDescription = "Adjust the date range or filters to inspect metrics.",
  errorMessage,
  children,
  className = "",
  accessibleSummary,
}: AnalyticsChartCardProps) {
  return (
    <Card className={`flex flex-col border-border/80 bg-card shadow-sm ${className}`}>
      <CardHeader className="pb-3">
        <CardTitle className="text-base font-semibold tracking-tight text-foreground">
          {title}
        </CardTitle>
        {description ? <CardDescription>{description}</CardDescription> : null}
      </CardHeader>
      <CardContent className="flex flex-1 flex-col justify-center">
        {loading ? (
          <div className="h-64 w-full animate-pulse rounded-md bg-muted" />
        ) : errorMessage ? (
          <EmptyState title="Unable to load chart" description={errorMessage} />
        ) : isEmpty ? (
          <EmptyState title={emptyTitle} description={emptyDescription} />
        ) : (
          <>
            {children}
            {accessibleSummary ? <div className="sr-only">{accessibleSummary}</div> : null}
          </>
        )}
      </CardContent>
    </Card>
  );
}
