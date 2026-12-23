"use client";

import { CalendarClock, Edit3, RefreshCw } from "lucide-react";
import { useState } from "react";
import { CompanyLifecycleStatus, useUpdateCompanyLifecycleMutation } from "../../graphql/generated";
import { useToast } from "../../providers/toast-provider";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
  ModalDialog,
  SelectField,
} from "../ui";
import { CreateRenewalDealModal } from "./create-renewal-deal-modal";

function getCountdownBadge(contractEndDate?: string | null): {
  label: string;
  variant: "success" | "warning" | "destructive" | "neutral";
} | null {
  if (!contractEndDate) return null;
  const end = new Date(`${contractEndDate.slice(0, 10)}T00:00:00Z`);
  const now = new Date();
  const todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const days = Math.round((end.getTime() - todayUtc) / (24 * 60 * 60 * 1000));
  if (days < 0) {
    return { label: `Overdue ${Math.abs(days)}d`, variant: "destructive" };
  }
  if (days <= 7) {
    return { label: `Due in ${days}d`, variant: "destructive" };
  }
  if (days <= 30) {
    return { label: `Due in ${days}d`, variant: "warning" };
  }
  return { label: `${days}d remaining`, variant: "success" };
}

function lifecycleLabel(status: CompanyLifecycleStatus): string {
  switch (status) {
    case CompanyLifecycleStatus.ActiveCustomer:
      return "Active Customer";
    case CompanyLifecycleStatus.Churned:
      return "Churned";
    case CompanyLifecycleStatus.Inactive:
      return "Inactive";
    default:
      return "Prospect";
  }
}

export interface ContractRenewalCardProps {
  companyId: string;
  companyName: string;
  version: number;
  lifecycleStatus: CompanyLifecycleStatus;
  contractStartDate?: string | null;
  contractEndDate?: string | null;
  expectedRenewalAmount?: string | null;
  renewalAlertTierSent?: string | null;
  defaultContactId?: string | null;
  latestWonDealId?: string | null;
  canManage: boolean;
  onUpdated: () => void;
}

