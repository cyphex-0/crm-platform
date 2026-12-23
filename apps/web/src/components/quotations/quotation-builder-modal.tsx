"use client";

import { Plus, Trash2 } from "lucide-react";
import { memo, useMemo } from "react";
import {
  useCatalogItemsQuery,
  useCreateQuotationMutation,
  useReviseQuotationMutation,
  type QuotationsByDealQuery,
} from "../../graphql/generated";
import { Permission, hasPermission } from "../../lib/permissions";
import { useAuth } from "../../providers/auth-provider";
import { useToast } from "../../providers/toast-provider";
import { Button, Input, ModalDialog } from "../ui";
import {
  QuotationBuilderProvider,
  useQuotationBuilder,
  type DraftLineItem,
} from "./quotation-builder-context";

type QuotationRow = QuotationsByDealQuery["quotationsByDeal"][number];

interface BuilderModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  dealId: string;
  dealCurrency: string;
  reviseSource?: QuotationRow | null;
  onSaved: () => void;
}

const LineItemEditorRow = memo(function LineItemEditorRow({
  line,
  lineTotal,
  onUpdate,
  onRemove,
  canRemove,
}: {
  line: DraftLineItem;
  lineTotal: string;
  onUpdate: (localId: string, patch: Partial<DraftLineItem>) => void;
  onRemove: (localId: string) => void;
  canRemove: boolean;
}) {
  return (
    <tr className="border-t border-border align-top">
      <td className="py-2 pr-2">
        <Input
          value={line.name}
          onChange={(e) => onUpdate(line.localId, { name: e.target.value })}
          placeholder="Item / service name"
          aria-label="Line item name"
          required
        />
        {line.maxCatalogDiscount !== null ? (
          <p className="mt-1 text-[11px] text-muted-foreground">
            Catalog max disc: {line.maxCatalogDiscount}%
          </p>
        ) : null}
      </td>
      <td className="w-20 py-2 pr-2">
        <Input
          type="number"
          step="0.001"
          min="0.001"
          value={line.quantity}
          onChange={(e) => onUpdate(line.localId, { quantity: e.target.value })}
          aria-label="Quantity"
          className="text-right tabular-nums"
          required
        />
      </td>
      <td className="w-28 py-2 pr-2">
        <Input
          type="number"
          step="0.01"
          min="0"
          value={line.unitPrice}
          onChange={(e) => onUpdate(line.localId, { unitPrice: e.target.value })}
          aria-label="Unit price"
          className="text-right tabular-nums"
          required
        />
      </td>
      <td className="w-20 py-2 pr-2">
        <Input
          type="number"
          step="0.01"
          min="0"
          max="100"
          value={line.discountPercent}
          onChange={(e) => onUpdate(line.localId, { discountPercent: e.target.value })}
          aria-label="Discount percent"
          className="text-right tabular-nums"
        />
      </td>
      <td className="w-20 py-2 pr-2">
        <Input
          type="number"
          step="0.01"
          min="0"
          max="100"
          value={line.taxRate}
          onChange={(e) => onUpdate(line.localId, { taxRate: e.target.value })}
          aria-label="Tax percent"
          className="text-right tabular-nums"
        />
      </td>
      <td className="w-24 py-2 pr-2 text-right text-sm font-medium tabular-nums text-foreground">
        {lineTotal}
      </td>
      <td className="w-9 py-2 text-right">
        <button
          type="button"
          onClick={() => onRemove(line.localId)}
          disabled={!canRemove}
          aria-label="Remove line item"
          className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-destructive disabled:opacity-40"
        >
          <Trash2 className="h-4 w-4" aria-hidden="true" />
        </button>
      </td>
    </tr>
  );
});

