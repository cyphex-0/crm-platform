"use client";

import { calcLineAmounts, sumDecimals } from "@bizpilot/shared";
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";

export interface DraftLineItem {
  localId: string;
  catalogItemId: string | null;
  sku: string | null;
  name: string;
  description: string | null;
  unit: string;
  quantity: string;
  unitPrice: string;
  discountPercent: string;
  taxRate: string;
  maxCatalogDiscount: string | null;
}

export interface ComputedSummary {
  subtotal: string;
  discountTotal: string;
  taxTotal: string;
  grandTotal: string;
  lineResults: Record<string, { lineTotal: string; lineDiscount: string; lineTax: string }>;
}

interface QuotationBuilderContextValue {
  lines: DraftLineItem[];
  currency: string;
  validUntil: string;
  paymentTerms: string;
  notes: string;
  syncDealAmount: boolean;
  overrideReason: string;
  summary: ComputedSummary;
  setCurrency: (val: string) => void;
  setValidUntil: (val: string) => void;
  setPaymentTerms: (val: string) => void;
  setNotes: (val: string) => void;
  setSyncDealAmount: (val: boolean) => void;
  setOverrideReason: (val: string) => void;
  addLine: (line: Omit<DraftLineItem, "localId">) => void;
  updateLine: (localId: string, patch: Partial<DraftLineItem>) => void;
  removeLine: (localId: string) => void;
}

const QuotationBuilderContext = createContext<QuotationBuilderContextValue | null>(null);

export function useQuotationBuilder(): QuotationBuilderContextValue {
  const ctx = useContext(QuotationBuilderContext);
  if (!ctx) {
    throw new Error("useQuotationBuilder must be used within QuotationBuilderProvider");
  }
  return ctx;
}

interface ProviderProps {
  initialLines: DraftLineItem[];
  initialCurrency: string;
  initialValidUntil?: string;
  initialPaymentTerms?: string;
  initialNotes?: string;
  initialSyncDealAmount?: boolean;
  children: ReactNode;
}

function makeLocalId(): string {
  return `line-${Math.random().toString(36).slice(2, 10)}`;
}

export function QuotationBuilderProvider({
  initialLines,
  initialCurrency,
  initialValidUntil = "",
  initialPaymentTerms = "",
  initialNotes = "",
  initialSyncDealAmount = false,
  children,
}: ProviderProps) {
  const [lines, setLines] = useState<DraftLineItem[]>(initialLines);
  const [currency, setCurrency] = useState(initialCurrency);
  const [validUntil, setValidUntil] = useState(initialValidUntil);
  const [paymentTerms, setPaymentTerms] = useState(initialPaymentTerms);
  const [notes, setNotes] = useState(initialNotes);
  const [syncDealAmount, setSyncDealAmount] = useState(initialSyncDealAmount);
  const [overrideReason, setOverrideReason] = useState("");

  const addLine = useCallback((line: Omit<DraftLineItem, "localId">) => {
    setLines((prev) => [...prev, { ...line, localId: makeLocalId() }]);
  }, []);

  const updateLine = useCallback((localId: string, patch: Partial<DraftLineItem>) => {
    setLines((prev) => prev.map((row) => (row.localId === localId ? { ...row, ...patch } : row)));
  }, []);

  const removeLine = useCallback((localId: string) => {
    setLines((prev) => prev.filter((row) => row.localId !== localId));
  }, []);

  const summary = useMemo<ComputedSummary>(() => {
    const subtotals: string[] = [];
    const discounts: string[] = [];
    const taxes: string[] = [];
    const totals: string[] = [];
    const lineResults: ComputedSummary["lineResults"] = {};

    for (const line of lines) {
      try {
        const res = calcLineAmounts({
          quantity: line.quantity || "0",
          unitPrice: line.unitPrice || "0",
          discountPercent: line.discountPercent || "0",
          taxRate: line.taxRate || "0",
        });
        subtotals.push(res.lineSubtotal.toFixed(2));
        discounts.push(res.lineDiscount.toFixed(2));
        taxes.push(res.lineTax.toFixed(2));
        totals.push(res.lineTotal.toFixed(2));
        lineResults[line.localId] = {
          lineTotal: res.lineTotal.toFixed(2),
          lineDiscount: res.lineDiscount.toFixed(2),
          lineTax: res.lineTax.toFixed(2),
        };
      } catch {
        lineResults[line.localId] = {
          lineTotal: "0.00",
          lineDiscount: "0.00",
          lineTax: "0.00",
        };
      }
    }

    return {
      subtotal: sumDecimals(subtotals).toFixed(2),
      discountTotal: sumDecimals(discounts).toFixed(2),
      taxTotal: sumDecimals(taxes).toFixed(2),
      grandTotal: sumDecimals(totals).toFixed(2),
      lineResults,
    };
  }, [lines]);

  const value = useMemo<QuotationBuilderContextValue>(
    () => ({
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
    }),
    [
      lines,
      currency,
      validUntil,
      paymentTerms,
      notes,
      syncDealAmount,
      overrideReason,
      summary,
      addLine,
      updateLine,
      removeLine,
    ],
  );

  return (
    <QuotationBuilderContext.Provider value={value}>{children}</QuotationBuilderContext.Provider>
  );
}
