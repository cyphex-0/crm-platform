"use client";

import { Plus, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import {
  DuplicatePolicy,
  LeadSource,
  WebFormFieldType,
  useCreateWebLeadFormMutation,
  useRoutingRulesQuery,
  useUpdateWebLeadFormMutation,
  type WebLeadFormsQuery,
} from "../../graphql/generated";
import { useToast } from "../../providers/toast-provider";
import { Button, Input, ModalDialog } from "../ui";

type FormRow = WebLeadFormsQuery["webLeadForms"][number];

interface FieldDraft {
  key: string;
  label: string;
  type: WebFormFieldType;
  required: boolean;
  enabled: boolean;
  placeholder: string;
}

const DEFAULT_FIELDS: FieldDraft[] = [
  {
    key: "name",
    label: "Full Name",
    type: WebFormFieldType.Text,
    required: true,
    enabled: true,
    placeholder: "Jane Doe",
  },
  {
    key: "email",
    label: "Work Email",
    type: WebFormFieldType.Email,
    required: true,
    enabled: true,
    placeholder: "jane@company.com",
  },
  {
    key: "phone",
    label: "Phone Number",
    type: WebFormFieldType.Phone,
    required: false,
    enabled: true,
    placeholder: "+1 555 000 0000",
  },
  {
    key: "companyName",
    label: "Company",
    type: WebFormFieldType.Text,
    required: false,
    enabled: true,
    placeholder: "Acme Corp",
  },
  {
    key: "message",
    label: "How can we help?",
    type: WebFormFieldType.Textarea,
    required: false,
    enabled: true,
    placeholder: "Tell us about your project…",
  },
];

export function WebFormBuilderModal({
  open,
  onOpenChange,
  form,
  onSaved,
  onSecretIssued,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  form?: FormRow | null;
  onSaved: () => void;
  onSecretIssued: (formName: string, secret: string) => void;
}) {
  const { showToast } = useToast();
  const { data: rulesData } = useRoutingRulesQuery({ fetchPolicy: "cache-first" });
  const [createForm, { loading: creating }] = useCreateWebLeadFormMutation();
  const [updateForm, { loading: updating }] = useUpdateWebLeadFormMutation();

  const [name, setName] = useState("");
  const [heading, setHeading] = useState("Get in touch");
  const [subheading, setSubheading] = useState(
    "Share your details and our team will respond promptly.",
  );
  const [buttonLabel, setButtonLabel] = useState("Submit Inquiry");
  const [accentColor, setAccentColor] = useState("#2563EB");
  const [thankYouMessage, setThankYouMessage] = useState(
    "Thank you! Your inquiry has been received and our team will reach out shortly.",
  );
  const [allowedOriginsText, setAllowedOriginsText] = useState("");
  const [defaultSource, setDefaultSource] = useState<LeadSource>(LeadSource.Website);
  const [routingRuleId, setRoutingRuleId] = useState("");
  const [autoAssign, setAutoAssign] = useState(true);
  const [duplicatePolicy, setDuplicatePolicy] = useState<DuplicatePolicy>(
    DuplicatePolicy.AttachNoteAndNotify,
  );
  const [honeypotFieldName, setHoneypotFieldName] = useState("website_url");
  const [isActive, setIsActive] = useState(true);
  const [fields, setFields] = useState<FieldDraft[]>(DEFAULT_FIELDS);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (form) {
      setName(form.name);
      setHeading(form.stylingJson.heading);
      setSubheading(form.stylingJson.subheading);
      setButtonLabel(form.stylingJson.buttonLabel);
      setAccentColor(form.stylingJson.accentColor);
      setThankYouMessage(form.stylingJson.thankYouMessage);
      setAllowedOriginsText(form.allowedOriginsJson.join("\n"));
      setDefaultSource(form.defaultSource);
      setRoutingRuleId(form.routingRuleId ?? "");
      setAutoAssign(form.autoAssign);
      setDuplicatePolicy(form.duplicatePolicy);
      setHoneypotFieldName(form.honeypotFieldName);
      setIsActive(form.isActive);
      setFields(
        form.fieldsSchemaJson.map((f) => ({
          key: f.key,
          label: f.label,
          type: f.type,
          required: f.required,
          enabled: f.enabled,
          placeholder: f.placeholder ?? "",
        })),
      );
    } else {
      setName("");
      setHeading("Get in touch");
      setSubheading("Share your details and our team will respond promptly.");
      setButtonLabel("Submit Inquiry");
      setAccentColor("#2563EB");
      setThankYouMessage(
        "Thank you! Your inquiry has been received and our team will reach out shortly.",
      );
      setAllowedOriginsText("");
      setDefaultSource(LeadSource.Website);
      setRoutingRuleId("");
      setAutoAssign(true);
      setDuplicatePolicy(DuplicatePolicy.AttachNoteAndNotify);
      setHoneypotFieldName("website_url");
      setIsActive(true);
      setFields(DEFAULT_FIELDS.map((f) => ({ ...f })));
    }
  }, [open, form]);

  const busy = creating || updating;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const allowedOriginsJson = allowedOriginsText
      .split(/\r?\n|,/)
      .map((line) => line.trim())
      .filter(Boolean);

    const fieldsSchemaJson = fields.map((f) => ({
      key: f.key.trim(),
      label: f.label.trim(),
      type: f.type,
      required: f.required,
      enabled: f.enabled,
      placeholder: f.placeholder.trim() || null,
    }));

    const stylingJson = {
      heading: heading.trim(),
      subheading: subheading.trim(),
      buttonLabel: buttonLabel.trim(),
      accentColor: accentColor.trim(),
      thankYouMessage: thankYouMessage.trim(),
    };

    try {
      if (form) {
        await updateForm({
          variables: {
            id: form.id,
            input: {
              name: name.trim(),
              fieldsSchemaJson,
              stylingJson,
              allowedOriginsJson,
              defaultSource,
              routingRuleId: routingRuleId || null,
              autoAssign,
              duplicatePolicy,
              honeypotFieldName: honeypotFieldName.trim(),
              isActive,
            },
          },
        });
        showToast({ title: "Web-to-lead form updated", variant: "success" });
        onOpenChange(false);
        onSaved();
      } else {
        const res = await createForm({
          variables: {
            input: {
              name: name.trim(),
              fieldsSchemaJson,
              stylingJson,
              allowedOriginsJson,
              defaultSource,
              routingRuleId: routingRuleId || null,
              autoAssign,
              duplicatePolicy,
              honeypotFieldName: honeypotFieldName.trim(),
              isActive,
            },
          },
        });
        const secret = res.data?.createWebLeadForm.webhookSecretOnce;
        onOpenChange(false);
        onSaved();
        if (secret) {
          onSecretIssued(name.trim(), secret);
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save form configuration.");
    }
  };

  return (
    <ModalDialog
      open={open}
      onOpenChange={onOpenChange}
      title={form ? "Edit Web-to-Lead Form" : "Create Web-to-Lead Form"}
      description="Configure fields, routing, duplicate handling, and allowed website origins."
    >
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="max-h-[75vh] space-y-4 overflow-y-auto pr-1"
      >
        {error ? (
          <div
            role="alert"
            className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
          >
            {error}
          </div>
        ) : null}

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block space-y-1">
            <span className="text-xs font-medium text-foreground">Form Name</span>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Website Contact Form"
              required
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-medium text-foreground">Lead Source</span>
            <select
              value={defaultSource}
              onChange={(e) => setDefaultSource(e.target.value as LeadSource)}
              className="h-9 w-full rounded-md border border-border bg-background px-2.5 text-sm text-foreground"
            >
              {Object.values(LeadSource).map((src) => (
                <option key={src} value={src}>
                  {src}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block space-y-1">
            <span className="text-xs font-medium text-foreground">Duplicate Policy</span>
            <select
              value={duplicatePolicy}
              onChange={(e) => setDuplicatePolicy(e.target.value as DuplicatePolicy)}
              className="h-9 w-full rounded-md border border-border bg-background px-2.5 text-sm text-foreground"
            >
              <option value={DuplicatePolicy.AttachNoteAndNotify}>
                Attach Note & Notify Owner
              </option>
              <option value={DuplicatePolicy.CreateNewLead}>Always Create New Lead</option>
            </select>
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-medium text-foreground">Routing Rule (Optional)</span>
            <select
              value={routingRuleId}
              onChange={(e) => setRoutingRuleId(e.target.value)}
              className="h-9 w-full rounded-md border border-border bg-background px-2.5 text-sm text-foreground"
            >
              <option value="">Auto-match by priority</option>
              {(rulesData?.routingRules ?? []).map((rule) => (
                <option key={rule.id} value={rule.id}>
                  {rule.name} ({rule.strategy})
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <label className="block space-y-1 sm:col-span-2">
            <span className="text-xs font-medium text-foreground">Form Heading</span>
            <Input value={heading} onChange={(e) => setHeading(e.target.value)} required />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-medium text-foreground">Accent Color</span>
            <Input value={accentColor} onChange={(e) => setAccentColor(e.target.value)} required />
          </label>
        </div>

        <label className="block space-y-1">
          <span className="text-xs font-medium text-foreground">Subheading</span>
          <Input value={subheading} onChange={(e) => setSubheading(e.target.value)} />
        </label>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block space-y-1">
            <span className="text-xs font-medium text-foreground">Submit Button Label</span>
            <Input value={buttonLabel} onChange={(e) => setButtonLabel(e.target.value)} required />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-medium text-foreground">Honeypot Field Key</span>
            <Input
              value={honeypotFieldName}
              onChange={(e) => setHoneypotFieldName(e.target.value)}
              required
            />
          </label>
        </div>

        <label className="block space-y-1">
          <span className="text-xs font-medium text-foreground">Thank-You Message</span>
          <Input
            value={thankYouMessage}
            onChange={(e) => setThankYouMessage(e.target.value)}
            required
          />
        </label>

        <label className="block space-y-1">
          <span className="text-xs font-medium text-foreground">
            Allowed Origins (one HTTPS URL per line)
          </span>
          <textarea
            value={allowedOriginsText}
            onChange={(e) => setAllowedOriginsText(e.target.value)}
            rows={2}
            placeholder="https://example.com"
            className="w-full rounded-md border border-border bg-background px-3 py-2 text-xs text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          />
        </label>

        {/* Fields Editor */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-foreground">Form Fields</span>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() =>
                setFields((prev) => [
                  ...prev,
                  {
                    key: `field_${prev.length + 1}`,
                    label: "New Field",
                    type: WebFormFieldType.Text,
                    required: false,
                    enabled: true,
                    placeholder: "",
                  },
                ])
              }
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Add Field</span>
            </Button>
          </div>
          <div className="space-y-2">
            {fields.map((field, idx) => (
              <div
                key={`${field.key}-${idx}`}
                className="grid grid-cols-1 gap-2 rounded-md border border-border p-2.5 sm:grid-cols-12 sm:items-center"
              >
                <Input
                  value={field.key}
                  aria-label="Field key"
                  onChange={(e) =>
                    setFields((prev) =>
                      prev.map((f, i) => (i === idx ? { ...f, key: e.target.value } : f)),
                    )
                  }
                  className="sm:col-span-3"
                  required
                />
                <Input
                  value={field.label}
                  aria-label="Field label"
                  onChange={(e) =>
                    setFields((prev) =>
                      prev.map((f, i) => (i === idx ? { ...f, label: e.target.value } : f)),
                    )
                  }
                  className="sm:col-span-3"
                  required
                />
                <select
                  aria-label="Field type"
                  value={field.type}
                  onChange={(e) =>
                    setFields((prev) =>
                      prev.map((f, i) =>
                        i === idx ? { ...f, type: e.target.value as WebFormFieldType } : f,
                      ),
                    )
                  }
                  className="h-9 rounded-md border border-border bg-background px-2 text-xs text-foreground sm:col-span-2"
                >
                  {Object.values(WebFormFieldType).map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
                <label className="flex items-center gap-1.5 text-xs sm:col-span-3">
                  <input
                    type="checkbox"
                    checked={field.required}
                    onChange={(e) =>
                      setFields((prev) =>
                        prev.map((f, i) => (i === idx ? { ...f, required: e.target.checked } : f)),
                      )
                    }
                    className="h-3.5 w-3.5 accent-primary"
                  />
                  <span>Required</span>
                </label>
                <button
                  type="button"
                  disabled={fields.length <= 1}
                  aria-label="Remove field"
                  onClick={() => setFields((prev) => prev.filter((_, i) => i !== idx))}
                  className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-destructive disabled:opacity-40 sm:col-span-1 sm:justify-self-end"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap gap-6 pt-1 text-xs font-medium text-foreground">
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={autoAssign}
              onChange={(e) => setAutoAssign(e.target.checked)}
              className="h-4 w-4 accent-primary"
            />
            <span>Auto-assign via Routing Rules</span>
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="h-4 w-4 accent-primary"
            />
            <span>Form Active</span>
          </label>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" disabled={busy}>
            {busy ? "Saving…" : form ? "Save Form" : "Create Form"}
          </Button>
        </div>
      </form>
    </ModalDialog>
  );
}
