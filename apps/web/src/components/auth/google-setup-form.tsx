"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import {
  currencyCodeSchema,
  ianaTimezoneSchema,
  slugSchema,
  type UserRole,
} from "@bizpilot/shared";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  SelectField,
} from "../ui";
import { apiFetch, RestClientError } from "../../lib/rest-client";
import { useAuth } from "../../providers/auth-provider";
import { useToast } from "../../providers/toast-provider";

const COMMON_CURRENCIES = ["USD", "EUR", "GBP", "CAD", "AUD", "BDT", "INR", "SGD", "AED"] as const;

const COMMON_TIMEZONES = [
  "UTC",
  "America/New_York",
  "America/Chicago",
  "America/Denver",
  "America/Los_Angeles",
  "Europe/London",
  "Europe/Berlin",
  "Asia/Dhaka",
  "Asia/Kolkata",
  "Asia/Dubai",
  "Asia/Singapore",
  "Australia/Sydney",
] as const;

const googleSetupSchema = z.object({
  organizationName: z
    .string()
    .trim()
    .min(2, "Organization name must be at least 2 characters")
    .max(160),
  organizationSlug: slugSchema,
  fullName: z.string().trim().min(2, "Full name is required").max(160),
  defaultCurrency: currencyCodeSchema,
  timezone: ianaTimezoneSchema,
});

type GoogleSetupValues = z.infer<typeof googleSetupSchema>;

interface OnboardingContextResponse {
  email: string;
  fullName: string;
}

interface CompleteSignupResponse {
  accessToken: string;
  user: {
    id: string;
    organizationId: string;
    email: string;
    fullName: string;
    role: UserRole;
  };
}

