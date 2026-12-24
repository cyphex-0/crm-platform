import { CheckCircle2, GitMerge } from "lucide-react";
import { Badge, type BadgeVariant } from "../ui/badge";
import { CountUp } from "./count-up";

interface PreviewLead {
  id: string;
  name: string;
  company: string;
  source: string;
  tier: "Hot" | "Warm" | "Cold";
  tierVariant: BadgeVariant;
  score: number;
  dedup: "Clean" | "Merged";
}

interface PreviewStage {
  name: string;
  color: string;
  winProbability: string;
}

const PREVIEW_LEADS: readonly PreviewLead[] = [
  {
    id: "lead-1",
    name: "Nadia Rahman",
    company: "Apex Textiles Ltd",
    source: "Referral",
    tier: "Hot",
    tierVariant: "primary",
    score: 92,
    dedup: "Clean",
  },
  {
    id: "lead-2",
    name: "David Chen",
    company: "Harbor Logistics",
    source: "Website",
    tier: "Warm",
    tierVariant: "warning",
    score: 68,
    dedup: "Clean",
  },
  {
    id: "lead-3",
    name: "Tariq Hasan",
    company: "Crescent Realty",
    source: "Event",
    tier: "Warm",
    tierVariant: "warning",
    score: 44,
    dedup: "Merged",
  },
  {
    id: "lead-4",
    name: "Elena Rostova",
    company: "Northstar Supply",
    source: "Cold Call",
    tier: "Cold",
    tierVariant: "neutral",
    score: 29,
    dedup: "Clean",
  },
];

// Mirrors DEFAULT_PIPELINE_STAGES in packages/database/src/bootstrap/default-workspace-config.ts.
const DEFAULT_STAGES: readonly PreviewStage[] = [
  { name: "New", color: "#64748B", winProbability: "10%" },
  { name: "Contacted", color: "#3B82F6", winProbability: "20%" },
  { name: "Qualified", color: "#8B5CF6", winProbability: "40%" },
  { name: "Proposal", color: "#F59E0B", winProbability: "60%" },
  { name: "Negotiation", color: "#EC4899", winProbability: "80%" },
  { name: "Closed Won", color: "#10B981", winProbability: "100%" },
  { name: "Closed Lost", color: "#EF4444", winProbability: "0%" },
];

export function WorkspacePreview() {
  return (
    <figure
      aria-label="Sample preview of BizPilot lead table and pipeline stages"
      className="surface-elevated overflow-hidden rounded-lg border border-border bg-card"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-muted/40 px-4 py-2.5">
        <div className="flex min-w-0 items-center gap-2">
          <span className="truncate text-xs font-semibold text-foreground" translate="no">
            BizPilot Demo Workspace
          </span>
          <span aria-hidden="true" className="text-border">
            ·
          </span>
          <span className="whitespace-nowrap text-[11px] text-muted-foreground">
            Illustrative example
          </span>
        </div>
        <Badge variant="success" className="whitespace-nowrap">
          CSV Import · 0 duplicates
        </Badge>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[440px] border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-border bg-muted/20 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
              <th scope="col" className="px-4 py-2.5">
                Lead
              </th>
              <th scope="col" className="px-3 py-2.5">
                Source
              </th>
              <th scope="col" className="px-3 py-2.5">
                Tier
              </th>
              <th scope="col" className="px-3 py-2.5 text-right">
                Score
              </th>
              <th scope="col" className="px-4 py-2.5 text-right">
                Dedup
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {PREVIEW_LEADS.map((lead) => (
              <tr
                key={lead.id}
                className={`transition-colors hover:bg-muted/25 ${
                  lead.dedup === "Merged" ? "bg-primary/[0.04]" : ""
                }`}
              >
                <td className="px-4 py-3">
                  <div className="font-medium text-foreground">{lead.name}</div>
                  <div className="text-[11px] text-muted-foreground">{lead.company}</div>
                </td>
                <td className="whitespace-nowrap px-3 py-3 text-muted-foreground">{lead.source}</td>
                <td className="whitespace-nowrap px-3 py-3">
                  <Badge variant={lead.tierVariant}>{lead.tier}</Badge>
                </td>
                <td className="whitespace-nowrap px-3 py-3 text-right font-semibold tabular-nums text-foreground">
                  <CountUp value={lead.score} durationMs={550} />
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-right">
                  {lead.dedup === "Clean" ? (
                    <span className="inline-flex items-center gap-1 font-medium text-success">
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Clean</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 font-medium text-primary">
                      <GitMerge className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Merged</span>
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="border-t border-border bg-background/70 px-4 py-3">
        <div className="mb-2 flex items-center justify-between gap-2">
          <figcaption className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            Default Pipeline Stages
          </figcaption>
          <span className="text-[11px] font-medium tabular-nums text-muted-foreground">
            {DEFAULT_STAGES.length} stages
          </span>
        </div>
        <ol className="flex flex-wrap gap-x-3 gap-y-1.5 text-xs">
          {DEFAULT_STAGES.map((stage) => (
            <li key={stage.name} className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <span
                aria-hidden="true"
                className="h-2 w-2 shrink-0 rounded-full border border-border/60"
                style={{ backgroundColor: stage.color }}
              />
              <span className="font-medium text-foreground">{stage.name}</span>
              <span className="tabular-nums text-muted-foreground">{stage.winProbability}</span>
            </li>
          ))}
        </ol>
      </div>
    </figure>
  );
}
