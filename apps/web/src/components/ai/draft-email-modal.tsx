"use client";

import { ApolloError } from "@apollo/client";
import { AlertCircle, FileText, Link2, Mail, Send, Sparkles } from "lucide-react";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import {
  AiSummaryEntityType,
  EmailDraftIntent,
  EmailDraftTone,
  useDraftSalesEmailMutation,
  useEmailTemplatesQuery,
  usePreviewRenderedTemplateLazyQuery,
  useQuotationsByDealQuery,
  useSendSalesEmailMutation,
} from "../../graphql/generated";
import { useToast } from "../../providers/toast-provider";
import { Button, Input, ModalDialog, SelectField, Textarea } from "../ui";

interface ComposerTemplateOption {
  id: string;
  name: string;
  category: string;
}

interface ComposerQuotationOption {
  id: string;
  quoteNumber: string;
  version: number;
  currency: string;
  grandTotal: string;
}

interface DraftEmailContextValue {
  intent: EmailDraftIntent;
  setIntent: (v: EmailDraftIntent) => void;
  tone: EmailDraftTone;
  setTone: (v: EmailDraftTone) => void;
  customIntent: string;
  setCustomIntent: (v: string) => void;
  additionalNotes: string;
  setAdditionalNotes: (v: string) => void;
  toEmail: string;
  setToEmail: (v: string) => void;
  subject: string;
  setSubject: (v: string) => void;
  bodyText: string;
  setBodyText: (v: string) => void;
  bodyHtml: string | null;
  setBodyHtml: (v: string | null) => void;
  templateId: string;
  templates: ComposerTemplateOption[];
  templatesLoading: boolean;
  onSelectTemplate: (id: string) => Promise<void>;
  quotationId: string;
  setQuotationId: (id: string) => void;
  includeQuotationLink: boolean;
  setIncludeQuotationLink: (v: boolean) => void;
  quotations: ComposerQuotationOption[];
  trackOpens: boolean;
  setTrackOpens: (v: boolean) => void;
  modelMeta: string | null;
  errorState: { title: string; message: string } | null;
  generating: boolean;
  sending: boolean;
  applyingTemplate: boolean;
  onGenerate: () => Promise<void>;
  onSend: () => Promise<void>;
  onClose: () => void;
}

const DraftEmailContext = createContext<DraftEmailContextValue | null>(null);

function useDraftEmailContext(): DraftEmailContextValue {
  const ctx = useContext(DraftEmailContext);
  if (!ctx) throw new Error("DraftEmailModal subcomponents must render inside DraftEmailModal");
  return ctx;
}

function mapAiError(error: unknown): { title: string; message: string } {
  if (error instanceof ApolloError) {
    const ext = error.graphQLErrors[0]?.extensions;
    const code = ext?.code;
    const httpStatus = ext?.httpStatus;
    if (httpStatus === 429 || code === "RATE_LIMITED") {
      return {
        title: "Hourly AI limit reached",
        message:
          error.message || "You have reached your hourly AI drafting limit. Try again later.",
      };
    }
    if (httpStatus === 503 || code === "SERVICE_UNAVAILABLE") {
      return {
        title: "AI Copilot unavailable",
        message:
          error.message ||
          "AI Copilot is disabled or temporarily paused on this environment. You can still pick a template or compose manually below.",
      };
    }
  }
  return {
    title: "Could not generate draft",
    message: error instanceof Error ? error.message : "An unexpected error occurred.",
  };
}

function TemplatePicker() {
  const { templateId, templates, templatesLoading, applyingTemplate, onSelectTemplate } =
    useDraftEmailContext();

  return (
    <div className="space-y-1.5 rounded-md border border-border bg-muted/20 p-3">
      <div className="flex items-center justify-between gap-2">
        <label
          htmlFor="composer-template-picker"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-foreground"
        >
          <FileText className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
          <span>Start from Email Template</span>
        </label>
        {applyingTemplate ? (
          <span className="text-[11px] text-muted-foreground">Applying merge tags…</span>
        ) : null}
      </div>
      <SelectField
        id="composer-template-picker"
        value={templateId}
        disabled={templatesLoading || applyingTemplate}
        onChange={(e) => void onSelectTemplate(e.target.value)}
      >
        <option value="">
          {templatesLoading ? "Loading templates…" : "None (blank or AI draft)"}
        </option>
        {templates.map((tpl) => (
          <option key={tpl.id} value={tpl.id}>
            [{tpl.category}] {tpl.name}
          </option>
        ))}
      </SelectField>
    </div>
  );
}

