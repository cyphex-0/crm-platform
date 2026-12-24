"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { emailSchema } from "@bizpilot/shared";
import Link from "next/link";
import { useState } from "react";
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

const forgotPasswordSchema = z.object({
  email: emailSchema,
});

type ForgotPasswordValues = z.infer<typeof forgotPasswordSchema>;

export default function ForgotPasswordPage() {
  const [submittedMessage, setSubmittedMessage] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordValues>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: "" },
  });

  const onSubmit = async (values: ForgotPasswordValues) => {
    setServerError(null);
    try {
      const res = await apiFetch<{ ok: boolean; message: string }>("/api/v1/auth/forgot-password", {
        method: "POST",
        body: JSON.stringify(values),
      });
      setSubmittedMessage(res.message);
    } catch (err) {
      const message =
        err instanceof RestClientError
          ? err.message
          : "Unable to submit request right now. Please try again.";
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
          Reset your password
        </CardTitle>
        <CardDescription>
          Enter your work email and we will send a single-use password reset link if your account is
          active.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {submittedMessage ? (
          <div className="space-y-4">
            <div
              role="status"
              className="rounded-md border border-success/40 bg-success/10 px-3 py-2 text-sm text-foreground"
            >
              {submittedMessage}
            </div>
            <Link
              href="/login"
              className="inline-flex h-9 w-full items-center justify-center rounded-md border border-border bg-card px-4 text-sm font-medium text-foreground hover:bg-muted"
            >
              Return to sign in
            </Link>
          </div>
        ) : (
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
              <label htmlFor="forgot-email" className="block text-sm font-medium text-foreground">
                Work email
              </label>
              <Input
                id="forgot-email"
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

            <Button type="submit" disabled={isSubmitting} className="w-full">
              {isSubmitting ? "Sending reset link…" : "Send reset instructions"}
            </Button>

            <p className="text-center text-sm text-muted-foreground">
              Remembered your password?{" "}
              <Link href="/login" className="font-medium text-primary hover:underline">
                Sign in
              </Link>
            </p>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
