"use client";

import { Mail, Pencil, Plus, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { EmailTemplateEditorModal } from "../../../components/email-templates/email-template-editor-modal";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  ErrorFallback,
  SelectField,
  SkeletonTable,
} from "../../../components/ui";
import {
  useEmailTemplatesQuery,
  useSoftDeleteEmailTemplateMutation,
  type EmailTemplatesQuery,
} from "../../../graphql/generated";
import { Permission, hasPermission } from "../../../lib/permissions";
import { useAuth } from "../../../providers/auth-provider";
import { useToast } from "../../../providers/toast-provider";

type TemplateItem = EmailTemplatesQuery["emailTemplates"][number];

export default function EmailTemplatesPage() {
  const { user } = useAuth();
  const { showToast } = useToast();

  const canRead = user ? hasPermission(user.role, Permission.EMAIL_TEMPLATES_READ) : false;
  const canWrite = user ? hasPermission(user.role, Permission.EMAIL_TEMPLATES_WRITE) : false;
  const canDelete = user ? hasPermission(user.role, Permission.EMAIL_TEMPLATES_DELETE) : false;

  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<TemplateItem | null>(null);

  const { data, loading, error, refetch } = useEmailTemplatesQuery({
    skip: !canRead,
    fetchPolicy: "cache-and-network",
  });
  const [softDelete, { loading: deleting }] = useSoftDeleteEmailTemplateMutation();

  const templates = useMemo(() => data?.emailTemplates ?? [], [data?.emailTemplates]);
  const categories = useMemo(
    () => Array.from(new Set(templates.map((t) => t.category))).sort(),
    [templates],
  );
  const filtered = useMemo(
    () =>
      categoryFilter === "ALL"
        ? templates
        : templates.filter((t) => t.category === categoryFilter),
    [templates, categoryFilter],
  );

  if (!canRead) {
    return (
      <ErrorFallback
        title="Access denied"
        message="Your role does not have permission to view email templates."
      />
    );
  }

  if (loading && !data) {
    return <SkeletonTable rows={5} columns={4} />;
  }

  if (error) {
    return (
      <ErrorFallback
        title="Unable to load email templates"
        message={error.message}
        onRetry={() => void refetch()}
      />
    );
  }

  const handleDelete = async (tpl: TemplateItem) => {
    try {
      await softDelete({ variables: { id: tpl.id } });
      showToast({
        title: "Template moved to Recycle Bin",
        description: tpl.name,
        variant: "success",
      });
      void refetch();
    } catch (err) {
      showToast({
        title: "Failed to delete template",
        description: err instanceof Error ? err.message : undefined,
        variant: "error",
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Mail className="h-5 w-5 text-primary" aria-hidden="true" />
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">
              Email Templates
            </h1>
          </div>
          <p className="text-sm text-muted-foreground">
            Reusable sales messaging with HTML-escaped merge tags and live preview.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <SelectField
            aria-label="Filter by category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="w-44"
          >
            <option value="ALL">All categories</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </SelectField>

          {canWrite ? (
            <Button
              type="button"
              onClick={() => {
                setEditingTemplate(null);
                setEditorOpen(true);
              }}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>New Template</span>
            </Button>
          ) : null}
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No email templates yet"
          description="Create reusable templates with merge tags to standardize follow-ups and proposals."
          action={
            canWrite ? (
              <Button
                type="button"
                onClick={() => {
                  setEditingTemplate(null);
                  setEditorOpen(true);
                }}
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Create first template</span>
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((tpl) => (
            <Card key={tpl.id} className="flex flex-col">
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 space-y-1">
                    <CardTitle className="truncate text-base">{tpl.name}</CardTitle>
                    <CardDescription className="truncate">{tpl.subjectTemplate}</CardDescription>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <Badge variant="neutral">{tpl.category}</Badge>
                    <Badge variant={tpl.isShared ? "primary" : "warning"}>
                      {tpl.isShared ? "Shared" : "Private"}
                    </Badge>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="flex flex-1 flex-col justify-between gap-4">
                <p className="line-clamp-3 font-mono text-xs text-muted-foreground">
                  {tpl.bodyHtmlTemplate}
                </p>
                <div className="flex items-center justify-between border-t border-border pt-3 text-xs text-muted-foreground">
                  <span>Updated {new Date(tpl.updatedAt).toLocaleDateString()}</span>
                  <div className="flex items-center gap-1">
                    {canWrite ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        aria-label={`Edit ${tpl.name}`}
                        onClick={() => {
                          setEditingTemplate(tpl);
                          setEditorOpen(true);
                        }}
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      </Button>
                    ) : null}
                    {canDelete ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={deleting}
                        aria-label={`Delete ${tpl.name}`}
                        onClick={() => void handleDelete(tpl)}
                      >
                        <Trash2 className="h-3.5 w-3.5 text-danger" aria-hidden="true" />
                      </Button>
                    ) : null}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <EmailTemplateEditorModal
        open={editorOpen}
        onOpenChange={setEditorOpen}
        template={editingTemplate}
        onSaved={() => void refetch()}
      />
    </div>
  );
}