function QuotationBuilderBody({
  dealId,
  reviseSource,
  onClose,
  onSaved,
}: {
  dealId: string;
  reviseSource?: QuotationRow | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const {
    lines,
    currency,
    validUntil,
    paymentTerms,
    notes,
    syncDealAmount,
    overrideReason,
    summary,
    setCurrency,
    setValidUntil,
    setPaymentTerms,
    setNotes,
    setSyncDealAmount,
    setOverrideReason,
    addLine,
    updateLine,
    removeLine,
  } = useQuotationBuilder();

  const { data: catalogData } = useCatalogItemsQuery({
    variables: { filter: { isActive: true }, pagination: { page: 1, pageSize: 100 } },
    fetchPolicy: "cache-first",
  });
  const [createQuote, { loading: creating }] = useCreateQuotationMutation();
  const [reviseQuote, { loading: revising }] = useReviseQuotationMutation();

  const catalogItems = catalogData?.catalogItems.items ?? [];
  const canOverride = Boolean(
    user && hasPermission(user.role, Permission.QUOTATIONS_OVERRIDE_DISCOUNT),
  );
  const busy = creating || revising;

  const hasCatalogOverride = useMemo(
    () =>
      lines.some(
        (l) =>
          l.maxCatalogDiscount !== null &&
          Number(l.discountPercent || 0) > Number(l.maxCatalogDiscount),
      ),
    [lines],
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const mappedLines = lines.map((line) => ({
      catalogItemId: line.catalogItemId,
      sku: line.sku,
      name: line.name.trim(),
      description: line.description,
      unit: line.unit.trim() || "unit",
      quantity: line.quantity.trim(),
      unitPrice: line.unitPrice.trim(),
      discountPercent: line.discountPercent.trim() || "0",
      taxRate: line.taxRate.trim() || "0",
    }));

    try {
      if (reviseSource) {
        await reviseQuote({
          variables: {
            input: {
              sourceQuotationId: reviseSource.id,
              currency: currency.trim().toUpperCase(),
              validUntil: validUntil || null,
              paymentTerms: paymentTerms.trim() || null,
              notes: notes.trim() || null,
              syncDealAmount,
              overrideReason: overrideReason.trim() || null,
              lineItems: mappedLines,
            },
          },
        });
        showToast({
          title: `Created revision for ${reviseSource.quoteNumber}`,
          variant: "success",
        });
      } else {
        await createQuote({
          variables: {
            input: {
              dealId,
              currency: currency.trim().toUpperCase(),
              validUntil: validUntil || null,
              paymentTerms: paymentTerms.trim() || null,
              notes: notes.trim() || null,
              syncDealAmount,
              overrideReason: overrideReason.trim() || null,
              lineItems: mappedLines,
            },
          },
        });
        showToast({ title: "Quotation created", variant: "success" });
      }
      onClose();
      onSaved();
    } catch (err) {
      showToast({
        title: "Could not save quotation",
        description: err instanceof Error ? err.message : "Validation or permission error.",
        variant: "error",
      });
    }
  };

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="block space-y-1">
          <span className="text-xs font-medium text-foreground">Currency</span>
          <Input
            value={currency}
            onChange={(e) => setCurrency(e.target.value.toUpperCase())}
            maxLength={3}
            required
          />
        </label>
        <label className="block space-y-1">
          <span className="text-xs font-medium text-foreground">Valid Until</span>
          <Input type="date" value={validUntil} onChange={(e) => setValidUntil(e.target.value)} />
        </label>
        <div className="flex items-end">
          <label className="flex items-center gap-2 pb-2 text-xs font-medium text-foreground">
            <input
              type="checkbox"
              checked={syncDealAmount}
              onChange={(e) => setSyncDealAmount(e.target.checked)}
              className="h-4 w-4 rounded border-border accent-primary"
            />
            <span>Sync Deal amount to total</span>
          </label>
        </div>
      </div>

      {/* Add from catalog or blank */}
      <div className="flex flex-wrap items-center gap-2">
        <select
          aria-label="Add item from catalog"
          defaultValue=""
          onChange={(e) => {
            const selected = catalogItems.find((item) => item.id === e.target.value);
            if (selected) {
              addLine({
                catalogItemId: selected.id,
                sku: selected.sku,
                name: selected.name,
                description: selected.description ?? null,
                unit: selected.unit,
                quantity: "1",
                unitPrice: selected.unitPrice,
                discountPercent: "0.00",
                taxRate: selected.defaultTaxRate,
                maxCatalogDiscount: selected.maxDiscountPercent,
              });
              e.target.value = "";
            }
          }}
          className="h-9 rounded-md border border-border bg-background px-3 text-xs text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <option value="">+ Add from Product Catalog…</option>
          {catalogItems.map((item) => (
            <option key={item.id} value={item.id}>
              {item.sku} — {item.name} ({item.currency} {item.unitPrice})
            </option>
          ))}
        </select>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={() =>
            addLine({
              catalogItemId: null,
              sku: null,
              name: "",
              description: null,
              unit: "unit",
              quantity: "1",
              unitPrice: "0.00",
              discountPercent: "0.00",
              taxRate: "0.00",
              maxCatalogDiscount: null,
            })
          }
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Custom Line</span>
        </Button>
      </div>

      {/* Line items table */}
      <div className="overflow-x-auto rounded-md border border-border px-3">
        <table className="w-full min-w-[600px] text-left text-xs">
          <thead>
            <tr className="text-muted-foreground">
              <th className="py-2 pr-2 font-medium">Item</th>
              <th className="py-2 pr-2 text-right font-medium">Qty</th>
              <th className="py-2 pr-2 text-right font-medium">Unit Price</th>
              <th className="py-2 pr-2 text-right font-medium">Disc %</th>
              <th className="py-2 pr-2 text-right font-medium">Tax %</th>
              <th className="py-2 pr-2 text-right font-medium">Total</th>
              <th className="py-2" />
            </tr>
          </thead>
          <tbody>
            {lines.map((line) => (
              <LineItemEditorRow
                key={line.localId}
                line={line}
                lineTotal={summary.lineResults[line.localId]?.lineTotal ?? "0.00"}
                onUpdate={updateLine}
                onRemove={removeLine}
                canRemove={lines.length > 1}
              />
            ))}
          </tbody>
        </table>
      </div>

      {hasCatalogOverride ? (
        <div
          className={`rounded-md border px-3 py-2 text-xs ${
            canOverride
              ? "border-warning/50 bg-warning/10 text-foreground"
              : "border-destructive/40 bg-destructive/10 text-destructive"
          }`}
        >
          {canOverride ? (
            <label className="block space-y-1">
              <span className="font-medium">
                Discount exceeds catalog cap — override will be recorded in Audit Log.
              </span>
              <Input
                value={overrideReason}
                onChange={(e) => setOverrideReason(e.target.value)}
                placeholder="Optional reason for discount override"
              />
            </label>
          ) : (
            <span>
              One or more line items exceed the catalog discount cap. Manager approval required.
            </span>
          )}
        </div>
      ) : null}

      {/* Totals summary */}
      <div className="flex justify-end">
        <dl className="w-full max-w-xs space-y-1 text-xs">
          <div className="flex justify-between">
            <dt className="text-muted-foreground">Subtotal</dt>
            <dd className="tabular-nums font-medium">
              {currency} {summary.subtotal}
            </dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-muted-foreground">Discount</dt>
            <dd className="tabular-nums font-medium">
              -{currency} {summary.discountTotal}
            </dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-muted-foreground">Tax</dt>
            <dd className="tabular-nums font-medium">
              {currency} {summary.taxTotal}
            </dd>
          </div>
          <div className="flex justify-between border-t border-border pt-1.5 text-sm font-semibold">
            <dt>Grand Total</dt>
            <dd className="tabular-nums">
              {currency} {summary.grandTotal}
            </dd>
          </div>
        </dl>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block space-y-1">
          <span className="text-xs font-medium text-foreground">Payment Terms</span>
          <textarea
            value={paymentTerms}
            onChange={(e) => setPaymentTerms(e.target.value)}
            rows={2}
            className="w-full rounded-md border border-border bg-background px-3 py-2 text-xs text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            placeholder="50% upfront, 50% on delivery"
          />
        </label>
        <label className="block space-y-1">
          <span className="text-xs font-medium text-foreground">Notes</span>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={2}
            className="w-full rounded-md border border-border bg-background px-3 py-2 text-xs text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            placeholder="Additional scope notes or assumptions"
          />
        </label>
      </div>

      <div className="flex justify-end gap-2 pt-2">
        <Button type="button" variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" disabled={busy || lines.length === 0}>
          {busy ? "Saving…" : reviseSource ? "Create Revision" : "Create Quotation"}
        </Button>
      </div>
    </form>
  );
}

