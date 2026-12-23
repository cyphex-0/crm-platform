"use client";

import { RefreshCw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  useCreateRenewalDealMutation,
  useOrganizationSettingsQuery,
  usePipelineStagesQuery,
} from "../../graphql/generated";
import { useToast } from "../../providers/toast-provider";
import { Button, Input, ModalDialog, SelectField, Textarea } from "../ui";

export interface CreateRenewalDealModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  companyId: string;
  companyName: string;
  defaultContactId?: string | null;
  defaultSourceDealId?: string | null;
  defaultAmount?: string | null;
  defaultCloseDate?: string | null;
  onCreated?: (dealId: string) => void;
}

export function CreateRenewalDealModal({
  open,
  onOpenChange,
  companyId,
  companyName,
  defaultContactId,
  defaultSourceDealId,
  defaultAmount,
  defaultCloseDate,
  onCreated,
}: CreateRenewalDealModalProps) {
  const router = useRouter();
  const { showToast } = useToast();

  const { data: settingsData } = useOrganizationSettingsQuery({ skip: !open });
  const { data: stagesData } = usePipelineStagesQuery({
    variables: { includeInactive: false },
    skip: !open,
  });
  const [createRenewal, { loading }] = useCreateRenewalDealMutation();

  const openStages = (stagesData?.pipelineStages ?? []).filter((s) => !s.isClosed);
  const defaultCurrency = settingsData?.organizationSettings.defaultCurrency ?? "USD";

  const [title, setTitle] = useState("");
  const [value, setValue] = useState("0");
  const [currency, setCurrency] = useState(defaultCurrency);
  const [stageId, setStageId] = useState("");
  const [expectedCloseDate, setExpectedCloseDate] = useState("");
  const [notes, setNotes] = useState("");

  useEffect(() => {
    if (!open) return;
    setTitle(`${companyName} — Renewal / Upsell`);
    setValue(defaultAmount ?? "0");
    setCurrency(defaultCurrency);
    setExpectedCloseDate(defaultCloseDate ? defaultCloseDate.slice(0, 10) : "");
    setNotes("");
    const preferred = openStages.find((s) => s.isInitialQualified) ?? openStages[0];
    setStageId(preferred?.id ?? "");
  }, [open, companyName, defaultAmount, defaultCloseDate, defaultCurrency]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await createRenewal({
        variables: {
          input: {
            companyId,
            contactId: defaultContactId ?? undefined,
            sourceDealId: defaultSourceDealId ?? undefined,
            stageId: stageId || undefined,
            title: title.trim(),
            value: value.trim() || "0",
            currency: currency.trim().toUpperCase(),
            expectedCloseDate: expectedCloseDate || undefined,
            notes: notes.trim() || undefined,
          },
        },
      });
      const deal = res.data?.createRenewalDeal;
      if (deal) {
        showToast({
          title: "Renewal deal created",
          description: deal.title,
          variant: "success",
        });
        onOpenChange(false);
        onCreated?.(deal.id);
        router.push(`/deals/${deal.id}`);
      }
    } catch (err) {
      showToast({
        title: "Could not create renewal deal",
        description: err instanceof Error ? err.message : undefined,
        variant: "error",
      });
    }
  };

  return (
    <ModalDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Create Renewal / Upsell Deal"
      description={`Spin up a new pipeline deal linked to ${companyName}${defaultSourceDealId ? " and the prior won deal." : "."}`}
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        <div className="space-y-1">
          <label htmlFor="renewal-title" className="text-xs font-medium text-foreground">
            Deal Title
          </label>
          <Input
            id="renewal-title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <label htmlFor="renewal-value" className="text-xs font-medium text-foreground">
              Expected Value
            </label>
            <Input
              id="renewal-value"
              type="text"
              inputMode="decimal"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              required
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="renewal-currency" className="text-xs font-medium text-foreground">
              Currency
            </label>
            <Input
              id="renewal-currency"
              value={currency}
              onChange={(e) => setCurrency(e.target.value.toUpperCase())}
              maxLength={3}
              required
            />
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <label htmlFor="renewal-stage" className="text-xs font-medium text-foreground">
              Starting Stage
            </label>
            <SelectField
              id="renewal-stage"
              value={stageId}
              onChange={(e) => setStageId(e.target.value)}
            >
              {openStages.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </SelectField>
          </div>

          <div className="space-y-1">
            <label htmlFor="renewal-close-date" className="text-xs font-medium text-foreground">
              Expected Close Date
            </label>
            <Input
              id="renewal-close-date"
              type="date"
              value={expectedCloseDate}
              onChange={(e) => setExpectedCloseDate(e.target.value)}
            />
          </div>
        </div>

        <div className="space-y-1">
          <label htmlFor="renewal-notes" className="text-xs font-medium text-foreground">
            Notes
          </label>
          <Textarea
            id="renewal-notes"
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Scope, renewal terms, or upsell opportunity details"
          />
        </div>

        <div className="flex justify-end gap-2 border-t border-border pt-3">
          <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" disabled={loading || !title.trim()}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{loading ? "Creating…" : "Create Renewal Deal"}</span>
          </Button>
        </div>
      </form>
    </ModalDialog>
  );
}
