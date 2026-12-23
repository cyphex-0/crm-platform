"use client";

import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { Braces, Eye, Save } from "lucide-react";
import { useEffect, useState } from "react";
import {
  useCreateEmailTemplateMutation,
  usePreviewRenderedTemplateLazyQuery,
  useUpdateEmailTemplateMutation,
  type EmailTemplatesQuery,
} from "../../graphql/generated";
import { useToast } from "../../providers/toast-provider";
import { Button, Input, ModalDialog, Textarea } from "../ui";

const MERGE_TAGS = [
  { key: "contact_name", label: "Contact Full Name" },
  { key: "contact_first_name", label: "Contact First Name" },
  { key: "contact_email", label: "Contact Email" },
  { key: "company_name", label: "Company Name" },
  { key: "deal_title", label: "Deal Title" },
  { key: "deal_value", label: "Deal Value" },
  { key: "deal_currency", label: "Deal Currency" },
  { key: "quotation_number", label: "Quotation Number" },
  { key: "quotation_total", label: "Quotation Total" },
  { key: "sender_name", label: "Sender Name" },
  { key: "sender_email", label: "Sender Email" },
  { key: "organization_name", label: "Organization Name" },
] as const;

type EmailTemplateItem = EmailTemplatesQuery["emailTemplates"][number];

export interface EmailTemplateEditorModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  template: EmailTemplateItem | null;
  onSaved: () => void;
}

