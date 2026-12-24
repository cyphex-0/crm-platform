"use client";

import { RotateCw } from "lucide-react";
import { publicEnv } from "../../lib/env";
import { useAuthProviders } from "../../lib/use-auth-providers";
import { cn } from "../ui";

function GoogleGlyph() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" className="shrink-0">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}

export interface GoogleAuthButtonProps {
  intent: "login" | "register" | "invite";
  redirect?: string | null;
  inviteToken?: string;
  label?: string;
  disabled?: boolean;
  className?: string;
}

function buildGoogleStartHref(
  props: Pick<GoogleAuthButtonProps, "intent" | "redirect" | "inviteToken">,
): string {
  const params = new URLSearchParams({ intent: props.intent });
  if (props.intent === "invite" && props.inviteToken) {
    params.set("inviteToken", props.inviteToken);
  }
  if (props.redirect && props.redirect.startsWith("/") && !props.redirect.startsWith("//")) {
    params.set("redirect", props.redirect);
  }
  return `${publicEnv.NEXT_PUBLIC_API_URL}/api/v1/auth/google?${params.toString()}`;
}

export function AuthDivider({ label = "or" }: { label?: string }) {
  return (
    <div className="relative my-5 flex items-center" role="separator" aria-label={label}>
      <div className="h-px flex-1 bg-border/80" />
      <span className="px-3 text-xs font-medium uppercase tracking-wide text-muted-foreground">
        {label}
      </span>
      <div className="h-px flex-1 bg-border/80" />
    </div>
  );
}

export function GoogleAuthSection({
  intent,
  redirect,
  inviteToken,
  label = "Continue with Google",
  dividerLabel = "or continue with email",
  disabled = false,
  className,
}: GoogleAuthButtonProps & { dividerLabel?: string }) {
  const { status, googleEnabled, retry } = useAuthProviders();

  if (status === "loading") {
    return (
      <div className={className} role="status" aria-label="Checking sign-in options…">
        <div
          aria-hidden="true"
          className="h-10 w-full rounded-md border border-border/70 bg-muted/45 motion-safe:animate-pulse"
        />
        <AuthDivider label={dividerLabel} />
      </div>
    );
  }

  if (status === "error") {
    return (
      <div className={cn("mb-4", className)}>
        <div
          role="status"
          aria-live="polite"
          className="flex items-center justify-between gap-3 rounded-md border border-border bg-muted/35 px-3 py-2 text-xs text-muted-foreground"
        >
          <span>Google sign-in is temporarily unavailable.</span>
          <button
            type="button"
            onClick={retry}
            className="inline-flex shrink-0 items-center gap-1 rounded px-1.5 py-0.5 font-medium text-primary transition-colors hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <RotateCw className="h-3 w-3" aria-hidden="true" />
            <span>Retry</span>
          </button>
        </div>
      </div>
    );
  }

  if (!googleEnabled) {
    return null;
  }

  const href = buildGoogleStartHref({ intent, redirect, inviteToken });

  return (
    <div className={className}>
      <a
        href={disabled ? undefined : href}
        aria-disabled={disabled || undefined}
        tabIndex={disabled ? -1 : undefined}
        className={cn(
          "inline-flex h-10 w-full items-center justify-center gap-2.5 rounded-md border border-border bg-card px-4 text-sm font-medium text-foreground shadow-[0_1px_2px_hsl(var(--foreground)/0.04)] transition-[background-color,border-color,box-shadow,transform] duration-150 hover:border-primary/35 hover:bg-muted/60 active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1",
          disabled ? "pointer-events-none opacity-50" : "",
        )}
      >
        <GoogleGlyph />
        <span>{label}</span>
      </a>
      <AuthDivider label={dividerLabel} />
    </div>
  );
}
