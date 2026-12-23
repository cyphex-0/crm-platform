"use client";

import { useEffect, useState } from "react";
import {
  useCreateCatalogItemMutation,
  useUpdateCatalogItemMutation,
  type CatalogItemsQuery,
} from "../../graphql/generated";
import { useToast } from "../../providers/toast-provider";
import { Button, Input, ModalDialog } from "../ui";

type CatalogItemRow = CatalogItemsQuery["catalogItems"]["items"][number];

interface CatalogItemModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  item?: CatalogItemRow | null;
  defaultCurrency: string;
  defaultTaxRate: string;
  onSaved: () => void;
}

export function CatalogItemModal({
  open,
  onOpenChange,
  item,
  defaultCurrency,
  defaultTaxRate,
  onSaved,
}: CatalogItemModalProps) {
  const { showToast } = useToast();
  const [createItem, { loading: creating }] = useCreateCatalogItemMutation();
  const [updateItem, { loading: updating }] = useUpdateCatalogItemMutation();

  const [sku, setSku] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("");
  const [unit, setUnit] = useState("unit");
  const [unitPrice, setUnitPrice] = useState("0.00");
  const [currency, setCurrency] = useState(defaultCurrency);
  const [taxRate, setTaxRate] = useState(defaultTaxRate);
  const [maxDiscount, setMaxDiscount] = useState("10.00");
  const [isActive, setIsActive] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (item) {
      setSku(item.sku);
      setName(item.name);
      setDescription(item.description ?? "");
      setCategory(item.category ?? "");
      setUnit(item.unit);
      setUnitPrice(item.unitPrice);
      setCurrency(item.currency);
      setTaxRate(item.defaultTaxRate);
      setMaxDiscount(item.maxDiscountPercent);
      setIsActive(item.isActive);
    } else {
      setSku("");
      setName("");
      setDescription("");
      setCategory("");
      setUnit("unit");
      setUnitPrice("0.00");
      setCurrency(defaultCurrency);
      setTaxRate(defaultTaxRate);
      setMaxDiscount("10.00");
      setIsActive(true);
    }
  }, [open, item, defaultCurrency, defaultTaxRate]);

  const busy = creating || updating;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      if (item) {
        await updateItem({
          variables: {
            id: item.id,
            input: {
              sku: sku.trim(),
              name: name.trim(),
              description: description.trim() || null,
              category: category.trim() || null,
              unit: unit.trim(),
              unitPrice: unitPrice.trim(),
              currency: currency.trim().toUpperCase(),
              defaultTaxRate: taxRate.trim(),
              maxDiscountPercent: maxDiscount.trim(),
              isActive,
              version: item.version,
            },
          },
        });
        showToast({ title: "Catalog item updated", variant: "success" });
      } else {
        await createItem({
          variables: {
            input: {
              sku: sku.trim(),
              name: name.trim(),
              description: description.trim() || null,
              category: category.trim() || null,
              unit: unit.trim(),
              unitPrice: unitPrice.trim(),
              currency: currency.trim().toUpperCase(),
              defaultTaxRate: taxRate.trim(),
              maxDiscountPercent: maxDiscount.trim(),
              isActive,
            },
          },
        });
        showToast({ title: "Catalog item created", variant: "success" });
      }
      onOpenChange(false);
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save catalog item.");
    }
  };

  return (
    <ModalDialog
      open={open}
      onOpenChange={onOpenChange}
      title={item ? "Edit Catalog Item" : "New Catalog Item"}
      description="Standardize pricing, tax defaults, and maximum discount caps for quotations."
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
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
            <span className="text-xs font-medium text-foreground">SKU</span>
            <Input
              value={sku}
              onChange={(e) => setSku(e.target.value)}
              placeholder="ERP-PRO-01"
              required
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-medium text-foreground">Category</span>
            <Input
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="Software / Services"
            />
          </label>
        </div>

        <label className="block space-y-1">
          <span className="text-xs font-medium text-foreground">Item Name</span>
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Enterprise CRM Suite"
            required
          />
        </label>

        <label className="block space-y-1">
          <span className="text-xs font-medium text-foreground">Description</span>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={2}
            className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            placeholder="Included modules, SLA, onboarding…"
          />
        </label>

        <div className="grid gap-3 sm:grid-cols-3">
          <label className="block space-y-1">
            <span className="text-xs font-medium text-foreground">Unit</span>
            <Input value={unit} onChange={(e) => setUnit(e.target.value)} required />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-medium text-foreground">Unit Price</span>
            <Input
              type="number"
              step="0.01"
              min="0"
              value={unitPrice}
              onChange={(e) => setUnitPrice(e.target.value)}
              className="tabular-nums"
              required
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-medium text-foreground">Currency</span>
            <Input
              value={currency}
              onChange={(e) => setCurrency(e.target.value.toUpperCase())}
              maxLength={3}
              required
            />
          </label>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block space-y-1">
            <span className="text-xs font-medium text-foreground">Default Tax %</span>
            <Input
              type="number"
              step="0.01"
              min="0"
              max="100"
              value={taxRate}
              onChange={(e) => setTaxRate(e.target.value)}
              className="tabular-nums"
              required
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-medium text-foreground">Max Discount %</span>
            <Input
              type="number"
              step="0.01"
              min="0"
              max="100"
              value={maxDiscount}
              onChange={(e) => setMaxDiscount(e.target.value)}
              className="tabular-nums"
              required
            />
          </label>
        </div>

        <label className="flex items-center gap-2 text-xs font-medium text-foreground">
          <input
            type="checkbox"
            checked={isActive}
            onChange={(e) => setIsActive(e.target.checked)}
            className="h-4 w-4 rounded border-border accent-primary"
          />
          <span>Active (available in quotation builder)</span>
        </label>

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" disabled={busy}>
            {busy ? "Saving…" : item ? "Save Changes" : "Create Item"}
          </Button>
        </div>
      </form>
    </ModalDialog>
  );
}
