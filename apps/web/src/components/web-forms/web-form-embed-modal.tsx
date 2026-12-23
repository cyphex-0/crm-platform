"use client";

import { Copy } from "lucide-react";
import { useToast } from "../../providers/toast-provider";
import { Button, ModalDialog } from "../ui";

export function WebFormEmbedModal({
  open,
  onOpenChange,
  formName,
  publicKey,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  formName: string;
  publicKey: string | null;
}) {
  const { showToast } = useToast();
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const hostedUrl = publicKey ? `${origin}/forms/${publicKey}` : "";
  const webhookUrl = publicKey ? `${origin}/api/v1/webhooks/leads/${publicKey}` : "";
  const iframeSnippet = publicKey
    ? `<iframe src="${hostedUrl}" title="${formName}" style="width:100%;max-width:560px;height:620px;border:0;border-radius:8px;" loading="lazy"></iframe>`
    : "";

  const copyText = async (label: string, value: string) => {
    await navigator.clipboard.writeText(value);
    showToast({ title: `${label} copied`, variant: "success" });
  };

  return (
    <ModalDialog
      open={open}
      onOpenChange={onOpenChange}
      title={`Embed "${formName}"`}
      description="Share the hosted form URL, embed via iframe, or send signed server webhooks."
    >
      <div className="space-y-4">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-foreground">Hosted Form Link</span>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => void copyText("Hosted URL", hostedUrl)}
            >
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Copy</span>
            </Button>
          </div>
          <code className="block break-all rounded-md border border-border bg-muted/40 p-2.5 font-mono text-xs">
            {hostedUrl}
          </code>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-foreground">HTML Iframe Embed</span>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => void copyText("Iframe snippet", iframeSnippet)}
            >
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Copy</span>
            </Button>
          </div>
          <pre className="overflow-x-auto rounded-md border border-border bg-muted/40 p-2.5 font-mono text-xs">
            {iframeSnippet}
          </pre>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-foreground">
              Signed Webhook Endpoint (HMAC-SHA256)
            </span>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => void copyText("Webhook URL", webhookUrl)}
            >
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Copy</span>
            </Button>
          </div>
          <code className="block break-all rounded-md border border-border bg-muted/40 p-2.5 font-mono text-xs">
            POST {webhookUrl}
          </code>
        </div>

        <div className="flex justify-end">
          <Button type="button" onClick={() => onOpenChange(false)}>
            Done
          </Button>
        </div>
      </div>
    </ModalDialog>
  );
}
