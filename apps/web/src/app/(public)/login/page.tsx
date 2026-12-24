"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { emailSchema, type UserRole } from "@bizpilot/shared";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { GoogleAuthSection } from "../../../components/auth/google-auth-button";
import { OAuthErrorBanner } from "../../../components/auth/oauth-error-banner";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  type BadgeVariant,
} from "../../../components/ui";
import { publicEnv } from "../../../lib/env";
import { apiFetch, RestClientError } from "../../../lib/rest-client";
import { useAuth } from "../../../providers/auth-provider";
import { useToast } from "../../../providers/toast-provider";

const loginFormSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Password is required"),
});

type LoginFormValues = z.infer<typeof loginFormSchema>;

interface AuthResponse {
  accessToken: string;
  user: {
    id: string;
    organizationId: string;
    email: string;
    fullName: string;
    role: UserRole;
  };
}

interface DemoRoleAccount {
  role: UserRole;
  label: string;
  loadingLabel: string;
  email: string;
  badgeVariant: BadgeVariant;
}

const DEMO_ROLE_ACCOUNTS: readonly DemoRoleAccount[] = [
  {
    role: "ADMIN",
    label: "Login as Admin",
    loadingLabel: "Signing in as Admin…",
    email: "admin@bizpilot.demo",
    badgeVariant: "primary",
  },
  {
    role: "MANAGER",
    label: "Login as Sales Manager",
    loadingLabel: "Signing in as Sales Manager…",
    email: "manager@bizpilot.demo",
    badgeVariant: "warning",
  },
  {
    role: "REP",
    label: "Login as Sales Rep",
    loadingLabel: "Signing in as Sales Rep…",
    email: "rep@bizpilot.demo",
    badgeVariant: "neutral",
  },
];

function resolveSafeRedirect(raw: string | null): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) {
    return "/dashboard";
  }
  return raw;
}

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { setAuthenticatedSession } = useAuth();
  const { showToast } = useToast();
  const [serverError, setServerError] = useState<string | null>(null);
  const [activeDemoRole, setActiveDemoRole] = useState<UserRole | null>(null);
  const oauthError = searchParams.get("oauthError");
  const redirectParam = searchParams.get("redirect");

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginFormSchema),
    defaultValues: { email: "", password: "" },
  });

  const isBusy = isSubmitting || activeDemoRole !== null;

  const performLogin = async (values: LoginFormValues) => {
    setServerError(null);
    try {
      const response = await apiFetch<AuthResponse>("/api/v1/auth/login", {
        method: "POST",
        body: JSON.stringify(values),
      });
      setAuthenticatedSession(response.accessToken, response.user);
      showToast({ title: "Signed in", variant: "success" });
      router.replace(resolveSafeRedirect(searchParams.get("redirect")));
    } catch (err) {
      const message =
        err instanceof RestClientError ? err.message : "Unable to sign in. Please try again.";
      setServerError(message);
    }
  };

  const onSubmit = async (values: LoginFormValues) => {
    await performLogin(values);
  };

  const handleDemoLogin = async (account: DemoRoleAccount) => {
    if (isBusy) {
      return;
    }
    const demoPassword = publicEnv.NEXT_PUBLIC_DEMO_PASSWORD;
    setValue("email", account.email, { shouldValidate: true });
    setValue("password", demoPassword, { shouldValidate: true });
    setActiveDemoRole(account.role);
    try {
      await performLogin({ email: account.email, password: demoPassword });
    } finally {
      setActiveDemoRole(null);
    }
  };

  return (
    <Card className="surface-card rounded-xl">
      <CardHeader className="px-6 py-5">
        <CardTitle
          as="h1"
          className="font-display text-xl font-bold tracking-[-0.015em] [text-wrap:balance]"
        >
          Sign in to BizPilot
        </CardTitle>
        <CardDescription>Access your organization workspace and governance tools.</CardDescription>
      </CardHeader>
      <CardContent>
        <OAuthErrorBanner errorCode={oauthError} />

        <GoogleAuthSection
          intent="login"
          redirect={redirectParam}
          label="Continue with Google"
          dividerLabel="or continue with email"
          disabled={isBusy}
        />

        <form onSubmit={(e) => void handleSubmit(onSubmit)(e)} className="space-y-4" noValidate>
          {serverError ? (
            <div
              role="alert"
              className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
            >
              {serverError}
            </div>
          ) : null}

          <div className="space-y-1.5">
            <label htmlFor="login-email" className="block text-sm font-medium text-foreground">
              Work email
            </label>
            <Input
              id="login-email"
              type="email"
              autoComplete="email"
              spellCheck={false}
              placeholder="name@company.com…"
              disabled={isBusy}
              hasError={Boolean(errors.email)}
              {...register("email")}
            />
            {errors.email ? (
              <p className="text-xs text-destructive">{errors.email.message}</p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="login-password" className="block text-sm font-medium text-foreground">
                Password
              </label>
              <Link
                href="/forgot-password"
                className="text-xs font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                Forgot password?
              </Link>
            </div>
            <Input
              id="login-password"
              type="password"
              autoComplete="current-password"
              placeholder="Enter password…"
              disabled={isBusy}
              hasError={Boolean(errors.password)}
              {...register("password")}
            />
            {errors.password ? (
              <p className="text-xs text-destructive">{errors.password.message}</p>
            ) : null}
          </div>

          <Button type="submit" disabled={isBusy} className="w-full">
            {isSubmitting && activeDemoRole === null ? "Signing in…" : "Sign in"}
          </Button>
        </form>

        {publicEnv.NEXT_PUBLIC_ENABLE_DEMO_LOGIN ? (
          <section
            aria-labelledby="quick-test-login-heading"
            className="mt-6 border-t border-border pt-5"
          >
            <div className="mb-3 space-y-0.5">
              <h2
                id="quick-test-login-heading"
                className="text-xs font-semibold uppercase tracking-wide text-foreground"
              >
                Quick Test Login
              </h2>
              <p className="text-xs text-muted-foreground">
                Explore the seeded demo workspace using real role-scoped authentication.
              </p>
            </div>

            <div className="space-y-2">
              {DEMO_ROLE_ACCOUNTS.map((account) => {
                const isAccountLoading = activeDemoRole === account.role;
                return (
                  <Button
                    key={account.role}
                    type="button"
                    variant="secondary"
                    disabled={isBusy}
                    aria-busy={isAccountLoading}
                    onClick={() => void handleDemoLogin(account)}
                    className="h-auto w-full flex-col items-start gap-0.5 px-3 py-2 text-left sm:flex-row sm:items-center sm:justify-between"
                  >
                    <span className="flex flex-col">
                      <span className="text-sm font-medium text-foreground">
                        {isAccountLoading ? account.loadingLabel : account.label}
                      </span>
                      <span className="text-xs font-normal text-muted-foreground">
                        {account.email}
                      </span>
                    </span>
                    <Badge variant={account.badgeVariant}>{account.role}</Badge>
                  </Button>
                );
              })}
            </div>
          </section>
        ) : null}

        <p className="mt-5 text-center text-sm text-muted-foreground">
          New to BizPilot?{" "}
          <Link
            href="/register"
            className="font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            Create a workspace
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <Card>
          <CardContent className="p-6 text-sm text-muted-foreground">Loading sign in…</CardContent>
        </Card>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
