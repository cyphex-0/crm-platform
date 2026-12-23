"use client";

import { Download, FileSpreadsheet, FileText } from "lucide-react";
import { useState } from "react";
import { LeadSource } from "../../graphql/generated";
import { getAccessToken } from "../../lib/auth-session";
import { publicEnv } from "../../lib/env";
import { useToast } from "../../providers/toast-provider";
import { Button, Input, SelectField } from "../ui";

export interface AnalyticsFilterState {
  dateFrom: string;
  dateTo: string;
  ownerId: string;
  stageId: string;
  source: string;
}

interface OptionItem {
  id: string;
  label: string;
}

export interface AnalyticsFilterBarProps {
  value: AnalyticsFilterState;
  onChange: (next: AnalyticsFilterState) => void;
  owners: OptionItem[];
  stages: OptionItem[];
  canExport: boolean;
}

function toIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function getPresetRange(preset: "30D" | "90D" | "QTD" | "YTD"): {
  dateFrom: string;
  dateTo: string;
} {
  const now = new Date();
  const dateTo = toIsoDate(now);
  if (preset === "30D") {
    return { dateFrom: toIsoDate(new Date(now.getTime() - 30 * 86_400_000)), dateTo };
  }
  if (preset === "90D") {
    return { dateFrom: toIsoDate(new Date(now.getTime() - 90 * 86_400_000)), dateTo };
  }
  if (preset === "QTD") {
    const qStartMonth = Math.floor(now.getUTCMonth() / 3) * 3;
    return {
      dateFrom: toIsoDate(new Date(Date.UTC(now.getUTCFullYear(), qStartMonth, 1))),
      dateTo,
    };
  }
  return { dateFrom: `${now.getUTCFullYear()}-01-01`, dateTo };
}

export function AnalyticsFilterBar({
  value,
  onChange,
  owners,
  stages,
  canExport,
}: AnalyticsFilterBarProps) {
  const { showToast } = useToast();
  const [exporting, setExporting] = useState<"csv" | "pdf" | null>(null);

  const handleExport = async (format: "csv" | "pdf") => {
    setExporting(format);
    try {
      const params = new URLSearchParams({ format });
      if (value.dateFrom) params.set("dateFrom", value.dateFrom);
      if (value.dateTo) params.set("dateTo", value.dateTo);
      if (value.ownerId) params.set("ownerId", value.ownerId);
      if (value.stageId) params.set("stageId", value.stageId);
      if (value.source) params.set("source", value.source);

      const base = publicEnv.NEXT_PUBLIC_API_URL;
      const token = getAccessToken();
      const res = await fetch(`${base}/api/v1/reports/export?${params.toString()}`, {
        method: "GET",
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });

      if (res.status === 503) {
        const retryAfter = res.headers.get("retry-after") ?? "5";
        showToast({
          title: "Export temporarily busy",
          description: `PDF renderer is at capacity. Please retry in ${retryAfter}s.`,
          variant: "error",
        });
        return;
      }

      if (!res.ok) {
        throw new Error(`Export failed with HTTP ${res.status}`);
      }

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download =
        format === "csv"
          ? `bizpilot-sales-analytics-${value.dateFrom}-to-${value.dateTo}.csv`
          : `bizpilot-executive-report-${value.dateFrom}-to-${value.dateTo}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);

      showToast({
        title: `${format.toUpperCase()} report exported`,
        variant: "success",
      });
    } catch (err) {
      showToast({
        title: `Failed to export ${format.toUpperCase()}`,
        description: err instanceof Error ? err.message : undefined,
        variant: "error",
      });
    } finally {
      setExporting(null);
    }
  };

  return (
    <div className="space-y-3 rounded-lg border border-border bg-card p-4 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Date presets">
          {(["30D", "90D", "QTD", "YTD"] as const).map((preset) => (
            <Button
              key={preset}
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => {
                const range = getPresetRange(preset);
                onChange({ ...value, ...range });
              }}
            >
              {preset}
            </Button>
          ))}
        </div>

        {canExport ? (
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={exporting !== null}
              onClick={() => void handleExport("csv")}
            >
              <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
              <span>{exporting === "csv" ? "Exporting..." : "Export CSV"}</span>
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={exporting !== null}
              onClick={() => void handleExport("pdf")}
            >
              {exporting === "pdf" ? (
                <Download className="h-4 w-4 animate-pulse" aria-hidden="true" />
              ) : (
                <FileText className="h-4 w-4" aria-hidden="true" />
              )}
              <span>{exporting === "pdf" ? "Rendering..." : "Export PDF"}</span>
            </Button>
          </div>
        ) : null}
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <div className="space-y-1">
          <label
            htmlFor="analytics-date-from"
            className="text-xs font-medium text-muted-foreground"
          >
            From
          </label>
          <Input
            id="analytics-date-from"
            type="date"
            value={value.dateFrom}
            onChange={(e) => onChange({ ...value, dateFrom: e.target.value })}
          />
        </div>

        <div className="space-y-1">
          <label htmlFor="analytics-date-to" className="text-xs font-medium text-muted-foreground">
            To
          </label>
          <Input
            id="analytics-date-to"
            type="date"
            value={value.dateTo}
            onChange={(e) => onChange({ ...value, dateTo: e.target.value })}
          />
        </div>

        <div className="space-y-1">
          <label htmlFor="analytics-owner" className="text-xs font-medium text-muted-foreground">
            Owner
          </label>
          <SelectField
            id="analytics-owner"
            value={value.ownerId}
            onChange={(e) => onChange({ ...value, ownerId: e.target.value })}
          >
            <option value="">All reps</option>
            {owners.map((owner) => (
              <option key={owner.id} value={owner.id}>
                {owner.label}
              </option>
            ))}
          </SelectField>
        </div>

        <div className="space-y-1">
          <label htmlFor="analytics-stage" className="text-xs font-medium text-muted-foreground">
            Stage
          </label>
          <SelectField
            id="analytics-stage"
            value={value.stageId}
            onChange={(e) => onChange({ ...value, stageId: e.target.value })}
          >
            <option value="">All stages</option>
            {stages.map((stage) => (
              <option key={stage.id} value={stage.id}>
                {stage.label}
              </option>
            ))}
          </SelectField>
        </div>

        <div className="space-y-1">
          <label htmlFor="analytics-source" className="text-xs font-medium text-muted-foreground">
            Lead Source
          </label>
          <SelectField
            id="analytics-source"
            value={value.source}
            onChange={(e) => onChange({ ...value, source: e.target.value })}
          >
            <option value="">All sources</option>
            {Object.values(LeadSource).map((src) => (
              <option key={src} value={src}>
                {src.replaceAll("_", " ")}
              </option>
            ))}
          </SelectField>
        </div>
      </div>
    </div>
  );
}