export function EmailTemplateEditorModal({
  open,
  onOpenChange,
  template,
  onSaved,
}: EmailTemplateEditorModalProps) {
  const { showToast } = useToast();

  const [name, setName] = useState("");
  const [category, setCategory] = useState("Proposals");
  const [subjectTemplate, setSubjectTemplate] = useState("");
  const [bodyHtmlTemplate, setBodyHtmlTemplate] = useState("");
  const [isShared, setIsShared] = useState(true);
  const [activeField, setActiveField] = useState<"subject" | "body">("body");
  const [previewOpen, setPreviewOpen] = useState(false);

  const [createTemplate, { loading: creating }] = useCreateEmailTemplateMutation();
  const [updateTemplate, { loading: updating }] = useUpdateEmailTemplateMutation();
  const [runPreview, { data: previewData, loading: previewLoading, error: previewError }] =
    usePreviewRenderedTemplateLazyQuery({ fetchPolicy: "network-only" });

  useEffect(() => {
    if (!open) return;
    if (template) {
      setName(template.name);
      setCategory(template.category);
      setSubjectTemplate(template.subjectTemplate);
      setBodyHtmlTemplate(template.bodyHtmlTemplate);
      setIsShared(template.isShared);
    } else {
      setName("");
      setCategory("Proposals");
      setSubjectTemplate("Proposal for {{company_name}}");
      setBodyHtmlTemplate(
        "<p>Hi {{contact_first_name}},</p>\n<p>Please find our proposal for {{deal_title}} ({{deal_currency}} {{deal_value}}).</p>\n<p>Best regards,<br/>{{sender_name}}</p>",
      );
      setIsShared(true);
    }
    setPreviewOpen(false);
  }, [open, template]);

  const insertMergeTag = (tagKey: string) => {
    const token = `{{${tagKey}}}`;
    if (activeField === "subject") {
      const el = document.getElementById("tpl-subject") as HTMLInputElement | null;
      if (!el) {
        setSubjectTemplate((prev) => `${prev}${token}`);
        return;
      }
      const start = el.selectionStart ?? subjectTemplate.length;
      const end = el.selectionEnd ?? subjectTemplate.length;
      const next = `${subjectTemplate.slice(0, start)}${token}${subjectTemplate.slice(end)}`;
      setSubjectTemplate(next);
      requestAnimationFrame(() => {
        el.focus();
        el.setSelectionRange(start + token.length, start + token.length);
      });
      return;
    }

    const el = document.getElementById("tpl-body") as HTMLTextAreaElement | null;
    if (!el) {
      setBodyHtmlTemplate((prev) => `${prev}${token}`);
      return;
    }
    const start = el.selectionStart ?? bodyHtmlTemplate.length;
    const end = el.selectionEnd ?? bodyHtmlTemplate.length;
    const next = `${bodyHtmlTemplate.slice(0, start)}${token}${bodyHtmlTemplate.slice(end)}`;
    setBodyHtmlTemplate(next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + token.length, start + token.length);
    });
  };

  const handlePreview = async () => {
    setPreviewOpen(true);
    await runPreview({
      variables: {
        input: {
          subjectTemplate,
          bodyHtmlTemplate,
        },
      },
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (template) {
        await updateTemplate({
          variables: {
            id: template.id,
            input: {
              name: name.trim(),
              category: category.trim(),
              subjectTemplate: subjectTemplate.trim(),
              bodyHtmlTemplate,
              isShared,
            },
          },
        });
        showToast({ title: "Template updated", variant: "success" });
      } else {
        await createTemplate({
          variables: {
            input: {
              name: name.trim(),
              category: category.trim(),
              subjectTemplate: subjectTemplate.trim(),
              bodyHtmlTemplate,
              isShared,
            },
          },
        });
        showToast({ title: "Template created", variant: "success" });
      }
      onOpenChange(false);
      onSaved();
    } catch (err) {
      showToast({
        title: "Failed to save template",
        description: err instanceof Error ? err.message : undefined,
        variant: "error",
      });
    }
  };

  const saving = creating || updating;

  return (
    <ModalDialog
      open={open}
      onOpenChange={onOpenChange}
      title={template ? "Edit Email Template" : "New Email Template"}
      description="Use dynamic merge tags with HTML escaping for safe, personalized outreach."
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <label htmlFor="tpl-name" className="text-xs font-medium text-foreground">
              Template Name
            </label>
            <Input
              id="tpl-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Proposal Follow-Up"
              required
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="tpl-category" className="text-xs font-medium text-foreground">
              Category
            </label>
            <Input
              id="tpl-category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="Proposals, Follow-Up, Renewals..."
              required
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-medium text-muted-foreground">
            Insert merge tag into active field ({activeField})
          </span>
          <div className="flex items-center gap-2">
            <DropdownMenu.Root>
              <DropdownMenu.Trigger asChild>
                <Button type="button" variant="secondary" size="sm">
                  <Braces className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Insert Merge Tag</span>
                </Button>
              </DropdownMenu.Trigger>
              <DropdownMenu.Portal>
                <DropdownMenu.Content
                  align="end"
                  sideOffset={4}
                  className="z-50 max-h-64 w-56 overflow-y-auto rounded-md border border-border bg-card p-1 shadow-lg"
                >
                  {MERGE_TAGS.map((tag) => (
                    <DropdownMenu.Item
                      key={tag.key}
                      onSelect={() => insertMergeTag(tag.key)}
                      className="flex cursor-pointer items-center justify-between rounded px-2.5 py-1.5 text-xs text-foreground outline-none hover:bg-muted focus:bg-muted"
                    >
                      <span>{tag.label}</span>
                      <code className="text-[11px] text-muted-foreground">{`{{${tag.key}}}`}</code>
                    </DropdownMenu.Item>
                  ))}
                </DropdownMenu.Content>
              </DropdownMenu.Portal>
            </DropdownMenu.Root>

            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => void handlePreview()}
            >
              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Live Preview</span>
            </Button>
          </div>
        </div>

        <div className="space-y-1">
          <label htmlFor="tpl-subject" className="text-xs font-medium text-foreground">
            Subject Template
          </label>
          <Input
            id="tpl-subject"
            value={subjectTemplate}
            onFocus={() => setActiveField("subject")}
            onChange={(e) => setSubjectTemplate(e.target.value)}
            placeholder="Proposal for {{company_name}}"
            required
          />
        </div>

        <div className="space-y-1">
          <label htmlFor="tpl-body" className="text-xs font-medium text-foreground">
            HTML Body Template
          </label>
          <Textarea
            id="tpl-body"
            rows={7}
            value={bodyHtmlTemplate}
            onFocus={() => setActiveField("body")}
            onChange={(e) => setBodyHtmlTemplate(e.target.value)}
            className="font-mono text-xs"
            required
          />
        </div>

        <label className="flex cursor-pointer items-center gap-2 text-sm text-foreground">
          <input
            type="checkbox"
            checked={isShared}
            onChange={(e) => setIsShared(e.target.checked)}
            className="h-4 w-4 rounded border-border text-primary focus:ring-2 focus:ring-primary"
          />
          <span>Share template with everyone in workspace</span>
        </label>

        {previewOpen ? (
          <div className="space-y-2 rounded-md border border-border bg-muted/40 p-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Rendered Preview (Sample Data)
            </p>
            {previewLoading ? (
              <p className="text-xs text-muted-foreground">Rendering sanitized preview…</p>
            ) : previewError ? (
              <p className="text-xs text-danger">{previewError.message}</p>
            ) : previewData?.previewRenderedTemplate ? (
              <div className="space-y-2">
                <p className="text-sm font-medium text-foreground">
                  Subject: {previewData.previewRenderedTemplate.subject}
                </p>
                <div className="whitespace-pre-wrap rounded border border-border bg-card p-3 text-xs text-foreground">
                  {previewData.previewRenderedTemplate.bodyText}
                </div>
              </div>
            ) : null}
          </div>
        ) : null}

        <div className="flex justify-end gap-2 border-t border-border pt-3">
          <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={saving || !name.trim() || !subjectTemplate.trim() || !bodyHtmlTemplate.trim()}
          >
            <Save className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{saving ? "Saving…" : template ? "Update Template" : "Create Template"}</span>
          </Button>
        </div>
      </form>
    </ModalDialog>
  );
}
