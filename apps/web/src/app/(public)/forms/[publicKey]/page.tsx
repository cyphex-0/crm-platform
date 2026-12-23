"use client";

import { CheckCircle2, Loader2 } from "lucide-react";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { publicEnv } from "../../../../lib/env";

interface PublicFormField {
  key: string;
  label: string;
  type: "text" | "email" | "phone" | "textarea";
  required: boolean;
  placeholder?: string | null;
}

interface PublicFormSchema {
  publicKey: string;
  name: string;
  organizationName: string;
  fields: PublicFormField[];
  styling: {
    heading: string;
    subheading: string;
    buttonLabel: string;
    accentColor: string;
    thankYouMessage: string;
  };
  honeypotFieldName: string;
}

export default function HostedWebLeadFormPage() {
  const params = useParams<{ publicKey: string }>();
  const publicKey = params.publicKey;

  const [schema, setSchema] = useState<PublicFormSchema | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [values, setValues] = useState<Record<string, string>>({});
  const [honeypot, setHoneypot] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [thankYou, setThankYou] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError(null);
    const url = `${publicEnv.NEXT_PUBLIC_API_URL}/api/v1/public/web-to-lead/${encodeURIComponent(publicKey)}/schema`;
    fetch(url)
      .then(async (res) => {
        if (!res.ok) {
          throw new Error(
            res.status === 404 ? "This form is unavailable or inactive." : "Unable to load form.",
          );
        }
        return (await res.json()) as PublicFormSchema;
      })
      .then((data) => {
        if (active) setSchema(data);
      })
      .catch((err) => {
        if (active) setLoadError(err instanceof Error ? err.message : "Unable to load form.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [publicKey]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!schema) return;
    setSubmitting(true);
    setSubmitError(null);

    try {
      const url = `${publicEnv.NEXT_PUBLIC_API_URL}/api/v1/public/web-to-lead/${encodeURIComponent(publicKey)}`;
      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...values,
          [schema.honeypotFieldName]: honeypot,
        }),
      });
      const body = (await response.json().catch(() => ({}))) as {
        message?: string;
        error?: { message?: string };
      };
      if (!response.ok) {
        if (response.status === 429) {
          throw new Error("Too many submissions. Please wait a minute and try again.");
        }
        throw new Error(body.error?.message ?? "Submission failed. Please check your details.");
      }
      setThankYou(body.message ?? schema.styling.thankYouMessage);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Submission failed.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
        <div className="flex items-center gap-2 text-sm text-slate-600">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          <span>Loading form…</span>
        </div>
      </main>
    );
  }

  if (loadError || !schema) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
        <div className="w-full max-w-md rounded-lg border border-slate-200 bg-white p-8 text-center shadow-sm">
          <h1 className="text-lg font-semibold text-slate-900">Form Unavailable</h1>
          <p className="mt-2 text-sm text-slate-600">
            {loadError ?? "This form could not be found."}
          </p>
        </div>
      </main>
    );
  }

  if (thankYou) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12">
        <div className="w-full max-w-md rounded-lg border border-slate-200 bg-white p-8 text-center shadow-sm">
          <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600" aria-hidden="true" />
          <h1 className="mt-4 text-xl font-semibold text-slate-900">Inquiry Received</h1>
          <p className="mt-2 text-sm text-slate-600">{thankYou}</p>
          <p className="mt-6 text-xs text-slate-400">{schema.organizationName}</p>
        </div>
      </main>
    );
  }

  const accent = schema.styling.accentColor || "#2563EB";

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12">
      <div className="w-full max-w-lg rounded-lg border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="mb-6 space-y-1.5">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            {schema.organizationName}
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            {schema.styling.heading}
          </h1>
          {schema.styling.subheading ? (
            <p className="text-sm text-slate-600">{schema.styling.subheading}</p>
          ) : null}
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          {submitError ? (
            <div
              role="alert"
              className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
            >
              {submitError}
            </div>
          ) : null}

          {schema.fields.map((field) => {
            const id = `wlf-${field.key}`;
            const val = values[field.key] ?? "";
            return (
              <div key={field.key} className="space-y-1.5">
                <label htmlFor={id} className="block text-sm font-medium text-slate-800">
                  {field.label}
                  {field.required ? (
                    <span className="ml-1 text-red-600" aria-hidden="true">
                      *
                    </span>
                  ) : null}
                </label>
                {field.type === "textarea" ? (
                  <textarea
                    id={id}
                    name={field.key}
                    required={field.required}
                    rows={4}
                    placeholder={field.placeholder ?? undefined}
                    value={val}
                    onChange={(e) =>
                      setValues((prev) => ({ ...prev, [field.key]: e.target.value }))
                    }
                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/20"
                  />
                ) : (
                  <input
                    id={id}
                    name={field.key}
                    type={field.type === "phone" ? "tel" : field.type}
                    required={field.required}
                    placeholder={field.placeholder ?? undefined}
                    value={val}
                    onChange={(e) =>
                      setValues((prev) => ({ ...prev, [field.key]: e.target.value }))
                    }
                    className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 shadow-sm focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/20"
                  />
                )}
              </div>
            );
          })}

          {/* Accessible hidden honeypot field */}
          <div aria-hidden="true" className="hidden">
            <label htmlFor="wlf-hp">Website</label>
            <input
              id="wlf-hp"
              name={schema.honeypotFieldName}
              type="text"
              tabIndex={-1}
              autoComplete="off"
              value={honeypot}
              onChange={(e) => setHoneypot(e.target.value)}
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            style={{ backgroundColor: accent }}
            className="inline-flex h-11 w-full items-center justify-center rounded-md px-4 text-sm font-semibold text-white shadow-sm transition-opacity hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:opacity-60"
          >
            {submitting ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
                Submitting…
              </>
            ) : (
              schema.styling.buttonLabel
            )}
          </button>
        </form>
      </div>
    </main>
  );
}