export function QuotationBuilderModal({
  open,
  onOpenChange,
  dealId,
  dealCurrency,
  reviseSource,
  onSaved,
}: BuilderModalProps) {
  const initialLines = useMemo<DraftLineItem[]>(() => {
    if (reviseSource?.lineItems.length) {
      return reviseSource.lineItems.map((item, idx) => ({
        localId: `rev-${idx}-${item.id}`,
        catalogItemId: item.catalogItemId ?? null,
        sku: item.skuSnapshot ?? null,
        name: item.nameSnapshot,
        description: item.descriptionSnapshot ?? null,
        unit: item.unitSnapshot,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        discountPercent: item.discountPercent,
        taxRate: item.taxRate,
        maxCatalogDiscount: null,
      }));
    }
    return [
      {
        localId: "initial-1",
        catalogItemId: null,
        sku: null,
        name: "",
        description: null,
        unit: "unit",
        quantity: "1",
        unitPrice: "0.00",
        discountPercent: "0.00",
        taxRate: "0.00",
        maxCatalogDiscount: null,
      },
    ];
  }, [reviseSource]);

  return (
    <ModalDialog
      open={open}
      onOpenChange={onOpenChange}
      title={reviseSource ? `Revise ${reviseSource.quoteNumber}` : "Create Quotation"}
      description="Build an itemized proposal with live Decimal-accurate totals."
    >
      {open ? (
        <QuotationBuilderProvider
          key={reviseSource?.id ?? "new-quote"}
          initialLines={initialLines}
          initialCurrency={reviseSource?.currency ?? dealCurrency}
          initialValidUntil={
            reviseSource?.validUntil
              ? new Date(reviseSource.validUntil).toISOString().slice(0, 10)
              : ""
          }
          initialPaymentTerms={reviseSource?.paymentTerms ?? ""}
          initialNotes={reviseSource?.notes ?? ""}
          initialSyncDealAmount={reviseSource?.syncDealAmount ?? false}
        >
          <QuotationBuilderBody
            dealId={dealId}
            reviseSource={reviseSource}
            onClose={() => onOpenChange(false)}
            onSaved={onSaved}
          />
        </QuotationBuilderProvider>
      ) : null}
    </ModalDialog>
  );
}
