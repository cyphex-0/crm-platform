import type { InputHTMLAttributes, SelectHTMLAttributes, TextareaHTMLAttributes } from "react";
import { cn } from "./utils";

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  hasError?: boolean;
}

export function Input({ hasError = false, className, ...props }: InputProps) {
  return (
    <input
      aria-invalid={hasError || undefined}
      className={cn(
        "h-9 w-full rounded-md border bg-card px-3 text-sm text-foreground placeholder:text-muted-foreground/70 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:bg-muted/60 disabled:opacity-70",
        hasError ? "border-destructive focus-visible:ring-destructive" : "border-border",
        className,
      )}
      {...props}
    />
  );
}

export interface SelectFieldProps extends SelectHTMLAttributes<HTMLSelectElement> {
  hasError?: boolean;
}

export function SelectField({ hasError = false, className, children, ...props }: SelectFieldProps) {
  return (
    <select
      aria-invalid={hasError || undefined}
      className={cn(
        "h-9 w-full rounded-md border bg-card px-3 text-sm text-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:bg-muted/60 disabled:opacity-70",
        hasError ? "border-destructive focus-visible:ring-destructive" : "border-border",
        className,
      )}
      {...props}
    >
      {children}
    </select>
  );
}

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  hasError?: boolean;
}

export function Textarea({ hasError = false, className, ...props }: TextareaProps) {
  return (
    <textarea
      aria-invalid={hasError || undefined}
      className={cn(
        "w-full rounded-md border bg-card px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground/70 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:bg-muted/60 disabled:opacity-70",
        hasError ? "border-destructive focus-visible:ring-destructive" : "border-border",
        className,
      )}
      {...props}
    />
  );
}
