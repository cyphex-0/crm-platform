"use client";

import { ApolloError } from "@apollo/client";
import { AlertCircle, Mail, Send, Sparkles } from "lucide-react";
import { createContext, useContext, useState, type ReactNode } from "react";
import {
  type AiSummaryEntityType,
  EmailDraftIntent,
  EmailDraftTone,
  useDraftSalesEmailMutation,
  useSendSalesEmailMutation,
} from "../../graphql/generated";
import { useToast } from "../../providers/toast-provider";
import { Button, Input, ModalDialog, SelectField } from "../ui";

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
  modelMeta: string | null;
  errorState: { title: string; message: string } | null;
  generating: boolean;
  sending: boolean;
  hasDraft: boolean;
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
          "AI Copilot is disabled or temporarily paused on this environment. You can still compose and send manually below.",
      };
    }
  }
  return {
    title: "Could not generate draft",
    message: error instanceof Error ? error.message : "An unexpected error occurred.",
  };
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
            Intent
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
          placeholder="e.g. Mention Q1 onboarding availability"
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button type="button" size="sm" disabled={generating} onClick={() => void onGenerate()}>
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{generating ? "Generating..." : "Generate Draft"}</span>
        </Button>
        {modelMeta ? (
          <span className="text-[11px] text-muted-foreground">Drafted by {modelMeta}</span>
        ) : null}
      </div>

      {errorState ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-md border border-destructive/30 bg-destructive/10 p-2.5 text-xs text-destructive"
        >
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <div>
            <p className="font-semibold">{errorState.title}</p>
            <p className="mt-0.5">{errorState.message}</p>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function DraftPreviewEditor() {
  const { toEmail, setToEmail, subject, setSubject, bodyText, setBodyText } =
    useDraftEmailContext();

  return (
    <div className="space-y-3">
      <div className="space-y-1">
        <label htmlFor="ai-email-to" className="text-xs font-medium text-foreground">
          To
        </label>
        <Input
          id="ai-email-to"
          type="email"
          value={toEmail}
          onChange={(e) => setToEmail(e.target.value)}
          placeholder="recipient@company.com"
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
        <textarea
          id="ai-email-body"
          rows={7}
          value={bodyText}
          onChange={(e) => setBodyText(e.target.value)}
          placeholder="Write your email or generate a grounded draft above..."
          required
          className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        />
      </div>
    </div>
  );
}

function DraftActions() {
  const { sending, toEmail, subject, bodyText, onSend, onClose } = useDraftEmailContext();
  const canSend = Boolean(toEmail.trim() && subject.trim() && bodyText.trim());
  return (
    <div className="flex justify-end gap-2 border-t border-border pt-3">
      <Button type="button" variant="secondary" onClick={onClose}>
        Cancel
      </Button>
      <Button type="button" disabled={!canSend || sending} onClick={() => void onSend()}>
        <Send className="h-3.5 w-3.5" aria-hidden="true" />
        <span>{sending ? "Queueing..." : "Send & Auto-Log"}</span>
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
  const [modelMeta, setModelMeta] = useState<string | null>(null);
  const [errorState, setErrorState] = useState<{ title: string; message: string } | null>(null);

  const [draftEmail, { loading: generating }] = useDraftSalesEmailMutation();
  const [sendEmail, { loading: sending }] = useSendSalesEmailMutation();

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
      await sendEmail({
        variables: {
          input: {
            entityType,
            entityId,
            toEmail: toEmail.trim(),
            subject: subject.trim(),
            bodyText: bodyText.trim(),
          },
        },
      });
      showToast({
        title: "Email queued & logged",
        description: "Dispatched via email outbox and recorded on the timeline.",
        variant: "success",
      });
      setSubject("");
      setBodyText("");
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
    modelMeta,
    errorState,
    generating,
    sending,
    hasDraft: Boolean(subject || bodyText),
    onGenerate,
    onSend,
    onClose: () => handleOpenChange(false),
  };

  return (
    <ModalDialog
      open={open}
      onOpenChange={handleOpenChange}
      title="Draft Sales Email"
      description="Generate a grounded draft from recent CRM history, edit inline, and queue to send."
    >
      <DraftEmailContext.Provider value={value}>
        <div className="space-y-4">
          {children ?? (
            <>
              <DraftControls />
              <DraftPreviewEditor />
              <DraftActions />
            </>
          )}
        </div>
      </DraftEmailContext.Provider>
    </ModalDialog>
  );
}

DraftEmailModal.Controls = DraftControls;
DraftEmailModal.Preview = DraftPreviewEditor;
DraftEmailModal.Actions = DraftActions;

export function DraftWithAiButton({ onClick }: { onClick: () => void }) {
  return (
    <Button type="button" variant="secondary" size="sm" onClick={onClick}>
      <Mail className="h-3.5 w-3.5" aria-hidden="true" />
      <span>Draft with AI</span>
    </Button>
  );
}
