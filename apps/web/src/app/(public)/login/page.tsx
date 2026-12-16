"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { emailSchema, type UserRole } from "@bizpilot/shared";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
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
} from "../../../components/ui";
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

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginFormSchema),
    defaultValues: { email: "", password: "" },
  });

  const onSubmit = async (values: LoginFormValues) => {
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

  return (
    <Card>
      <CardHeader>
        <CardTitle>Sign in to BizPilot</CardTitle>
        <CardDescription>Access your organization workspace and governance tools.</CardDescription>
      </CardHeader>
      <CardContent>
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
              hasError={Boolean(errors.password)}
              {...register("password")}
            />
            {errors.password ? (
              <p className="text-xs text-destructive">{errors.password.message}</p>
            ) : null}
          </div>

          <Button type="submit" disabled={isSubmitting} className="w-full">
            {isSubmitting ? "Signing in…" : "Sign in"}
          </Button>
        </form>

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