export function ContractRenewalCard({
  companyId,
  companyName,
  version,
  lifecycleStatus,
  contractStartDate,
  contractEndDate,
  expectedRenewalAmount,
  renewalAlertTierSent,
  defaultContactId,
  latestWonDealId,
  canManage,
  onUpdated,
}: ContractRenewalCardProps) {
  const { showToast } = useToast();
  const [editOpen, setEditOpen] = useState(false);
  const [renewOpen, setRenewOpen] = useState(false);

  const [status, setStatus] = useState<CompanyLifecycleStatus>(lifecycleStatus);
  const [startDate, setStartDate] = useState(contractStartDate?.slice(0, 10) ?? "");
  const [endDate, setEndDate] = useState(contractEndDate?.slice(0, 10) ?? "");
  const [amount, setAmount] = useState(expectedRenewalAmount ?? "");

  const [updateLifecycle, { loading: saving }] = useUpdateCompanyLifecycleMutation();

  const countdown =
    lifecycleStatus === CompanyLifecycleStatus.ActiveCustomer
      ? getCountdownBadge(contractEndDate)
      : null;

  const openEdit = () => {
    setStatus(lifecycleStatus);
    setStartDate(contractStartDate?.slice(0, 10) ?? "");
    setEndDate(contractEndDate?.slice(0, 10) ?? "");
    setAmount(expectedRenewalAmount ?? "");
    setEditOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await updateLifecycle({
        variables: {
          input: {
            companyId,
            version,
            lifecycleStatus: status,
            contractStartDate: startDate || null,
            contractEndDate: endDate || null,
            expectedRenewalAmount: amount.trim() || null,
          },
        },
      });
      showToast({ title: "Contract & lifecycle updated", variant: "success" });
      setEditOpen(false);
      onUpdated();
    } catch (err) {
      showToast({
        title: "Failed to update lifecycle",
        description: err instanceof Error ? err.message : undefined,
        variant: "error",
      });
    }
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-3">
        <CardTitle className="flex items-center gap-2 text-sm">
          <CalendarClock className="h-4 w-4 text-primary" aria-hidden="true" />
          <span>Contract & Renewal</span>
        </CardTitle>
        {canManage ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={openEdit}
            aria-label="Edit contract details"
          >
            <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
        ) : null}
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        <div className="flex flex-wrap items-center gap-2">
          <Badge
            variant={
              lifecycleStatus === CompanyLifecycleStatus.ActiveCustomer
                ? "success"
                : lifecycleStatus === CompanyLifecycleStatus.Churned
                  ? "destructive"
                  : "neutral"
            }
          >
            {lifecycleLabel(lifecycleStatus)}
          </Badge>
          {countdown ? <Badge variant={countdown.variant}>{countdown.label}</Badge> : null}
        </div>

        <div className="grid grid-cols-2 gap-2 text-xs">
          <div>
            <p className="text-muted-foreground">Start Date</p>
            <p className="tabular-nums text-foreground">
              {contractStartDate ? contractStartDate.slice(0, 10) : "—"}
            </p>
          </div>
          <div>
            <p className="text-muted-foreground">End Date</p>
            <p className="tabular-nums text-foreground">
              {contractEndDate ? contractEndDate.slice(0, 10) : "—"}
            </p>
          </div>
        </div>

        <div>
          <p className="text-xs text-muted-foreground">Expected Renewal</p>
          <p className="tabular-nums font-medium text-foreground">
            {expectedRenewalAmount ? Number(expectedRenewalAmount).toLocaleString() : "—"}
          </p>
        </div>

        {renewalAlertTierSent ? (
          <p className="text-xs text-muted-foreground">
            Last alert tier sent: {renewalAlertTierSent}-day notice
          </p>
        ) : null}

        {canManage ? (
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="w-full"
            onClick={() => setRenewOpen(true)}
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Create Renewal / Upsell Deal</span>
          </Button>
        ) : null}
      </CardContent>

      <ModalDialog
        open={editOpen}
        onOpenChange={setEditOpen}
        title="Edit Contract & Lifecycle"
        description="Changing the contract end date or lifecycle status resets renewal alert tiers."
      >
        <form onSubmit={(e) => void handleSave(e)} className="space-y-4">
          <div className="space-y-1">
            <label htmlFor="lc-status" className="text-xs font-medium text-foreground">
              Lifecycle Status
            </label>
            <SelectField
              id="lc-status"
              value={status}
              onChange={(e) => setStatus(e.target.value as CompanyLifecycleStatus)}
            >
              <option value={CompanyLifecycleStatus.Prospect}>Prospect</option>
              <option value={CompanyLifecycleStatus.ActiveCustomer}>Active Customer</option>
              <option value={CompanyLifecycleStatus.Churned}>Churned</option>
              <option value={CompanyLifecycleStatus.Inactive}>Inactive</option>
            </SelectField>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <label htmlFor="lc-start" className="text-xs font-medium text-foreground">
                Contract Start Date
              </label>
              <Input
                id="lc-start"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="lc-end" className="text-xs font-medium text-foreground">
                Contract End Date
              </label>
              <Input
                id="lc-end"
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-1">
            <label htmlFor="lc-amount" className="text-xs font-medium text-foreground">
              Expected Renewal Amount
            </label>
            <Input
              id="lc-amount"
              type="text"
              inputMode="decimal"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="e.g. 50000.00"
            />
          </div>

          <div className="flex justify-end gap-2 border-t border-border pt-3">
            <Button type="button" variant="secondary" onClick={() => setEditOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Saving…" : "Save Lifecycle"}
            </Button>
          </div>
        </form>
      </ModalDialog>

      <CreateRenewalDealModal
        open={renewOpen}
        onOpenChange={setRenewOpen}
        companyId={companyId}
        companyName={companyName}
        defaultContactId={defaultContactId}
        defaultSourceDealId={latestWonDealId}
        defaultAmount={expectedRenewalAmount}
        defaultCloseDate={contractEndDate}
        onCreated={onUpdated}
      />
    </Card>
  );
}
