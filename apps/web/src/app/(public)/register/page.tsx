"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { emailSchema, passwordSchema, slugSchema, type UserRole } from "@bizpilot/shared";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { GoogleAuthSection } from "../../../components/auth/google-auth-button";
import { OAuthErrorBanner } from "../../../components/auth/oauth-error-banner";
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

const registerSchema = z
  .object({
    organizationName: z
      .string()
      .trim()
      .min(2, "Company name must be at least 2 characters")
      .max(160),
    organizationSlug: slugSchema,
    fullName: z.string().trim().min(2, "Full name is required").max(160),
    email: emailSchema,
    password: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match",
  });

type RegisterFormValues = z.infer<typeof registerSchema>;

interface RegisterResponse {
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

function RegisterForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const oauthError = searchParams.get("oauthError");
  const { setAuthenticatedSession } = useAuth();
  const { showToast } = useToast();
  const [slugTouched, setSlugTouched] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      organizationName: "",
      organizationSlug: "",
      fullName: "",
      email: "",
      password: "",
      confirmPassword: "",
    },
  });

  const onSubmit = async (values: RegisterFormValues) => {
    setServerError(null);
    try {
      const response = await apiFetch<RegisterResponse>("/api/v1/auth/register-workspace", {
        method: "POST",
        body: JSON.stringify({
          organizationName: values.organizationName,
          organizationSlug: values.organizationSlug,
          fullName: values.fullName,
          email: values.email,
          password: values.password,
        }),
      });
      setAuthenticatedSession(response.accessToken, response.user);
      showToast({
        title: "Workspace created",
        description: "Default settings, pipeline stages, and scoring rules are ready.",
        variant: "success",
      });
      router.replace("/dashboard");
    } catch (err) {
      const message =
        err instanceof RestClientError
          ? err.message
          : "Unable to create workspace. Please try again.";
      setServerError(message);
    }
  };

  return (
    <Card className="surface-card rounded-xl">
      <CardHeader className="px-6 py-5">
        <CardTitle
          as="h1"
          className="font-display text-xl font-bold tracking-[-0.015em] [text-wrap:balance]"
        >
          Create your workspace
        </CardTitle>
        <CardDescription>
          Provision a multi-tenant organization with default pipeline stages and Admin access.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <OAuthErrorBanner errorCode={oauthError} />

        <GoogleAuthSection
          intent="register"
          label="Sign up with Google"
          dividerLabel="or create with email"
          disabled={isSubmitting}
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
            <label htmlFor="reg-org-name" className="block text-sm font-medium text-foreground">
              Organization name
            </label>
            <Input
              id="reg-org-name"
              type="text"
              autoComplete="organization"
              placeholder="Acme Solutions Ltd…"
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
            <label htmlFor="reg-org-slug" className="block text-sm font-medium text-foreground">
              Workspace slug
            </label>
            <Input
              id="reg-org-slug"
              type="text"
              spellCheck={false}
              autoComplete="off"
              placeholder="acme-solutions…"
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
            <label htmlFor="reg-full-name" className="block text-sm font-medium text-foreground">
              Full name
            </label>
            <Input
              id="reg-full-name"
              type="text"
              autoComplete="name"
              placeholder="Amina Rahman…"
              hasError={Boolean(errors.fullName)}
              {...register("fullName")}
            />
            {errors.fullName ? (
              <p className="text-xs text-destructive">{errors.fullName.message}</p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="reg-email" className="block text-sm font-medium text-foreground">
              Work email
            </label>
            <Input
              id="reg-email"
              type="email"
              autoComplete="email"
              spellCheck={false}
              placeholder="amina@acme.com…"
              hasError={Boolean(errors.email)}
              {...register("email")}
            />
            {errors.email ? (
              <p className="text-xs text-destructive">{errors.email.message}</p>
            ) : null}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="reg-password" className="block text-sm font-medium text-foreground">
                Password
              </label>
              <Input
                id="reg-password"
                type="password"
                autoComplete="new-password"
                placeholder="Min 8 chars…"
                hasError={Boolean(errors.password)}
                {...register("password")}
              />
              {errors.password ? (
                <p className="text-xs text-destructive">{errors.password.message}</p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="reg-confirm-password"
                className="block text-sm font-medium text-foreground"
              >
                Confirm password
              </label>
              <Input
                id="reg-confirm-password"
                type="password"
                autoComplete="new-password"
                placeholder="Re-enter password…"
                hasError={Boolean(errors.confirmPassword)}
                {...register("confirmPassword")}
              />
              {errors.confirmPassword ? (
                <p className="text-xs text-destructive">{errors.confirmPassword.message}</p>
              ) : null}
            </div>
          </div>

          <Button type="submit" disabled={isSubmitting} className="w-full">
            {isSubmitting ? "Creating workspace…" : "Create workspace"}
          </Button>
        </form>

        <p className="mt-5 text-center text-sm text-muted-foreground">
          Already have an account?{" "}
          <Link
            href="/login"
            className="font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            Sign in
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}

export default function RegisterPage() {
  return (
    <Suspense
      fallback={
        <Card>
          <CardContent className="p-6 text-sm text-muted-foreground">
            Loading workspace registration…
          </CardContent>
        </Card>
      }
    >
      <RegisterForm />
    </Suspense>
  );
}
