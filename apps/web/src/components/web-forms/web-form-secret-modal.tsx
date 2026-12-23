"use client";

import { Check, Copy, ShieldAlert } from "lucide-react";
import { useState } from "react";
import { Button, ModalDialog } from "../ui";

export function WebFormSecretModal({
  open,
  onOpenChange,
  formName,
  secret,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  formName: string;
  secret: string | null;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    if (!secret) return;
    await navigator.clipboard.writeText(secret);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <ModalDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Webhook Signing Secret"
      description={`One-time secret for "${formName}". Save it securely — it will not be shown again.`}
    >
      <div className="space-y-4">
        <div className="flex items-start gap-2.5 rounded-md border border-warning/50 bg-warning/10 p-3 text-xs text-foreground">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden="true" />
          <p>
            Store this secret in your server environment to sign{" "}
            <code className="rounded bg-muted px-1 py-0.5 font-mono">X-BizPilot-Signature</code>{" "}
            headers via HMAC-SHA256.
          </p>
        </div>

        <div className="flex items-center gap-2 rounded-md border border-border bg-muted/40 p-3">
          <code className="flex-1 break-all font-mono text-xs text-foreground">{secret}</code>
          <Button type="button" variant="secondary" size="sm" onClick={() => void handleCopy()}>
            {copied ? (
              <Check className="h-3.5 w-3.5 text-success" aria-hidden="true" />
            ) : (
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>{copied ? "Copied" : "Copy"}</span>
          </Button>
        </div>

        <div className="flex justify-end">
          <Button type="button" onClick={() => onOpenChange(false)}>
            I have saved this secret
          </Button>
        </div>
      </div>
    </ModalDialog>
  );
}