function toSlugPreview(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

export function GoogleSetupForm() {
  const router = useRouter();
  const { setAuthenticatedSession } = useAuth();
  const { showToast } = useToast();
  const [slugTouched, setSlugTouched] = useState(false);
  const [loadingContext, setLoadingContext] = useState(true);
  const [contextError, setContextError] = useState<string | null>(null);
  const [verifiedEmail, setVerifiedEmail] = useState<string>("");
  const [serverError, setServerError] = useState<string | null>(null);
  const [timezoneOptions, setTimezoneOptions] = useState<string[]>([...COMMON_TIMEZONES]);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<GoogleSetupValues>({
    resolver: zodResolver(googleSetupSchema),
    defaultValues: {
      organizationName: "",
      organizationSlug: "",
      fullName: "",
      defaultCurrency: "USD",
      timezone: "UTC",
    },
  });

  useEffect(() => {
    let active = true;

    try {
      const detected = Intl.DateTimeFormat().resolvedOptions().timeZone;
      if (detected) {
        setTimezoneOptions((prev) => (prev.includes(detected) ? prev : [detected, ...prev]));
        setValue("timezone", detected, { shouldValidate: false });
      }
    } catch {
      // Fallback to UTC when browser timezone is unavailable
    }

    void apiFetch<OnboardingContextResponse>("/api/v1/auth/google/onboarding", { method: "GET" })
      .then((ctx) => {
        if (!active) {
          return;
        }
        setVerifiedEmail(ctx.email);
        setValue("fullName", ctx.fullName, { shouldValidate: false });
      })
      .catch((err: unknown) => {
        if (!active) {
          return;
        }
        const message =
          err instanceof RestClientError
            ? err.message
            : "Your Google sign-up session expired. Please restart Google sign-in.";
        setContextError(message);
      })
      .finally(() => {
        if (active) {
          setLoadingContext(false);
        }
      });

    return () => {
      active = false;
    };
  }, [setValue]);

  const onSubmit = async (values: GoogleSetupValues) => {
    setServerError(null);
    try {
      const response = await apiFetch<CompleteSignupResponse>(
        "/api/v1/auth/google/complete-signup",
        {
          method: "POST",
          body: JSON.stringify(values),
        },
      );
      setAuthenticatedSession(response.accessToken, response.user);
      showToast({
        title: "Workspace created",
        description: "Your organization is ready with default pipeline stages and settings.",
        variant: "success",
      });
      router.replace("/dashboard");
    } catch (err) {
      const message =
        err instanceof RestClientError
          ? err.message
          : "Unable to finish workspace setup. Please try again.";
      setServerError(message);
    }
  };

  if (loadingContext) {
    return (
      <Card>
        <CardContent className="p-6 text-sm text-muted-foreground">
          Loading Google account details…
        </CardContent>
      </Card>
    );
  }

  if (contextError) {
    return (
      <Card className="surface-card rounded-xl">
        <CardHeader className="px-6 py-5">
          <CardTitle
            as="h1"
            className="font-display text-xl font-bold tracking-[-0.015em] [text-wrap:balance]"
          >
            Google sign-up session expired
          </CardTitle>
          <CardDescription>{contextError}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-3">
          <Link
            href="/register"
            className="inline-flex h-9 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            Back to create workspace
          </Link>
          <Link
            href="/login"
            className="inline-flex h-9 items-center rounded-md border border-border bg-card px-4 text-sm font-medium text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            Sign in
          </Link>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="surface-card rounded-xl">
      <CardHeader className="px-6 py-5">
        <CardTitle
          as="h1"
          className="font-display text-xl font-bold tracking-[-0.015em] [text-wrap:balance]"
        >
          Finish creating your workspace
        </CardTitle>
        <CardDescription>
          Name your organization to activate your Admin account with Google.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="mb-4 rounded-md border border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
          Verified Google account:{" "}
          <span className="font-medium text-foreground" translate="no">
            {verifiedEmail}
          </span>
        </div>

        <form onSubmit={(e) => void handleSubmit(onSubmit)(e)} className="space-y-4" noValidate>
          {serverError ? (
            <div
              role="alert"
              aria-live="polite"
              className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
            >
              {serverError}
            </div>
          ) : null}

          <div className="space-y-1.5">
            <label htmlFor="google-org-name" className="block text-sm font-medium text-foreground">
              Organization name
            </label>
            <Input
              id="google-org-name"
              type="text"
              autoComplete="organization"
              placeholder="Acme Solutions Ltd…"
              disabled={isSubmitting}
              hasError={Boolean(errors.organizationName)}
              {...register("organizationName", {
                onChange: (event: React.ChangeEvent<HTMLInputElement>) => {
                  if (!slugTouched) {
                    setValue("organizationSlug", toSlugPreview(event.target.value), {
                      shouldValidate: false,
                    });
                  }
                },
              })}
            />
            {errors.organizationName ? (
              <p className="text-xs text-destructive">{errors.organizationName.message}</p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="google-org-slug" className="block text-sm font-medium text-foreground">
              Workspace slug
            </label>
            <Input
              id="google-org-slug"
              type="text"
              spellCheck={false}
              autoComplete="off"
              placeholder="acme-solutions…"
              disabled={isSubmitting}
              hasError={Boolean(errors.organizationSlug)}
              {...register("organizationSlug", {
                onChange: () => setSlugTouched(true),
              })}
            />
            {errors.organizationSlug ? (
              <p className="text-xs text-destructive">{errors.organizationSlug.message}</p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="google-full-name" className="block text-sm font-medium text-foreground">
              Full name
            </label>
            <Input
              id="google-full-name"
              type="text"
              autoComplete="name"
              placeholder="Your full name…"
              disabled={isSubmitting}
              hasError={Boolean(errors.fullName)}
              {...register("fullName")}
            />
            {errors.fullName ? (
              <p className="text-xs text-destructive">{errors.fullName.message}</p>
            ) : null}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label
                htmlFor="google-currency"
                className="block text-sm font-medium text-foreground"
              >
                Default currency
              </label>
              <SelectField
                id="google-currency"
                disabled={isSubmitting}
                hasError={Boolean(errors.defaultCurrency)}
                {...register("defaultCurrency")}
              >
                {COMMON_CURRENCIES.map((code) => (
                  <option key={code} value={code}>
                    {code}
                  </option>
                ))}
              </SelectField>
              {errors.defaultCurrency ? (
                <p className="text-xs text-destructive">{errors.defaultCurrency.message}</p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="google-timezone"
                className="block text-sm font-medium text-foreground"
              >
                Timezone
              </label>
              <SelectField
                id="google-timezone"
                disabled={isSubmitting}
                hasError={Boolean(errors.timezone)}
                {...register("timezone")}
              >
                {timezoneOptions.map((tz) => (
                  <option key={tz} value={tz}>
                    {tz}
                  </option>
                ))}
              </SelectField>
              {errors.timezone ? (
                <p className="text-xs text-destructive">{errors.timezone.message}</p>
              ) : null}
            </div>
          </div>

          <Button type="submit" disabled={isSubmitting} className="w-full">
            {isSubmitting ? "Creating workspace…" : "Create workspace"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
