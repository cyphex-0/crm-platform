"use client";

export interface ErrorFallbackProps {
  title?: string;
  message: string;
  onRetry?: () => void;
}

export function ErrorFallback({
  title = "Something went wrong",
  message,
  onRetry,
}: ErrorFallbackProps) {
  return (
    <div
      role="alert"
      className="rounded-lg border border-destructive/40 bg-card p-6 text-card-foreground"
    >
      <h3 className="text-base font-semibold text-destructive">{title}</h3>
      <p className="mt-1 text-sm text-muted-foreground">{message}</p>
      {onRetry ? (
        <button
          type="button"
          onClick={onRetry}
          className="mt-4 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90 focus:outline-none focus:ring-2 focus:ring-primary"
        >
          Retry
        </button>
      ) : null}
    </div>
  );
}