function DraftControls() {
  const {
    intent,
    setIntent,
    tone,
    setTone,
    customIntent,
    setCustomIntent,
    additionalNotes,
    setAdditionalNotes,
    generating,
    onGenerate,
    errorState,
    modelMeta,
  } = useDraftEmailContext();

  return (
    <div className="space-y-3 rounded-md border border-border bg-muted/30 p-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <label htmlFor="ai-email-intent" className="text-xs font-medium text-foreground">
            AI Intent
          </label>
          <SelectField
            id="ai-email-intent"
            value={intent}
            onChange={(e) => setIntent(e.target.value as EmailDraftIntent)}
          >
            <option value={EmailDraftIntent.FollowUp}>Follow Up</option>
            <option value={EmailDraftIntent.ProposalCover}>Proposal Cover</option>
            <option value={EmailDraftIntent.MeetingRecap}>Meeting Recap</option>
            <option value={EmailDraftIntent.ReEngagement}>Re-engagement</option>
            <option value={EmailDraftIntent.Custom}>Custom</option>
          </SelectField>
        </div>

        <div className="space-y-1">
          <label htmlFor="ai-email-tone" className="text-xs font-medium text-foreground">
            Tone
          </label>
          <SelectField
            id="ai-email-tone"
            value={tone}
            onChange={(e) => setTone(e.target.value as EmailDraftTone)}
          >
            <option value={EmailDraftTone.Professional}>Professional</option>
            <option value={EmailDraftTone.Friendly}>Friendly</option>
            <option value={EmailDraftTone.Concise}>Concise</option>
          </SelectField>
        </div>
      </div>

      {intent === EmailDraftIntent.Custom ? (
        <div className="space-y-1">
          <label htmlFor="ai-email-custom-intent" className="text-xs font-medium text-foreground">
            Custom Goal
          </label>
          <Input
            id="ai-email-custom-intent"
            value={customIntent}
            onChange={(e) => setCustomIntent(e.target.value)}
            placeholder="Describe what this email should accomplish"
          />
        </div>
      ) : null}

      <div className="space-y-1">
        <label htmlFor="ai-email-notes" className="text-xs font-medium text-foreground">
          Optional Guidance
        </label>
        <Input
          id="ai-email-notes"
          value={additionalNotes}
          onChange={(e) => setAdditionalNotes(e.target.value)}
          placeholder="e.g. Mention Thursday 3 PM demo availability"
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button type="button" size="sm" onClick={() => void onGenerate()} disabled={generating}>
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{generating ? "Drafting…" : "Draft with AI"}</span>
        </Button>
        {modelMeta ? (
          <span className="text-[11px] text-muted-foreground">Drafted via {modelMeta}</span>
        ) : null}
      </div>

      {errorState ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-md border border-danger/40 bg-danger/10 p-2.5 text-xs text-danger"
        >
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <div>
            <p className="font-semibold">{errorState.title}</p>
            <p>{errorState.message}</p>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function TrackedLinksSection() {
  const {
    quotations,
    quotationId,
    setQuotationId,
    includeQuotationLink,
    setIncludeQuotationLink,
    trackOpens,
    setTrackOpens,
  } = useDraftEmailContext();

  return (
    <div className="space-y-2.5 rounded-md border border-border bg-card p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-foreground">
          <Link2 className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
          <span>Engagement Tracking</span>
        </span>
        <label className="flex cursor-pointer items-center gap-2 text-xs text-foreground">
          <input
            type="checkbox"
            checked={trackOpens}
            onChange={(e) => setTrackOpens(e.target.checked)}
            className="h-3.5 w-3.5 rounded border-border text-primary focus:ring-2 focus:ring-primary"
          />
          <span>Track opens (1x1 pixel)</span>
        </label>
      </div>

      {quotations.length > 0 ? (
        <div className="space-y-2">
          <label className="flex cursor-pointer items-center gap-2 text-xs text-foreground">
            <input
              type="checkbox"
              checked={includeQuotationLink}
              onChange={(e) => setIncludeQuotationLink(e.target.checked)}
              className="h-3.5 w-3.5 rounded border-border text-primary focus:ring-2 focus:ring-primary"
            />
            <span>Attach tracked quotation PDF link</span>
          </label>
          {includeQuotationLink ? (
            <SelectField
              aria-label="Select quotation to link"
              value={quotationId}
              onChange={(e) => setQuotationId(e.target.value)}
            >
              <option value="">Choose quotation…</option>
              {quotations.map((q) => (
                <option key={q.id} value={q.id}>
                  {q.quoteNumber} v{q.version} — {q.currency}{" "}
                  {Number(q.grandTotal).toLocaleString()}
                </option>
              ))}
            </SelectField>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function DraftPreviewEditor() {
  const { toEmail, setToEmail, subject, setSubject, bodyText, setBodyText, setBodyHtml } =
    useDraftEmailContext();

  return (
    <div className="space-y-3">
      <div className="space-y-1">
        <label htmlFor="ai-email-to" className="text-xs font-medium text-foreground">
          Recipient Email
        </label>
        <Input
          id="ai-email-to"
          type="email"
          value={toEmail}
          onChange={(e) => setToEmail(e.target.value)}
          placeholder="prospect@company.com"
          required
        />
      </div>

      <div className="space-y-1">
        <label htmlFor="ai-email-subject" className="text-xs font-medium text-foreground">
          Subject
        </label>
        <Input
          id="ai-email-subject"
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          placeholder="Email subject line"
          required
        />
      </div>

      <div className="space-y-1">
        <label htmlFor="ai-email-body" className="text-xs font-medium text-foreground">
          Message Body
        </label>
        <Textarea
          id="ai-email-body"
          rows={6}
          value={bodyText}
          onChange={(e) => {
            setBodyText(e.target.value);
            // Once user edits plain text directly, re-derive safe HTML on send.
            setBodyHtml(null);
          }}
          placeholder="Pick a template, generate a draft with AI, or compose directly..."
          required
        />
      </div>
    </div>
  );
}

function DraftActions() {
  const { toEmail, subject, bodyText, sending, onSend, onClose } = useDraftEmailContext();
  const canSend = Boolean(toEmail.trim() && subject.trim() && bodyText.trim());
  return (
    <div className="flex justify-end gap-2 border-t border-border pt-3">
      <Button type="button" variant="secondary" onClick={onClose}>
        Cancel
      </Button>
      <Button type="button" disabled={!canSend || sending} onClick={() => void onSend()}>
        <Send className="h-3.5 w-3.5" aria-hidden="true" />
        <span>{sending ? "Sending…" : "Send & Track"}</span>
      </Button>
    </div>
  );
}

export interface DraftEmailModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  entityType: AiSummaryEntityType;
  entityId: string;
  defaultToEmail?: string | null;
  onSent?: () => void;
  children?: ReactNode;
}

export function DraftEmailModal({
  open,
  onOpenChange,
  entityType,
  entityId,
  defaultToEmail,
  onSent,
  children,
}: DraftEmailModalProps) {
  const { showToast } = useToast();
  const [intent, setIntent] = useState<EmailDraftIntent>(EmailDraftIntent.FollowUp);
  const [tone, setTone] = useState<EmailDraftTone>(EmailDraftTone.Professional);
  const [customIntent, setCustomIntent] = useState("");
  const [additionalNotes, setAdditionalNotes] = useState("");
  const [toEmail, setToEmail] = useState(defaultToEmail ?? "");
  const [subject, setSubject] = useState("");
  const [bodyText, setBodyText] = useState("");
  const [bodyHtml, setBodyHtml] = useState<string | null>(null);
  const [templateId, setTemplateId] = useState("");
  const [quotationId, setQuotationId] = useState("");
  const [includeQuotationLink, setIncludeQuotationLink] = useState(false);
  const [trackOpens, setTrackOpens] = useState(true);
  const [modelMeta, setModelMeta] = useState<string | null>(null);
  const [errorState, setErrorState] = useState<{ title: string; message: string } | null>(null);

  // Parallel fetches when modal opens (zero waterfalls).
  const { data: templatesData, loading: templatesLoading } = useEmailTemplatesQuery({
    skip: !open,
    fetchPolicy: "cache-and-network",
  });
  const { data: quotesData } = useQuotationsByDealQuery({
    variables: { dealId: entityId },
    skip: !open || entityType !== AiSummaryEntityType.Deal,
    fetchPolicy: "cache-and-network",
  });
  const [previewTemplate, { loading: applyingTemplate }] = usePreviewRenderedTemplateLazyQuery({
    fetchPolicy: "network-only",
  });
  const [draftEmail, { loading: generating }] = useDraftSalesEmailMutation();
  const [sendEmail, { loading: sending }] = useSendSalesEmailMutation();

  useEffect(() => {
    if (open && !toEmail && defaultToEmail) {
      setToEmail(defaultToEmail);
    }
  }, [open, toEmail, defaultToEmail]);

  const onSelectTemplate = async (nextId: string) => {
    setTemplateId(nextId);
    setErrorState(null);
    if (!nextId) return;
    try {
      const res = await previewTemplate({
        variables: {
          input: {
            templateId: nextId,
            entityType,
            entityId,
            quotationId: includeQuotationLink && quotationId ? quotationId : undefined,
          },
        },
      });
      const rendered = res.data?.previewRenderedTemplate;
      if (rendered) {
        setSubject(rendered.subject);
        setBodyText(rendered.bodyText);
        setBodyHtml(rendered.bodyHtml);
        setModelMeta(null);
      }
    } catch (error) {
      setErrorState({
        title: "Could not apply template",
        message: error instanceof Error ? error.message : "Failed to render merge tags.",
      });
    }
  };

  const onGenerate = async () => {
    setErrorState(null);
    try {
      const res = await draftEmail({
        variables: {
          input: {
            entityType,
            entityId,
            intent,
            tone,
            customIntent:
              intent === EmailDraftIntent.Custom ? customIntent.trim() || undefined : undefined,
            additionalNotes: additionalNotes.trim() || undefined,
          },
        },
      });
      const result = res.data?.draftSalesEmail;
      if (result) {
        setSubject(result.subject);
        setBodyText(result.bodyText);
        setBodyHtml(result.bodyHtml);
        if (!toEmail && result.suggestedToEmail) {
          setToEmail(result.suggestedToEmail);
        }
        setModelMeta(`${result.model} (${result.provider})`);
      }
    } catch (error) {
      setErrorState(mapAiError(error));
    }
  };

  const onSend = async () => {
    setErrorState(null);
    try {
      const res = await sendEmail({
        variables: {
          input: {
            entityType,
            entityId,
            toEmail: toEmail.trim(),
            subject: subject.trim(),
            bodyText: bodyText.trim(),
            bodyHtml: bodyHtml ?? undefined,
            templateId: templateId || undefined,
            quotationId: includeQuotationLink && quotationId ? quotationId : undefined,
            includeQuotationLink: Boolean(includeQuotationLink && quotationId),
            trackOpens,
          },
        },
      });
      const result = res.data?.sendSalesEmail;
      if (result?.status === "SENT") {
        showToast({
          title: "Email sent & tracked",
          description: "Delivered to recipient with engagement tracking and logged on timeline.",
          variant: "success",
        });
      } else {
        showToast({
          title: "Email logged, delivery failed",
          description:
            result?.deliveryError ??
            "Could not deliver email immediately; verify your email provider configuration.",
          variant: "error",
        });
      }
      setSubject("");
      setBodyText("");
      setBodyHtml(null);
      setTemplateId("");
      setIncludeQuotationLink(false);
      setQuotationId("");
      setModelMeta(null);
      onOpenChange(false);
      onSent?.();
    } catch (error) {
      setErrorState({
        title: "Could not send email",
        message: error instanceof Error ? error.message : "Verify the recipient and try again.",
      });
    }
  };

  const handleOpenChange = (next: boolean) => {
    if (next && !toEmail && defaultToEmail) {
      setToEmail(defaultToEmail);
    }
    if (!next) {
      setErrorState(null);
    }
    onOpenChange(next);
  };

  const value: DraftEmailContextValue = {
    intent,
    setIntent,
    tone,
    setTone,
    customIntent,
    setCustomIntent,
    additionalNotes,
    setAdditionalNotes,
    toEmail,
    setToEmail,
    subject,
    setSubject,
    bodyText,
    setBodyText,
    bodyHtml,
    setBodyHtml,
    templateId,
    templates: templatesData?.emailTemplates ?? [],
    templatesLoading,
    onSelectTemplate,
    quotationId,
    setQuotationId,
    includeQuotationLink,
    setIncludeQuotationLink,
    quotations: quotesData?.quotationsByDeal ?? [],
    trackOpens,
    setTrackOpens,
    modelMeta,
    errorState,
    generating,
    sending,
    applyingTemplate,
    onGenerate,
    onSend,
    onClose: () => handleOpenChange(false),
  };

  return (
    <ModalDialog
      open={open}
      onOpenChange={handleOpenChange}
      title="Email Composer"
      description="Start from a template or AI draft, attach tracked quotation links, and log automatically."
    >
      <DraftEmailContext.Provider value={value}>
        <div className="space-y-3">
          {children ?? (
            <>
              <TemplatePicker />
              <DraftControls />
              <TrackedLinksSection />
              <DraftPreviewEditor />
              <DraftActions />
            </>
          )}
        </div>
      </DraftEmailContext.Provider>
    </ModalDialog>
  );
}

DraftEmailModal.TemplatePicker = TemplatePicker;
DraftEmailModal.Controls = DraftControls;
DraftEmailModal.TrackedLinks = TrackedLinksSection;
DraftEmailModal.Preview = DraftPreviewEditor;
DraftEmailModal.Actions = DraftActions;

export function DraftWithAiButton({ onClick }: { onClick: () => void }) {
  return (
    <Button type="button" variant="secondary" size="sm" onClick={onClick}>
      <Mail className="h-3.5 w-3.5" aria-hidden="true" />
      <span>Email / AI Draft</span>
    </Button>
  );
}
