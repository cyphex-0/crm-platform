"use client";

import { Copy, Download, FilePlus2, GitBranchPlus, Link2, Trash2 } from "lucide-react";
import { useState } from "react";
import {
  QuotationStatus,
  useGenerateQuotationShareTokenMutation,
  useQuotationsByDealQuery,
  useSoftDeleteQuotationMutation,
  useUpdateQuotationStatusMutation,
  type QuotationsByDealQuery,
} from "../../graphql/generated";
import { getAccessToken } from "../../lib/auth-session";
import { publicEnv } from "../../lib/env";
import { Permission, hasPermission } from "../../lib/permissions";
import { useAuth } from "../../providers/auth-provider";
import { useToast } from "../../providers/toast-provider";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, ConfirmDialog } from "../ui";
import { QuotationBuilderModal } from "./quotation-builder-modal";

type QuotationRow = QuotationsByDealQuery["quotationsByDeal"][number];

const STATUS_BADGE: Record<
  QuotationStatus,
  "neutral" | "primary" | "success" | "destructive" | "warning"
> = {
  [QuotationStatus.Draft]: "neutral",
  [QuotationStatus.Sent]: "primary",
  [QuotationStatus.Viewed]: "warning",
  [QuotationStatus.Accepted]: "success",
  [QuotationStatus.Rejected]: "destructive",
  [QuotationStatus.Expired]: "neutral",
};

