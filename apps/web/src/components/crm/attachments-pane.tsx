"use client";

import { Download, Paperclip, Trash2, Upload } from "lucide-react";
import { useRef, useState } from "react";
import {
  useSoftDeleteAttachmentMutation,
  type Phase3AttachmentFieldsFragment,
} from "../../graphql/generated";
import { getAccessToken } from "../../lib/auth-session";
import { publicEnv } from "../../lib/env";
import { Permission, hasPermission } from "../../lib/permissions";
import { useAuth } from "../../providers/auth-provider";
import { useToast } from "../../providers/toast-provider";
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  ConfirmDialog,
  EmptyState,
} from "../ui";

interface AttachmentsPaneProps {
  entityField: "companyId" | "contactId" | "dealId" | "leadId";
  entityId: string;
  attachments: Phase3AttachmentFieldsFragment[];
  canWrite: boolean;
  canDelete: boolean;
  onMutated?: () => void;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function AttachmentsPane({
  entityField,
  entityId,
  attachments,
  canWrite,
  canDelete,
  onMutated,
}: AttachmentsPaneProps) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const allowUpload =
    canWrite && (user ? hasPermission(user.role, Permission.ATTACHMENTS_WRITE) : false);
  const allowDelete =
    canDelete && (user ? hasPermission(user.role, Permission.ATTACHMENTS_DELETE) : false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Phase3AttachmentFieldsFragment | null>(null);

  const [softDeleteAttachment, { loading: deleting }] = useSoftDeleteAttachmentMutation();

  const handleFileSelected = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    setUploadError(null);
    setUploading(true);
    setProgress(0);

    const formData = new FormData();
    formData.append(entityField, entityId);
    formData.append("file", file);

    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${publicEnv.NEXT_PUBLIC_API_URL}/api/v1/attachments`, true);
    xhr.withCredentials = true;
    xhr.setRequestHeader("X-BizPilot-Client", "web");
    const token = getAccessToken();
    if (token) {
      xhr.setRequestHeader("Authorization", `Bearer ${token}`);
    }

    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) {
        setProgress(Math.round((e.loaded / e.total) * 100));
      }
    };

    xhr.onload = () => {
      setUploading(false);
      if (xhr.status >= 200 && xhr.status < 300) {
        setProgress(100);
        onMutated?.();
        showToast({ title: "Attachment uploaded", variant: "success" });
      } else {
        let message = `Upload failed (${xhr.status})`;
        try {
          const parsed = JSON.parse(xhr.responseText) as { error?: { message?: string } };
          if (parsed.error?.message) message = parsed.error.message;
        } catch {
          // ignore non-json error
        }
        setUploadError(message);
        showToast({ title: "Upload rejected", description: message, variant: "error" });
      }
    };

    xhr.onerror = () => {
      setUploading(false);
      const message = "Network error while uploading attachment";
      setUploadError(message);
      showToast({ title: "Upload failed", description: message, variant: "error" });
    };

    xhr.send(formData);
  };

  const handleDownload = async (att: Phase3AttachmentFieldsFragment) => {
    try {
      const headers: Record<string, string> = { "X-BizPilot-Client": "web" };
      const token = getAccessToken();
      if (token) headers["Authorization"] = `Bearer ${token}`;

      const res = await fetch(
        `${publicEnv.NEXT_PUBLIC_API_URL}/api/v1/attachments/${att.id}/download`,
        { headers, credentials: "include" },
      );
      if (!res.ok) {
        throw new Error(`Download failed (${res.status})`);
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = att.originalFilename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      showToast({
        title: "Download failed",
        description: err instanceof Error ? err.message : undefined,
        variant: "error",
      });
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await softDeleteAttachment({ variables: { id: deleteTarget.id } });
      setDeleteTarget(null);
      onMutated?.();
      showToast({ title: "Attachment deleted", variant: "success" });
    } catch (err) {
      showToast({
        title: "Failed to delete attachment",
        description: err instanceof Error ? err.message : undefined,
        variant: "error",
      });
    }
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-2">
        <div>
          <CardTitle className="flex items-center gap-2">
            <Paperclip className="h-4 w-4" aria-hidden="true" />
            <span>Attachments</span>
          </CardTitle>
          <CardDescription>{attachments.length} files</CardDescription>
        </div>

        {allowUpload ? (
          <>
            <input
              ref={fileInputRef}
              type="file"
              aria-label="Upload attachment file"
              className="sr-only"
              onChange={handleFileSelected}
            />
            <Button
              type="button"
              size="sm"
              variant="secondary"
              disabled={uploading}
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{uploading ? `${progress}%` : "Upload"}</span>
            </Button>
          </>
        ) : null}
      </CardHeader>

      <CardContent className="space-y-3">
        {uploading ? (
          <div className="space-y-1" aria-live="polite">
            <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
              <div
                className="h-full bg-primary transition-[width]"
                style={{ width: `${progress}%` }}
              />
            </div>
            <p className="text-xs text-muted-foreground">Uploading... {progress}%</p>
          </div>
        ) : null}

        {uploadError ? (
          <div
            role="alert"
            className="rounded-md border border-danger/30 bg-danger/10 px-3 py-2 text-xs text-danger"
          >
            {uploadError}
          </div>
        ) : null}

        {attachments.length === 0 ? (
          <EmptyState
            title="No attachments"
            description="Upload proposals, contracts, or supporting documents."
          />
        ) : (
          <ul className="divide-y divide-border rounded-md border border-border">
            {attachments.map((att) => (
              <li key={att.id} className="flex items-center justify-between gap-2 px-3 py-2.5">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-foreground">
                    {att.originalFilename}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {formatBytes(att.sizeBytes)} · {att.uploadedBy?.fullName ?? "User"}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    aria-label={`Download ${att.originalFilename}`}
                    onClick={() => void handleDownload(att)}
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  </Button>
                  {allowDelete ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      aria-label={`Delete ${att.originalFilename}`}
                      onClick={() => setDeleteTarget(att)}
                    >
                      <Trash2 className="h-3.5 w-3.5 text-danger" aria-hidden="true" />
                    </Button>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardContent>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        onConfirm={() => void handleConfirmDelete()}
        title="Delete attachment?"
        description={
          deleteTarget
            ? `Remove "${deleteTarget.originalFilename}" from this record?`
            : "Remove this attachment?"
        }
        confirmLabel="Delete"
        destructive
        loading={deleting}
      />
    </Card>
  );
}
