"use client";

import { Eye, EyeOff } from "lucide-react";
import {
  useState,
  type InputHTMLAttributes,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";
import { cn } from "./utils";

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  hasError?: boolean;
}

export function Input({ hasError = false, className, type, disabled, ...props }: InputProps) {
  const [passwordVisible, setPasswordVisible] = useState(false);
  const isPassword = type === "password";

  const inputElement = (
    <input
      type={isPassword ? (passwordVisible ? "text" : "password") : type}
      disabled={disabled}
      aria-invalid={hasError || undefined}
      className={cn(
        "h-9 w-full rounded-md border bg-card px-3 text-sm text-foreground placeholder:text-muted-foreground/70 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:bg-muted/60 disabled:opacity-70",
        isPassword && "pr-9 [&::-ms-clear]:hidden [&::-ms-reveal]:hidden",
        hasError ? "border-destructive focus-visible:ring-destructive" : "border-border",
        className,
      )}
      {...props}
    />
  );

  if (!isPassword) {
    return inputElement;
  }

  return (
    <div className="relative w-full">
      {inputElement}
      <button
        type="button"
        onClick={() => setPasswordVisible((prev) => !prev)}
        disabled={disabled}
        aria-label={passwordVisible ? "Hide password" : "Show password"}
        aria-pressed={passwordVisible}
        className="absolute right-1.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:pointer-events-none disabled:opacity-50"
      >
        {passwordVisible ? (
          <Eye className="h-4 w-4" aria-hidden="true" />
        ) : (
          <EyeOff className="h-4 w-4" aria-hidden="true" />
        )}
      </button>
    </div>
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
