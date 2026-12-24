import {
  AlertTriangle,
  BellRing,
  CalendarClock,
  CheckCircle2,
  FileText,
  MailCheck,
  MessageSquareText,
  Paperclip,
  PhoneCall,
  TrendingUp,
} from "lucide-react";
import { Badge } from "../ui/badge";
import { CountUp } from "./count-up";
import { PipelineStoryBoard } from "./pipeline-story";
import { Reveal } from "./reveal";

/**
 * 3-pane 360° profile schematic showing Context, 4-entry Timeline, and Tasks/Files.
 */
export function Profile360Mock() {
  const timelineEntries = [
    {
      icon: PhoneCall,
      iconClass: "text-primary",
      title: "Discovery call logged",
      meta: "Answered · Budget & timeline confirmed",
    },
    {
      icon: MessageSquareText,
      iconClass: "text-primary",
      title: "Product demo completed",
      meta: "Demo Completed · 3 stakeholders attended",
    },
    {
      icon: MailCheck,
      iconClass: "text-success",
      title: "Proposal email opened",
      meta: "Opened · Quotation link clicked",
    },
    {
      icon: FileText,
      iconClass: "text-muted-foreground",
      title: "Internal note added",
      meta: "Manager approved 5% volume discount",
    },
  ];

  return (
    <figure
      aria-label="Illustrative example of 360-degree contact and company profile layout"
      className="surface-elevated overflow-hidden rounded-lg border border-border bg-card"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-muted/40 px-4 py-2.5">
        <span className="text-xs font-semibold text-foreground">360° Profile View</span>
        <span className="text-xs font-medium text-muted-foreground">Illustrative example</span>
      </div>

      <div className="grid divide-y divide-border sm:grid-cols-12 sm:divide-x sm:divide-y-0">
        {/* Left pane */}
        <div className="space-y-3 p-4 sm:col-span-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Context
          </p>
          <div className="space-y-1 text-xs">
            <p className="font-semibold text-foreground">Apex Textiles Ltd</p>
            <p className="text-muted-foreground">Active Customer · Dhaka</p>
          </div>
          <div className="space-y-1 border-t border-border pt-2.5 text-xs text-muted-foreground">
            <p className="font-medium text-foreground">Linked Records</p>
            <p>3 Contacts · 2 Deals</p>
          </div>
        </div>

        {/* Center pane */}
        <div className="space-y-3 p-4 sm:col-span-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Timeline
          </p>
          <ul className="space-y-2.5 text-xs">
            {timelineEntries.map((entry, index) => {
              const Icon = entry.icon;
              return (
                <li key={entry.title}>
                  <Reveal delayMs={index * 65} className="flex items-start gap-2">
                    <Icon
                      className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${entry.iconClass}`}
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <p className="font-medium text-foreground">{entry.title}</p>
                      <p className="text-xs text-muted-foreground">{entry.meta}</p>
                    </div>
                  </Reveal>
                </li>
              );
            })}
          </ul>
        </div>

        {/* Right pane */}
        <div className="space-y-3 p-4 sm:col-span-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Tasks &amp; Files
          </p>
          <ul className="space-y-2.5 text-xs text-muted-foreground">
            <li className="flex items-start gap-1.5">
              <CalendarClock
                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warning"
                aria-hidden="true"
              />
              <span>Contract review call</span>
            </li>
            <li className="flex items-start gap-1.5">
              <CalendarClock
                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary"
                aria-hidden="true"
              />
              <span>Send signed SLA</span>
            </li>
            <li className="flex items-start gap-1.5 border-t border-border pt-2">
              <Paperclip className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
              <span>Proposal_v2.pdf</span>
            </li>
          </ul>
        </div>
      </div>
    </figure>
  );
}

/**
 * 7-stage Kanban pipeline strip showing all stages and sample deal cards.
 */
export function KanbanStripMock() {
  return <PipelineStoryBoard />;
}

/**
 * Detailed branded quotation preview sized to fill its column alongside catalog & quota cards.
 */
export function QuotationPreviewMock() {
  const lineItems = [
    {
      sku: "CRM-CORE-10",
      item: "Team Workspace License (10 seats)",
      qty: "1",
      total: "BDT 24,000",
    },
    { sku: "ONB-SETUP", item: "Pipeline & Catalog Onboarding", qty: "1", total: "BDT 12,000" },
    { sku: "SUP-QTR", item: "Priority Support Add-on", qty: "2", total: "BDT 8,000" },
  ];

  return (
    <figure
      aria-label="Illustrative example of branded PDF quotation layout"
      className="surface-elevated flex h-full flex-col justify-between overflow-hidden rounded-lg border border-border bg-card"
    >
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-muted/40 px-5 py-3">
          <div className="flex items-center gap-2">
            <FileText className="h-4 w-4 text-primary" aria-hidden="true" />
            <span className="text-xs font-semibold text-foreground" translate="no">
              QT-2026-0042 · v1
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="success">PDF ready</Badge>
            <span className="text-xs font-medium text-muted-foreground">Illustrative example</span>
          </div>
        </div>

        <div className="space-y-4 p-5">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
            <div>
              <p className="text-sm font-semibold text-foreground">Workspace Branded Header</p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Prepared for Harbor Logistics · Valid for 14 days
              </p>
            </div>
            <Badge variant="primary">Role-capped discount</Badge>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-border text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                  <th scope="col" className="pb-2 pr-3">
                    Catalog Item
                  </th>
                  <th scope="col" className="pb-2 px-2 text-right">
                    Qty
                  </th>
                  <th scope="col" className="pb-2 pl-2 text-right">
                    Line Total
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {lineItems.map((row) => (
                  <tr key={row.sku}>
                    <td className="py-2.5 pr-3">
                      <p className="font-medium text-foreground">{row.item}</p>
                      <p className="text-[11px] text-muted-foreground" translate="no">
                        {row.sku}
                      </p>
                    </td>
                    <td className="px-2 py-2.5 text-right tabular-nums text-muted-foreground">
                      {row.qty}
                    </td>
                    <td className="py-2.5 pl-2 text-right font-medium tabular-nums text-foreground">
                      {row.total}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div className="space-y-1.5 border-t border-border bg-background/70 px-5 py-4 text-xs">
        <div className="flex justify-between text-muted-foreground">
          <span>Subtotal (after approved discount)</span>
          <span className="tabular-nums text-foreground">BDT 41,800</span>
        </div>
        <div className="flex justify-between text-muted-foreground">
          <span>Default Organization Tax</span>
          <span className="tabular-nums text-foreground">BDT 2,090</span>
        </div>
        <div className="flex justify-between border-t border-border pt-2 text-sm font-semibold text-foreground">
          <span>Synced Deal Total</span>
          <CountUp value={43890} prefix="BDT " />
        </div>
      </div>
    </figure>
  );
}

/**
 * Weighted revenue forecast formula card with a CSS stacked stage-contribution visual.
 */
export function ForecastFormulaCard() {
  const stages = [
    { label: "Qualified", pct: 40, widthClass: "w-[22%] bg-primary/50" },
    { label: "Proposal", pct: 60, widthClass: "w-[33%] bg-primary/75" },
    { label: "Negotiation", pct: 80, widthClass: "w-[45%] bg-primary" },
  ];

  return (
    <Reveal className="flex flex-1 flex-col">
      <figure
        aria-label="Illustrative example of probability-weighted revenue forecast"
        className="surface-elevated flex flex-1 flex-col justify-between rounded-lg border border-border bg-card p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-primary" aria-hidden="true" />
            <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Probability-Weighted Forecast
            </span>
          </div>
          <span className="text-xs font-medium text-muted-foreground">Illustrative example</span>
        </div>

        <p className="mt-3 text-base font-semibold text-foreground">
          Sum of (Open Deal Value × Stage Win Probability)
        </p>

        {/* Self-drawing SVG funnel conversion trend (once on first reveal) */}
        <div className="mt-4 rounded-md border border-border bg-background/70 p-3">
          <svg
            viewBox="0 0 280 56"
            className="h-12 w-full"
            role="img"
            aria-label="Stage progression trend curve"
          >
            <path
              d="M 8 46 C 58 44, 92 34, 138 26 C 184 18, 224 12, 272 8"
              fill="none"
              stroke="hsl(var(--border))"
              strokeWidth="1.5"
            />
            <path
              d="M 8 46 C 58 44, 92 34, 138 26 C 184 18, 224 12, 272 8"
              fill="none"
              stroke="hsl(var(--primary))"
              strokeWidth="2.25"
              strokeLinecap="round"
              className="svg-draw-path"
            />
            <circle cx="8" cy="46" r="3" fill="hsl(var(--primary))" />
            <circle cx="138" cy="26" r="3" fill="hsl(var(--primary))" />
            <circle cx="272" cy="8" r="3.5" fill="hsl(var(--success))" />
          </svg>
        </div>

        {/* CSS stacked bar (animates scaleX on first reveal) */}
        <div className="mt-4 space-y-2">
          <div
            className="flex h-3 w-full overflow-hidden rounded-full bg-muted"
            role="img"
            aria-label="Stacked bar showing weighted contribution across Qualified, Proposal, and Negotiation stages"
          >
            {stages.map((s) => (
              <div key={s.label} className={`${s.widthClass} bar-fill-item h-full`} />
            ))}
          </div>
          <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
            {stages.map((s) => (
              <li key={s.label} className="inline-flex items-center gap-1.5">
                <span
                  className={`inline-block h-2 w-2 rounded-full ${s.widthClass.split(" ")[1]}`}
                  aria-hidden="true"
                />
                <span>
                  {s.label} (<CountUp value={s.pct} suffix="%" durationMs={550} />)
                </span>
              </li>
            ))}
          </ul>
        </div>
      </figure>
    </Reveal>
  );
}

/**
 * Compact lead score tier & rule breakdown strip grounded in project.md Feature 8.
 */
export function LeadScoreTiersStrip() {
  const tiers = [
    { label: "Hot", range: "75–100", variant: "primary" as const },
    { label: "Warm", range: "40–74", variant: "warning" as const },
    { label: "Cold", range: "0–39", variant: "neutral" as const },
  ];

  return (
    <div className="space-y-3 rounded-md border border-border bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold text-foreground">
          Rule-Based Scoring &amp; Tiers
        </span>
        <span className="text-[11px] font-medium text-muted-foreground">Illustrative example</span>
      </div>

      <div className="flex flex-wrap items-center gap-2" aria-label="Lead scoring tiers">
        {tiers.map((tier, index) => (
          <Reveal
            key={tier.label}
            delayMs={index * 60}
            className="inline-flex items-center gap-2 rounded-md border border-border bg-background px-2.5 py-1 text-xs"
          >
            <Badge variant={tier.variant}>{tier.label}</Badge>
            <span className="font-medium tabular-nums text-muted-foreground">{tier.range}</span>
          </Reveal>
        ))}
      </div>

      <ul className="divide-y divide-border text-xs">
        {[
          { rule: "Referral source", points: 20 },
          { rule: "Website inquiry", points: 15 },
          { rule: "Phone + company provided", points: 15 },
        ].map((item) => (
          <li key={item.rule} className="flex items-center justify-between py-1.5">
            <span className="text-muted-foreground">{item.rule}</span>
            <span className="font-semibold text-primary">
              <CountUp value={item.points} prefix="+" durationMs={550} />
            </span>
          </li>
        ))}
      </ul>

      <div className="flex flex-wrap items-center gap-4 border-t border-border pt-2.5 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <AlertTriangle className="h-3.5 w-3.5 text-warning" aria-hidden="true" />
          <span>Inactive deals flagged At Risk</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <CheckCircle2 className="h-3.5 w-3.5 text-success" aria-hidden="true" />
          <span>Cleared on logged activity</span>
        </span>
      </div>
    </div>
  );
}

/**
 * Compact post-sale renewal alert schematic grounded in project.md Feature 14.
 */
export function RenewalAlertPreview() {
  return (
    <div className="rounded-md border border-border bg-background p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <BellRing className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
          <span className="text-xs font-semibold text-foreground">
            30-Day Contract Renewal Alert
          </span>
        </div>
        <span className="text-[11px] font-medium text-muted-foreground">Illustrative example</span>
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div>
          <p className="font-medium text-foreground">Apex Textiles Ltd · Active Customer</p>
          <p className="text-muted-foreground">Annual retainer expires in 30 days</p>
        </div>
        <Badge variant="success">Create Renewal Deal</Badge>
      </div>
    </div>
  );
}