export function DealQuotationsTab({
  dealId,
  dealCurrency,
  onDealSynced,
}: {
  dealId: string;
  dealCurrency: string;
  onDealSynced: () => void;
}) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [builderOpen, setBuilderOpen] = useState(false);
  const [reviseSource, setReviseSource] = useState<QuotationRow | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<QuotationRow | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const { data, loading, refetch } = useQuotationsByDealQuery({
    variables: { dealId },
    fetchPolicy: "cache-and-network",
  });
  const [updateStatus] = useUpdateQuotationStatusMutation();
  const [generateShareToken] = useGenerateQuotationShareTokenMutation();
  const [softDelete, { loading: deleting }] = useSoftDeleteQuotationMutation();

  const canWrite = Boolean(user && hasPermission(user.role, Permission.QUOTATIONS_WRITE));
  const canDelete = Boolean(user && hasPermission(user.role, Permission.QUOTATIONS_DELETE));
  const quotations = data?.quotationsByDeal ?? [];

  const handleDownloadPdf = async (q: QuotationRow) => {
    setDownloadingId(q.id);
    try {
      const token = getAccessToken();
      const targetUrl = `${publicEnv.NEXT_PUBLIC_API_URL}/api/v1/quotations/${q.id}/pdf`;
      const response = await fetch(targetUrl, {
        headers: {
          "X-BizPilot-Client": "web",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        credentials: "include",
      });

      if (response.status === 503) {
        const retryAfter = response.headers.get("Retry-After");
        showToast({
          title: "PDF generator is temporarily busy",
          description: retryAfter
            ? `Please retry in ${retryAfter} seconds.`
            : "Please try downloading again shortly.",
          variant: "error",
        });
        return;
      }

      if (!response.ok) {
        throw new Error(`Failed to download PDF (status ${response.status})`);
      }

      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = objectUrl;
      anchor.download = `${q.quoteNumber}-v${q.version}.pdf`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(objectUrl);
    } catch (err) {
      showToast({
        title: "PDF download failed",
        description: err instanceof Error ? err.message : "Could not render quotation PDF.",
        variant: "error",
      });
    } finally {
      setDownloadingId(null);
    }
  };

  const handleCopyShareLink = async (q: QuotationRow) => {
    try {
      let token = q.publicShareToken;
      if (!token) {
        const res = await generateShareToken({ variables: { id: q.id } });
        token = res.data?.generateQuotationShareToken.publicShareToken ?? null;
        await refetch();
      }
      if (!token) throw new Error("Could not generate share link.");
      const origin = typeof window !== "undefined" ? window.location.origin : "";
      const shareUrl = `${origin}/api/v1/public/quotations/${token}/pdf`;
      await navigator.clipboard.writeText(shareUrl);
      showToast({ title: "Public PDF link copied", variant: "success" });
    } catch (err) {
      showToast({
        title: "Could not copy share link",
        description: err instanceof Error ? err.message : "Share link generation failed.",
        variant: "error",
      });
    }
  };

  const handleStatusChange = async (q: QuotationRow, status: QuotationStatus) => {
    try {
      await updateStatus({ variables: { id: q.id, status } });
      showToast({ title: `${q.quoteNumber} marked ${status}`, variant: "success" });
      await refetch();
    } catch (err) {
      showToast({
        title: "Could not update status",
        description: err instanceof Error ? err.message : "Invalid status transition.",
        variant: "error",
      });
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await softDelete({ variables: { id: deleteTarget.id } });
      showToast({ title: "Quotation moved to Recycle Bin", variant: "success" });
      setDeleteTarget(null);
      await refetch();
    } catch (err) {
      showToast({
        title: "Delete failed",
        description: err instanceof Error ? err.message : "Could not delete quotation.",
        variant: "error",
      });
    }
  };

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
        <CardTitle className="text-base">Quotations</CardTitle>
        {canWrite ? (
          <Button
            size="sm"
            onClick={() => {
              setReviseSource(null);
              setBuilderOpen(true);
            }}
          >
            <FilePlus2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Create Quotation</span>
          </Button>
        ) : null}
      </CardHeader>
      <CardContent className="space-y-3">
        {loading && quotations.length === 0 ? (
          <p className="py-4 text-sm text-muted-foreground">Loading quotations…</p>
        ) : quotations.length === 0 ? (
          <p className="py-4 text-sm text-muted-foreground">
            No quotations created for this deal yet.
          </p>
        ) : (
          quotations.map((q) => (
            <div
              key={q.id}
              className="flex flex-col gap-3 rounded-md border border-border p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-sm font-semibold text-foreground">
                    {q.quoteNumber}
                  </span>
                  <Badge variant="neutral">v{q.version}</Badge>
                  <Badge variant={STATUS_BADGE[q.status]}>{q.status}</Badge>
                </div>
                <p className="text-sm font-semibold tabular-nums text-foreground">
                  {q.currency}{" "}
                  {Number(q.grandTotal).toLocaleString(undefined, {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </p>
                <p className="text-xs text-muted-foreground">
                  {q.lineItems.length} item(s) • By {q.createdBy?.fullName ?? "Team Member"} •{" "}
                  {new Date(q.createdAt).toLocaleDateString()}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {canWrite ? (
                  <select
                    aria-label={`Status for ${q.quoteNumber} v${q.version}`}
                    value={q.status}
                    onChange={(e) => void handleStatusChange(q, e.target.value as QuotationStatus)}
                    className="h-8 rounded-md border border-border bg-background px-2 text-xs text-foreground"
                  >
                    {Object.values(QuotationStatus).map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                ) : null}

                <Button
                  variant="secondary"
                  size="sm"
                  disabled={downloadingId === q.id}
                  onClick={() => void handleDownloadPdf(q)}
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{downloadingId === q.id ? "Rendering…" : "PDF"}</span>
                </Button>

                {canWrite ? (
                  <>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => void handleCopyShareLink(q)}
                    >
                      {q.publicShareToken ? (
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      <span>Share</span>
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        setReviseSource(q);
                        setBuilderOpen(true);
                      }}
                    >
                      <GitBranchPlus className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Revise</span>
                    </Button>
                  </>
                ) : null}

                {canDelete ? (
                  <Button
                    variant="secondary"
                    size="sm"
                    aria-label={`Delete ${q.quoteNumber} v${q.version}`}
                    onClick={() => setDeleteTarget(q)}
                  >
                    <Trash2 className="h-3.5 w-3.5 text-destructive" aria-hidden="true" />
                  </Button>
                ) : null}
              </div>
            </div>
          ))
        )}
      </CardContent>

      <QuotationBuilderModal
        open={builderOpen}
        onOpenChange={setBuilderOpen}
        dealId={dealId}
        dealCurrency={dealCurrency}
        reviseSource={reviseSource}
        onSaved={() => {
          void refetch();
          onDealSynced();
        }}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Delete Quotation"
        description={`Move ${deleteTarget?.quoteNumber ?? ""} (v${deleteTarget?.version ?? ""}) to the Recycle Bin?`}
        confirmLabel="Move to Recycle Bin"
        destructive
        loading={deleting}
        onConfirm={() => void handleConfirmDelete()}
      />
    </Card>
  );
}
