"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { passwordSchema, type UserRole } from "@bizpilot/shared";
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

const acceptInviteSchema = z
  .object({
    fullName: z.string().trim().min(2, "Full name is required").max(160),
    password: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match",
  });

type AcceptInviteValues = z.infer<typeof acceptInviteSchema>;

interface AcceptInviteResponse {
  accessToken: string;
  user: {
    id: string;
    organizationId: string;
    email: string;
    fullName: string;
    role: UserRole;
  };
}

function AcceptInviteForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token")?.trim() ?? "";
  const oauthError = searchParams.get("oauthError");
  const { setAuthenticatedSession } = useAuth();
  const { showToast } = useToast();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<AcceptInviteValues>({
    resolver: zodResolver(acceptInviteSchema),
    defaultValues: { fullName: "", password: "", confirmPassword: "" },
  });

  if (!token) {
    return (
      <Card className="surface-card rounded-xl">
        <CardHeader className="px-6 py-5">
          <CardTitle
            as="h1"
            className="font-display text-xl font-bold tracking-[-0.015em] [text-wrap:balance]"
          >
            Invalid invitation link
          </CardTitle>
          <CardDescription>
            This invitation link is missing a verification token. Ask your workspace Admin for a
            fresh invite.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Link
            href="/login"
            className="inline-flex h-9 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90"
          >
            Back to sign in
          </Link>
        </CardContent>
      </Card>
    );
  }

  const onSubmit = async (values: AcceptInviteValues) => {
    setServerError(null);
    try {
      const response = await apiFetch<AcceptInviteResponse>("/api/v1/auth/accept-invite", {
        method: "POST",
        body: JSON.stringify({
          token,
          fullName: values.fullName,
          password: values.password,
        }),
      });
      setAuthenticatedSession(response.accessToken, response.user);
      showToast({ title: "Invitation accepted", variant: "success" });
      router.replace("/dashboard");
    } catch (err) {
      const message =
        err instanceof RestClientError
          ? err.message
          : "Unable to accept invitation. Please request a new invite link.";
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
          Accept workspace invitation
        </CardTitle>
        <CardDescription>
          Complete your profile and choose a password to activate your account.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <OAuthErrorBanner errorCode={oauthError} />

        <GoogleAuthSection
          intent="invite"
          inviteToken={token}
          label="Accept invite with Google"
          dividerLabel="or set a password"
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
            <label htmlFor="invite-name" className="block text-sm font-medium text-foreground">
              Full name
            </label>
            <Input
              id="invite-name"
              type="text"
              autoComplete="name"
              placeholder="Tariq Hasan…"
              hasError={Boolean(errors.fullName)}
              {...register("fullName")}
            />
            {errors.fullName ? (
              <p className="text-xs text-destructive">{errors.fullName.message}</p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="invite-password" className="block text-sm font-medium text-foreground">
              Password
            </label>
            <Input
              id="invite-password"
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
              htmlFor="invite-confirm-password"
              className="block text-sm font-medium text-foreground"
            >
              Confirm password
            </label>
            <Input
              id="invite-confirm-password"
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

          <Button type="submit" disabled={isSubmitting} className="w-full">
            {isSubmitting ? "Activating account…" : "Activate account"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

export default function AcceptInvitePage() {
  return (
    <Suspense
      fallback={
        <Card>
          <CardContent className="p-6 text-sm text-muted-foreground">
            Loading invitation…
          </CardContent>
        </Card>
      }
    >
      <AcceptInviteForm />
    </Suspense>
  );
}
