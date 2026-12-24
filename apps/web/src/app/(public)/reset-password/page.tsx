"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { passwordSchema } from "@bizpilot/shared";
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
import { useToast } from "../../../providers/toast-provider";

const resetPasswordSchema = z
  .object({
    newPassword: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match",
  });

type ResetPasswordValues = z.infer<typeof resetPasswordSchema>;

function ResetPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token")?.trim() ?? "";
  const { showToast } = useToast();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { newPassword: "", confirmPassword: "" },
  });

  if (!token) {
    return (
      <Card className="surface-card rounded-xl">
        <CardHeader className="px-6 py-5">
          <CardTitle
            as="h1"
            className="font-display text-xl font-bold tracking-[-0.015em] [text-wrap:balance]"
          >
            Invalid password reset link
          </CardTitle>
          <CardDescription>
            This link is missing a reset token. Request a new password reset email.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Link
            href="/forgot-password"
            className="inline-flex h-9 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90"
          >
            Request new link
          </Link>
        </CardContent>
      </Card>
    );
  }

  const onSubmit = async (values: ResetPasswordValues) => {
    setServerError(null);
    try {
      await apiFetch<{ ok: boolean }>("/api/v1/auth/reset-password", {
        method: "POST",
        body: JSON.stringify({
          token,
          newPassword: values.newPassword,
        }),
      });
      showToast({
        title: "Password updated",
        description: "Sign in with your new password.",
        variant: "success",
      });
      router.replace("/login");
    } catch (err) {
      const message =
        err instanceof RestClientError
          ? err.message
          : "Unable to reset password. Request a new link.";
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
          Choose a new password
        </CardTitle>
        <CardDescription>
          Updating your password will revoke all existing refresh sessions.
        </CardDescription>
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
            <label htmlFor="reset-password" className="block text-sm font-medium text-foreground">
              New password
            </label>
            <Input
              id="reset-password"
              type="password"
              autoComplete="new-password"
              placeholder="Min 8 chars…"
              hasError={Boolean(errors.newPassword)}
              {...register("newPassword")}
            />
            {errors.newPassword ? (
              <p className="text-xs text-destructive">{errors.newPassword.message}</p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="reset-confirm-password"
              className="block text-sm font-medium text-foreground"
            >
              Confirm new password
            </label>
            <Input
              id="reset-confirm-password"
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
            {isSubmitting ? "Updating password…" : "Update password"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense
      fallback={
        <Card>
          <CardContent className="p-6 text-sm text-muted-foreground">
            Loading password reset…
          </CardContent>
        </Card>
      }
    >
      <ResetPasswordForm />
    </Suspense>
  );
}
