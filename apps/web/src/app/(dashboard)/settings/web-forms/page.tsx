"use client";

import { Code2, KeyRound, Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  ConfirmDialog,
  EmptyState,
  SkeletonTable,
} from "../../../../components/ui";
import { WebFormBuilderModal } from "../../../../components/web-forms/web-form-builder-modal";
import { WebFormEmbedModal } from "../../../../components/web-forms/web-form-embed-modal";
import { WebFormSecretModal } from "../../../../components/web-forms/web-form-secret-modal";
import {
  useDeleteWebLeadFormMutation,
  useRotateWebLeadFormSecretMutation,
  useWebLeadFormsQuery,
  type WebLeadFormsQuery,
} from "../../../../graphql/generated";
import { Permission, hasPermission } from "../../../../lib/permissions";
import { useAuth } from "../../../../providers/auth-provider";
import { useToast } from "../../../../providers/toast-provider";

type FormRow = WebLeadFormsQuery["webLeadForms"][number];

export default function WebFormsSettingsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const canManage = Boolean(user && hasPermission(user.role, Permission.WEBFORMS_MANAGE));

  const { data, loading, refetch } = useWebLeadFormsQuery({ fetchPolicy: "cache-and-network" });
  const [rotateSecret, { loading: rotating }] = useRotateWebLeadFormSecretMutation();
  const [deleteForm, { loading: deleting }] = useDeleteWebLeadFormMutation();

  const [builderOpen, setBuilderOpen] = useState(false);
  const [editing, setEditing] = useState<FormRow | null>(null);
  const [embedTarget, setEmbedTarget] = useState<FormRow | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<FormRow | null>(null);
  const [secretState, setSecretState] = useState<{ formName: string; secret: string } | null>(null);

  const forms = data?.webLeadForms ?? [];

  const handleRotate = async (form: FormRow) => {
    try {
      const res = await rotateSecret({ variables: { id: form.id } });
      const newSecret = res.data?.rotateWebLeadFormSecret.webhookSecretOnce;
      await refetch();
      if (newSecret) {
        setSecretState({ formName: form.name, secret: newSecret });
      }
      showToast({ title: "Webhook secret rotated", variant: "success" });
    } catch (err) {
      showToast({
        title: "Could not rotate secret",
        description: err instanceof Error ? err.message : "Operation failed.",
        variant: "error",
      });
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteForm({ variables: { id: deleteTarget.id } });
      showToast({ title: "Web-to-lead form deleted", variant: "success" });
      setDeleteTarget(null);
      await refetch();
    } catch (err) {
      showToast({
        title: "Delete failed",
        description: err instanceof Error ? err.message : "Could not delete form.",
        variant: "error",
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Web-to-Lead Forms
          </h1>
          <p className="text-sm text-muted-foreground">
            Capture website inquiries directly into your CRM with routing, deduplication, and signed
            webhooks.
          </p>
        </div>
        {canManage ? (
          <Button
            onClick={() => {
              setEditing(null);
              setBuilderOpen(true);
            }}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>New Form</span>
          </Button>
        ) : null}
      </div>

      {loading && forms.length === 0 ? (
        <SkeletonTable rows={3} columns={4} />
      ) : forms.length === 0 ? (
        <EmptyState
          title="No web-to-lead forms configured"
          description="Build a hosted form, copy the embed snippet, or connect external webhooks."
          action={
            canManage ? (
              <Button
                size="sm"
                onClick={() => {
                  setEditing(null);
                  setBuilderOpen(true);
                }}
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Create first form</span>
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid gap-4">
          {forms.map((form) => (
            <Card key={form.id}>
              <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-base font-semibold text-foreground">{form.name}</h2>
                    <Badge variant={form.isActive ? "success" : "neutral"}>
                      {form.isActive ? "Active" : "Paused"}
                    </Badge>
                    <Badge variant="primary">{form.defaultSource}</Badge>
                  </div>
                  <p className="font-mono text-xs text-muted-foreground">
                    Key: {form.publicKey} • Secret: {form.webhookSecretPreview}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {form.fieldsSchemaJson.length} fields • Policy: {form.duplicatePolicy} •{" "}
                    {form.autoAssign ? "Auto-assigned" : "Unassigned queue"}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Button variant="secondary" size="sm" onClick={() => setEmbedTarget(form)}>
                    <Code2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Embed &amp; URL</span>
                  </Button>
                  {canManage ? (
                    <>
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled={rotating}
                        onClick={() => void handleRotate(form)}
                      >
                        <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Rotate Secret</span>
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        aria-label={`Edit ${form.name}`}
                        onClick={() => {
                          setEditing(form);
                          setBuilderOpen(true);
                        }}
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        aria-label={`Delete ${form.name}`}
                        onClick={() => setDeleteTarget(form)}
                      >
                        <Trash2 className="h-3.5 w-3.5 text-destructive" aria-hidden="true" />
                      </Button>
                    </>
                  ) : null}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <WebFormBuilderModal
        open={builderOpen}
        onOpenChange={setBuilderOpen}
        form={editing}
        onSaved={() => void refetch()}
        onSecretIssued={(formName, secret) => setSecretState({ formName, secret })}
      />

      <WebFormEmbedModal
        open={Boolean(embedTarget)}
        onOpenChange={(open) => {
          if (!open) setEmbedTarget(null);
        }}
        formName={embedTarget?.name ?? ""}
        publicKey={embedTarget?.publicKey ?? null}
      />

      <WebFormSecretModal
        open={Boolean(secretState)}
        onOpenChange={(open) => {
          if (!open) setSecretState(null);
        }}
        formName={secretState?.formName ?? ""}
        secret={secretState?.secret ?? null}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Delete Web-to-Lead Form"
        description={`Permanently remove "${deleteTarget?.name ?? ""}"? Any websites embedding this key will stop accepting submissions.`}
        confirmLabel="Delete Form"
        destructive
        loading={deleting}
        onConfirm={() => void handleDelete()}
      />
    </div>
  );
}
