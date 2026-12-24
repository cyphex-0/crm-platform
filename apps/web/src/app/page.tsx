import {
  ArrowRight,
  ArrowRightLeft,
  AtSign,
  BarChart3,
  BellRing,
  Building2,
  CalendarClock,
  CheckCircle2,
  FileSpreadsheet,
  GitBranch,
  Globe,
  MailCheck,
  MessageSquareText,
  Package,
  RefreshCw,
  Search,
  Sparkles,
  Target,
  UsersRound,
} from "lucide-react";
import Link from "next/link";
import { CommandPaletteDemo } from "../components/landing/command-palette-demo";
import {
  HeroAmbientController,
  HeroPreviewStage,
  MagneticPrimaryCta,
} from "../components/landing/hero-interactive";
import { LeadRoutingBeamDiagram } from "../components/landing/lead-routing-beam";
import {
  ForecastFormulaCard,
  KanbanStripMock,
  LeadScoreTiersStrip,
  Profile360Mock,
  QuotationPreviewMock,
  RenewalAlertPreview,
} from "../components/landing/product-visuals";
import { Reveal } from "../components/landing/reveal";
import { RoleJourneyTabs, type RoleJourneyItem } from "../components/landing/role-journey-tabs";
import { SpotlightGrid } from "../components/landing/spotlight-grid";
import { TenantIsolationVisual } from "../components/landing/tenant-isolation-visual";
import { WorkspacePreview } from "../components/landing/workspace-preview";
import { BizPilotLogo } from "../components/layout/bizpilot-logo";
import { HomeNavbar } from "../components/layout/public-navbar";
import { Badge } from "../components/ui/badge";

interface ProblemRow {
  problem: string;
  solution: string;
  value: string;
}

interface SectorItem {
  name: string;
  focus: string;
}

interface GovernanceStep {
  title: string;
  description: string;
}

const PROBLEMS_SOLVED: readonly ProblemRow[] = [
  {
    problem: "Missed follow-ups & lost revenue",
    solution: "Automated task scheduling, overdue highlighting, live alerts, and email reminders.",
    value: "Higher lead-to-close conversion rate; zero forgotten callbacks.",
  },
  {
    problem: "Scattered customer context",
    solution: "360° Contact & Company profiles with a unified chronological communication log.",
    value: "Any teammate can pick up a deal in seconds without asking around.",
  },
  {
    problem: "Data loss when employees resign",
    solution: "Centralized workspace database with soft deletes and permanent audit trails.",
    value: "Customer history and active deals stay with the company permanently.",
  },
  {
    problem: "Slow, unfair lead distribution",
    solution: "Automated Web-to-Lead capture paired with Round-Robin routing and instant alerts.",
    value: "Faster first-response time and balanced workload across sales reps.",
  },
  {
    problem: "No visibility into future revenue",
    solution:
      "Real-time Kanban pipeline, stage conversion analytics, and probability-weighted forecasting.",
    value: "Leadership knows how much revenue is coming and where deals stall.",
  },
  {
    problem: "Repetitive administrative writing",
    solution: "Contextual AI email drafting and one-click interaction summarization.",
    value: "Sales reps spend less time typing notes and more time closing deals.",
  },
];

const TARGET_SECTORS: readonly SectorItem[] = [
  {
    name: "Small & Medium Enterprises (SMEs)",
    focus:
      "Growing businesses migrating away from scattered spreadsheets and notebooks into a unified sales system.",
  },
  {
    name: "Real Estate & Property Developers",
    focus:
      "Managing flat and plot buyer inquiries, site visit schedules, price negotiations, and long sales cycles.",
  },
  {
    name: "Software Firms, IT & Digital Marketing Agencies",
    focus:
      "Tracking client briefs, project proposals, custom quotations, and ongoing retainer renewals.",
  },
  {
    name: "Education, Coaching & Admission Consultancies",
    focus:
      "Managing high-volume student inquiries, counselor assignments, and timely admission follow-ups.",
  },
  {
    name: "B2B Wholesalers, Distributors & Corporate Suppliers",
    focus:
      "Managing corporate buyer accounts, itemized bulk quotations, and recurring repeat orders.",
  },
  {
    name: "Insurance & Financial Service Providers",
    focus:
      "Tracking prospects, policy comparisons, consultation calls, and annual policy renewals.",
  },
];

const ROLE_JOURNEYS: readonly RoleJourneyItem[] = [
  {
    title: "Workspace Admin",
    role: "ADMIN",
    badgeVariant: "primary",
    summary:
      "Configures company branding, currency and tax defaults, manages users and roles, maintains the Product Catalog, sets up Lead Scoring and Web-to-Lead forms, and governs Recycle Bin and Audit Log.",
    steps: [
      "Configure company details, default currency, and tax rate, then invite Managers and Reps.",
      "Populate the Product Catalog with unit prices and maximum discount caps, and embed the Web-to-Lead form.",
      "Set lead-scoring point weights and stale-deal inactivity thresholds.",
      "Review the permanent Audit Log and restore soft-deleted records from the Recycle Bin.",
    ],
    email: "admin@bizpilot.demo",
  },
  {
    title: "Sales Manager",
    role: "MANAGER",
    badgeVariant: "warning",
    summary:
      "Monitors team-wide pipelines, configures Round-Robin routing rules, sets monthly and quarterly Sales Quotas, intervenes on At Risk deals, reviews win/loss analytics, and exports executive reports.",
    steps: [
      "Inspect live pipeline value, weighted revenue forecast, and team Sales Quota attainment.",
      "Review Round-Robin distribution, reassign enterprise leads, and filter At Risk deals for @mention coaching.",
      "Generate a 10-second AI Interaction Summary on stalled deals before stepping in.",
      "Analyze Win/Loss reason breakdowns and lead source ROI, then export PDF or CSV executive reports.",
    ],
    email: "manager@bizpilot.demo",
  },
  {
    title: "Sales Representative",
    role: "REP",
    badgeVariant: "neutral",
    summary:
      "Works assigned leads, qualifies and converts them into deals, drags deals across the Kanban board, logs calls and meetings, generates PDF quotations, completes tasks, and drafts emails with AI.",
    steps: [
      "Start the day in the Follow-Up Task Queue and Notification Center to clear overdue and due-today callbacks.",
      "Respond to instant Web-to-Lead alerts, review Hot/Warm/Cold scores, and qualify prospects.",
      "Convert qualified leads to create linked Company, Contact, and Deal records with full notes carried over.",
      "Drag deals across Kanban stages, send catalog-backed PDF quotations, and close Won deals with live quota updates.",
    ],
    email: "rep@bizpilot.demo",
  },
];

const GOVERNANCE_STEPS: readonly GovernanceStep[] = [
  {
    title: "Workspace Isolation",
    description:
      "Strict tenant scoping enforced across every database query, real-time room, and company branding, currency, and tax setting.",
  },
  {
    title: "Role-Based Access Control",
    description:
      "Invite-based onboarding and session authentication with permission enforcement for Admin, Sales Manager, and Sales Representative scopes.",
  },
  {
    title: "Immutable Audit Log",
    description:
      "Permanent field-level change records for sensitive edits such as deal values, stage rollbacks, and ownership transfers.",
  },
  {
    title: "Soft Deletes & Recycle Bin",
    description:
      "Records are soft-deleted to preserve historical analytics integrity and can be restored or permanently purged by authorized admins.",
  },
];

const FOOTER_SECTION_LINKS = [
  { href: "#why-bizpilot", label: "Why BizPilot" },
  { href: "#sectors", label: "Target Sectors" },
  { href: "#roles", label: "Roles & Journeys" },
  { href: "#lead-management", label: "Lead Capture" },
  { href: "#profiles-timeline", label: "360° Profiles" },
  { href: "#pipeline-tasks", label: "Pipeline & Tasks" },
  { href: "#quotations-quotas", label: "Quotes & Quotas" },
  { href: "#ai-intelligence", label: "Scoring & AI" },
  { href: "#analytics-forecasting", label: "Analytics" },
  { href: "#collaboration-post-sale", label: "Collaboration" },
  { href: "#security", label: "Security" },
] as const;

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <HomeNavbar />

      <main id="main-content" className="flex-1 overflow-x-clip">
        {/* 1. Hero */}
        <section
          id="hero"
          aria-labelledby="hero-heading"
          className="relative scroll-mt-20 overflow-hidden border-b border-border bg-card"
        >
          <HeroAmbientController />
          <div aria-hidden="true" className="hero-aurora pointer-events-none absolute inset-0" />
          <div
            aria-hidden="true"
            className="hero-grid-overlay pointer-events-none absolute inset-0"
          />
          <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-4 py-14 sm:px-6 md:py-20 lg:grid-cols-12 lg:gap-12">
            <div className="hero-enter min-w-0 space-y-6 lg:col-span-6">
              <div className="space-y-4">
                <h1
                  id="hero-heading"
                  className="font-display text-3xl font-bold tracking-[-0.015em] text-foreground [text-wrap:balance] sm:text-4xl lg:text-[3rem] lg:leading-[1.08]"
                >
                  Your sales command center,{" "}
                  <span className="bg-gradient-to-r from-primary via-blue-600 to-sky-600 bg-clip-text text-transparent">
                    from first lead to closed deal.
                  </span>
                </h1>
                <p className="max-w-[54ch] text-base leading-relaxed text-muted-foreground sm:text-lg">
                  BizPilot is a real-time, full-stack B2B CRM and Sales Pipeline Management platform
                  built for consultative sales—inquiries, discovery calls, demos, quotations,
                  negotiations, and structured follow-ups.
                </p>
              </div>

              <div className="hero-enter hero-enter-delay-1 flex flex-wrap items-center gap-3 pt-1">
                <MagneticPrimaryCta href="/login" label="Try Live Demo" />
                <Link
                  href="/register"
                  className="inline-flex h-11 items-center justify-center whitespace-nowrap rounded-md border border-border bg-card px-5 text-sm font-medium text-foreground shadow-sm transition-[background-color,border-color,transform] duration-150 hover:border-primary/35 hover:bg-muted active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                >
                  Create Workspace
                </Link>
              </div>

              <p className="hero-enter hero-enter-delay-2 text-base leading-relaxed text-muted-foreground">
                Three pre-seeded role accounts are available on{" "}
                <Link
                  href="/login"
                  className="rounded-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1"
                >
                  /login
                </Link>{" "}
                for instant Admin, Sales Manager, and Sales Representative evaluation.
              </p>
            </div>

            <div className="hero-enter hero-enter-delay-1 min-w-0 lg:col-span-6">
              <HeroPreviewStage>
                <WorkspacePreview />
              </HeroPreviewStage>
            </div>
          </div>
        </section>

        {/* 2. Why BizPilot (problem and motive) */}
        <section
          id="why-bizpilot"
          aria-labelledby="why-bizpilot-heading"
          className="scroll-mt-20 border-b border-border bg-background"
        >
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 md:py-24">
            <div className="grid gap-10 lg:grid-cols-12 lg:gap-12">
              <div className="min-w-0 space-y-5 lg:col-span-5">
                <h2
                  id="why-bizpilot-heading"
                  className="font-display text-2xl font-semibold tracking-[-0.01em] text-foreground [text-wrap:balance] sm:text-3xl"
                >
                  Why BizPilot exists
                </h2>
                <p className="max-w-[52ch] text-base leading-relaxed text-muted-foreground">
                  Small and medium enterprises, agencies, and real estate teams—especially in
                  emerging markets—are caught between two broken options:
                </p>
                <dl className="space-y-4 pt-1">
                  <div className="rounded-lg border border-border bg-card p-5">
                    <dt className="text-base font-semibold text-foreground">
                      Enterprise CRMs (Salesforce, HubSpot, Pipedrive)
                    </dt>
                    <dd className="mt-1.5 text-base leading-relaxed text-muted-foreground">
                      Prohibitively expensive per seat, bloated with unused modules, and slow to
                      configure for lean sales teams.
                    </dd>
                  </div>
                  <div className="rounded-lg border border-border bg-card p-5">
                    <dt className="text-base font-semibold text-foreground">
                      Manual tools (Spreadsheets, WhatsApp, sticky notes)
                    </dt>
                    <dd className="mt-1.5 text-base leading-relaxed text-muted-foreground">
                      Collapse once a team grows beyond two salespeople—causing lost leads,
                      forgotten follow-ups, and zero revenue visibility.
                    </dd>
                  </div>
                </dl>
                <div className="rounded-lg border border-primary/25 bg-primary/5 p-5">
                  <h3 className="text-base font-semibold text-foreground">
                    How BizPilot bridges the gap
                  </h3>
                  <p className="mt-1.5 text-base leading-relaxed text-muted-foreground">
                    BizPilot combines a visual sales pipeline with automated lead routing,
                    structured follow-ups, branded PDF quoting, deterministic risk detection, and
                    practical AI assistance—giving growing teams sales discipline without enterprise
                    cost or complexity.
                  </p>
                </div>
              </div>

              <div className="min-w-0 lg:col-span-7">
                <div className="surface-card overflow-hidden rounded-lg border border-border bg-card">
                  <div className="border-b border-border bg-muted/35 px-5 py-4">
                    <h3 className="text-base font-semibold text-foreground">
                      Core sales bottlenecks solved in one workspace
                    </h3>
                  </div>
                  <ul className="divide-y divide-border">
                    {PROBLEMS_SOLVED.map((row) => (
                      <li
                        key={row.problem}
                        className="grid gap-2 px-5 py-4 sm:grid-cols-12 sm:gap-4"
                      >
                        <div className="min-w-0 sm:col-span-4">
                          <p className="text-base font-semibold text-foreground">{row.problem}</p>
                        </div>
                        <div className="min-w-0 space-y-1 sm:col-span-8">
                          <p className="text-base leading-relaxed text-muted-foreground">
                            {row.solution}
                          </p>
                          <p className="text-sm font-medium text-primary">{row.value}</p>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 3. Who it's for (target sectors) */}
        <section
          id="sectors"
          aria-labelledby="sectors-heading"
          className="section-tint-wash scroll-mt-20 border-b border-border bg-muted/30"
        >
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 md:py-24">
            <div className="grid gap-10 lg:grid-cols-12 lg:gap-12">
              <div className="min-w-0 space-y-3 lg:col-span-4">
                <h2
                  id="sectors-heading"
                  className="font-display text-2xl font-semibold tracking-[-0.01em] text-foreground [text-wrap:balance] sm:text-3xl"
                >
                  Built for consultative B2B and{" "}
                  <span className="whitespace-nowrap">multi-step</span> sales teams
                </h2>
                <p className="text-base leading-relaxed text-muted-foreground">
                  Designed for any organization whose revenue depends on capturing customer
                  inquiries, nurturing relationships, and closing{" "}
                  <span className="whitespace-nowrap">multi-step</span> deals.
                </p>
              </div>

              <div className="min-w-0 lg:col-span-8">
                <SpotlightGrid className="grid gap-4 sm:grid-cols-2">
                  {TARGET_SECTORS.map((sector) => (
                    <div
                      key={sector.name}
                      className="spotlight-card surface-interactive group min-w-0 space-y-1.5 rounded-lg border border-border bg-card p-5"
                    >
                      <div className="flex items-start gap-2.5">
                        <Building2
                          className="mt-1 h-4 w-4 shrink-0 text-primary transition-transform duration-150 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                          aria-hidden="true"
                        />
                        <h3 className="text-base font-semibold text-foreground">{sector.name}</h3>
                      </div>
                      <p className="pl-6 text-base leading-relaxed text-muted-foreground">
                        {sector.focus}
                      </p>
                    </div>
                  ))}
                </SpotlightGrid>
              </div>
            </div>
          </div>
        </section>

        {/* 4. Roles and journeys (Admin, Manager, Rep) */}
        <section
          id="roles"
          aria-labelledby="roles-heading"
          className="scroll-mt-20 border-b border-border bg-background"
        >
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 md:py-24">
            <div className="grid gap-6 lg:grid-cols-12 lg:items-end">
              <div className="min-w-0 space-y-2 lg:col-span-8">
                <h2
                  id="roles-heading"
                  className="font-display text-2xl font-semibold tracking-[-0.01em] text-foreground [text-wrap:balance] sm:text-3xl"
                >
                  Clear role boundaries and end-to-end journeys
                </h2>
                <p className="max-w-[62ch] text-base leading-relaxed text-muted-foreground">
                  BizPilot enforces operational boundaries across Admin, Sales Manager, and Sales
                  Representative roles—ready to evaluate live in the seeded demo workspace.
                </p>
              </div>
              <div className="flex lg:col-span-4 lg:justify-end">
                <Link
                  href="/login"
                  className="inline-flex h-11 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-md bg-primary px-5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                >
                  <span>Open Quick Test Login</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            </div>

            <RoleJourneyTabs roles={ROLE_JOURNEYS} />
          </div>
        </section>

        {/* 5. Lead capture and management */}
        <section
          id="lead-management"
          aria-labelledby="lead-management-heading"
          className="scroll-mt-20 border-b border-border bg-card"
        >
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 md:py-24">
            <div className="grid gap-6 lg:grid-cols-12 lg:items-end">
              <div className="min-w-0 space-y-2 lg:col-span-7">
                <h2
                  id="lead-management-heading"
                  className="font-display text-2xl font-semibold tracking-[-0.01em] text-foreground [text-wrap:balance] sm:text-3xl"
                >
                  Lead capture, deduplication, and automated routing
                </h2>
                <p className="max-w-[60ch] text-base leading-relaxed text-muted-foreground">
                  Centralize every inquiry from manual entry, bulk CSV files, or external web forms
                  without duplicate records or assignment delays.
                </p>
              </div>
              <p className="text-base text-muted-foreground lg:col-span-5 lg:text-right">
                Sources tracked across Website, Facebook, Referral, Cold Call, and Events.
              </p>
            </div>

            <LeadRoutingBeamDiagram />

            <SpotlightGrid className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Reveal delayMs={0} className="flex min-w-0">
                <div className="spotlight-card surface-interactive min-w-0 flex-1 rounded-lg border border-border bg-background p-5">
                  <UsersRound className="h-5 w-5 text-primary" aria-hidden="true" />
                  <h3 className="mt-3 text-base font-semibold text-foreground">
                    Email &amp; Phone Deduplication
                  </h3>
                  <p className="mt-1.5 text-base leading-relaxed text-muted-foreground">
                    Matches active leads and contacts by standardized email and international phone
                    number, flagging duplicates for Skip or Merge before import.
                  </p>
                </div>
              </Reveal>

              <Reveal delayMs={60} className="flex min-w-0">
                <div className="spotlight-card surface-interactive min-w-0 flex-1 rounded-lg border border-border bg-background p-5">
                  <FileSpreadsheet className="h-5 w-5 text-primary" aria-hidden="true" />
                  <h3 className="mt-3 text-base font-semibold text-foreground">
                    Bulk CSV Import &amp; Export
                  </h3>
                  <p className="mt-1.5 text-base leading-relaxed text-muted-foreground">
                    Validates uploaded rows, previews conflicts in a review table, commits clean
                    batches safely, and streams spreadsheet-safe CSV exports.
                  </p>
                </div>
              </Reveal>

              <Reveal delayMs={120} className="flex min-w-0">
                <div className="spotlight-card surface-interactive min-w-0 flex-1 rounded-lg border border-border bg-background p-5">
                  <GitBranch className="h-5 w-5 text-primary" aria-hidden="true" />
                  <h3 className="mt-3 text-base font-semibold text-foreground">
                    Round-Robin Lead Routing
                  </h3>
                  <p className="mt-1.5 text-base leading-relaxed text-muted-foreground">
                    Distributes incoming leads fairly across eligible reps with active-workload
                    balancing, ownership transfer logs, and instant live alerts.
                  </p>
                </div>
              </Reveal>

              <Reveal delayMs={180} className="flex min-w-0">
                <div className="spotlight-card surface-interactive min-w-0 flex-1 rounded-lg border border-border bg-background p-5">
                  <Globe className="h-5 w-5 text-primary" aria-hidden="true" />
                  <h3 className="mt-3 text-base font-semibold text-foreground">
                    Web-to-Lead Capture Form
                  </h3>
                  <p className="mt-1.5 text-base leading-relaxed text-muted-foreground">
                    Build custom lead capture forms, copy an embeddable snippet or hosted link, and
                    route website inquiries straight into your pipeline.
                  </p>
                </div>
              </Reveal>
            </SpotlightGrid>

            <div className="mt-4 rounded-lg border border-border bg-background p-6 surface-card">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-3">
                  <ArrowRightLeft
                    className="mt-1 h-5 w-5 shrink-0 text-primary"
                    aria-hidden="true"
                  />
                  <div className="min-w-0 space-y-1">
                    <h3 className="text-base font-semibold text-foreground">
                      One-click Lead-to-Deal conversion
                    </h3>
                    <p className="max-w-[72ch] text-base leading-relaxed text-muted-foreground">
                      In a single atomic step, BizPilot creates or links a Company, creates the
                      Contact and Deal in the Qualified stage, carries over all prior notes and
                      activities, and marks the lead as Converted.
                    </p>
                  </div>
                </div>
                <Badge variant="primary" className="w-fit shrink-0">
                  Atomic workflow
                </Badge>
              </div>
            </div>
          </div>
        </section>

        {/* 6. 360° contact and company profiles with unified communication timeline */}
        <section
          id="profiles-timeline"
          aria-labelledby="profiles-timeline-heading"
          className="scroll-mt-20 border-b border-border bg-background"
        >
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 md:py-24">
            <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
              <div className="min-w-0 space-y-5 lg:col-span-5">
                <h2
                  id="profiles-timeline-heading"
                  className="font-display text-2xl font-semibold tracking-[-0.01em] text-foreground [text-wrap:balance] sm:text-3xl"
                >
                  360° contact and company profiles with a unified communication timeline
                </h2>
                <p className="max-w-[58ch] text-base leading-relaxed text-muted-foreground">
                  Every contact and company shares one source of truth—linking company hierarchies,
                  active and past deals, attached files, open tasks, and every conversation in
                  chronological order.
                </p>

                <ul className="space-y-3 text-base leading-relaxed text-muted-foreground">
                  <li className="flex items-start gap-2.5">
                    <MessageSquareText
                      className="mt-1 h-4 w-4 shrink-0 text-primary"
                      aria-hidden="true"
                    />
                    <span>
                      Log calls, meetings, emails, and internal notes inline with outcome tags such
                      as Answered, Voicemail, or Demo Completed.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <RefreshCw className="mt-1 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                    <span>
                      Every logged interaction refreshes recency timestamps across linked records,
                      feeding lead scoring and stale deal alerts.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Search className="mt-1 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                    <span>
                      Jump to any lead, contact, company, or deal with{" "}
                      <span translate="no">Ctrl+K</span> Global Command Search and one-click Saved
                      Views.
                    </span>
                  </li>
                </ul>
              </div>

              <div className="min-w-0 lg:col-span-7">
                <Reveal>
                  <CommandPaletteDemo />
                  <Profile360Mock />
                </Reveal>
              </div>
            </div>
          </div>
        </section>

        {/* 7. Drag-and-drop pipeline and follow-up tasks */}
        <section
          id="pipeline-tasks"
          aria-labelledby="pipeline-tasks-heading"
          className="section-tint-wash scroll-mt-20 border-b border-border bg-muted/30"
        >
          <div className="mx-auto max-w-6xl space-y-8 px-4 py-16 sm:px-6 md:py-24">
            <div className="grid gap-6 lg:grid-cols-12 lg:items-end">
              <div className="min-w-0 space-y-2 lg:col-span-7">
                <h2
                  id="pipeline-tasks-heading"
                  className="font-display text-2xl font-semibold tracking-[-0.01em] text-foreground [text-wrap:balance] sm:text-3xl"
                >
                  Real-time drag-and-drop pipeline and follow-up tasks
                </h2>
                <p className="max-w-[60ch] text-base leading-relaxed text-muted-foreground">
                  Drag deals across all seven pipeline stages with live per-column counts and total
                  values. Stage moves sync instantaneously across teammates, record permanent stage
                  history, and require standardized Win/Loss reasons on close.
                </p>
              </div>
              <div className="min-w-0 rounded-lg border border-border bg-card p-5 lg:col-span-5">
                <div className="flex items-center gap-2.5">
                  <CalendarClock className="h-5 w-5 text-primary" aria-hidden="true" />
                  <h3 className="text-base font-semibold text-foreground">
                    Follow-Up Task Scheduler &amp; Reminders
                  </h3>
                </div>
                <p className="mt-2 text-base leading-relaxed text-muted-foreground">
                  Schedule Call, Meeting, Demo, Email, or Follow-up tasks linked to any record.
                  Overdue queues, scheduled background alerts, and automatic activity logging ensure
                  no callback is forgotten.
                </p>
              </div>
            </div>

            <KanbanStripMock />
          </div>
        </section>

        {/* 8. Quotations, product catalog and sales quotas */}
        <section
          id="quotations-quotas"
          aria-labelledby="quotations-quotas-heading"
          className="scroll-mt-20 border-b border-border bg-background"
        >
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 md:py-24">
            <div className="grid gap-6 lg:grid-cols-12 lg:items-end">
              <div className="min-w-0 space-y-2 lg:col-span-7">
                <h2
                  id="quotations-quotas-heading"
                  className="font-display text-2xl font-semibold tracking-[-0.01em] text-foreground [text-wrap:balance] sm:text-3xl"
                >
                  Product catalog, branded PDF quotations, and sales quotas
                </h2>
              </div>
              <p className="text-base leading-relaxed text-muted-foreground lg:col-span-5">
                Standardize pricing across your team, produce client-ready PDF quotes in seconds,
                and track live revenue targets as deals close.
              </p>
            </div>

            <div className="mt-10 grid gap-8 lg:grid-cols-12 lg:items-stretch">
              <Reveal className="flex min-w-0 flex-col lg:col-span-6">
                <QuotationPreviewMock />
              </Reveal>

              <div className="flex min-w-0 flex-col justify-between gap-4 lg:col-span-6">
                <Reveal delayMs={60} className="flex flex-1 flex-col">
                  <div className="surface-interactive flex-1 rounded-lg border border-border bg-card p-6">
                    <div className="flex items-center gap-2.5">
                      <Package className="h-5 w-5 text-primary" aria-hidden="true" />
                      <h3 className="text-base font-semibold text-foreground">
                        Product &amp; Service Catalog
                      </h3>
                    </div>
                    <p className="mt-2.5 text-base leading-relaxed text-muted-foreground">
                      Maintain reusable offerings with SKU, unit price, default tax rate, and
                      maximum discount caps validated against role permissions. Optionally sync
                      approved quotation totals directly to the deal value.
                    </p>
                  </div>
                </Reveal>

                <Reveal delayMs={120} className="flex flex-1 flex-col">
                  <div className="surface-interactive flex-1 rounded-lg border border-border bg-card p-6">
                    <div className="flex items-center gap-2.5">
                      <Target className="h-5 w-5 text-primary" aria-hidden="true" />
                      <h3 className="text-base font-semibold text-foreground">
                        Live Sales Quotas &amp; Team Leaderboard
                      </h3>
                    </div>
                    <p className="mt-2.5 text-base leading-relaxed text-muted-foreground">
                      Managers set monthly or quarterly revenue targets per rep and team-wide.
                      Moving a deal to Closed Won updates attainment progress bars, closed revenue,
                      and remaining target gaps in real time.
                    </p>
                  </div>
                </Reveal>
              </div>
            </div>
          </div>
        </section>

        {/* 9. Lead scoring, stale-deal risk detection and AI email drafting/summaries */}
        <section
          id="ai-intelligence"
          aria-labelledby="ai-intelligence-heading"
          className="scroll-mt-20 border-b border-border bg-card"
        >
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 md:py-24">
            <div className="grid gap-6 lg:grid-cols-12 lg:items-end">
              <div className="min-w-0 space-y-2 lg:col-span-7">
                <h2
                  id="ai-intelligence-heading"
                  className="font-display text-2xl font-semibold tracking-[-0.01em] text-foreground [text-wrap:balance] sm:text-3xl"
                >
                  Explainable scoring, stale deal risk alerts, and AI copilot
                </h2>
              </div>
              <p className="text-base leading-relaxed text-muted-foreground lg:col-span-5">
                Transparent rule-based prioritization paired with grounded AI assistance for
                outreach and deal handoffs.
              </p>
            </div>

            <div className="mt-10 grid gap-6 lg:grid-cols-12 lg:items-stretch">
              <div className="surface-card flex min-w-0 flex-col justify-between gap-5 rounded-lg border border-border bg-background p-6 lg:col-span-7">
                <div className="space-y-3">
                  <h3 className="text-lg font-semibold text-foreground">
                    Weighted Lead Scoring &amp; Stale Deal Risk Detection
                  </h3>
                  <p className="text-base leading-relaxed text-muted-foreground">
                    Configurable rule-based scoring evaluates lead details, sources, and logged
                    activity on a transparent 0–100 scale—without black-box guesswork. Daily scans
                    also flag inactive or stalled open deals as At Risk until a new activity or
                    stage move clears the alert.
                  </p>
                </div>
                <LeadScoreTiersStrip />
              </div>

              <div className="surface-card flex min-w-0 flex-col justify-between divide-y divide-border rounded-lg border border-border bg-background lg:col-span-5">
                <div className="space-y-2 p-6">
                  <div className="flex items-center gap-2.5">
                    <Sparkles className="h-5 w-5 text-primary" aria-hidden="true" />
                    <h3 className="text-base font-semibold text-foreground">
                      AI Sales Email Drafting
                    </h3>
                  </div>
                  <p className="text-base leading-relaxed text-muted-foreground">
                    Draft follow-ups, proposal covers, or meeting recaps grounded in contact, deal,
                    quotation, and recent conversation history—choosing Professional, Friendly, or
                    Concise tones and sending directly with automatic timeline logging.
                  </p>
                </div>

                <div className="space-y-2 p-6">
                  <h3 className="text-base font-semibold text-foreground">
                    One-Click Interaction Summarization
                  </h3>
                  <p className="text-base leading-relaxed text-muted-foreground">
                    Generate a structured digest of Current Status, Key Client Needs or Objections,
                    and Recommended Next Steps that convert into Follow-Up Tasks in one click.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 10. Analytics and weighted revenue forecasting */}
        <section
          id="analytics-forecasting"
          aria-labelledby="analytics-forecasting-heading"
          className="scroll-mt-20 border-b border-border bg-background"
        >
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 md:py-24">
            <div className="grid gap-8 lg:grid-cols-12 lg:items-stretch lg:gap-10">
              <div className="flex min-w-0 flex-col gap-6 lg:col-span-6">
                <div className="space-y-3">
                  <h2
                    id="analytics-forecasting-heading"
                    className="font-display text-2xl font-semibold tracking-[-0.01em] text-foreground [text-wrap:balance] sm:text-3xl"
                  >
                    Sales analytics and weighted revenue forecasting
                  </h2>
                  <p className="max-w-[58ch] text-base leading-relaxed text-muted-foreground">
                    Replace spreadsheet guesswork with stage-by-stage conversion visibility, cycle
                    velocity metrics, and exportable executive reports filtered by date range and
                    rep.
                  </p>
                </div>
                <ForecastFormulaCard />
              </div>

              <div className="surface-card flex min-w-0 flex-col justify-between divide-y divide-border rounded-lg border border-border bg-card lg:col-span-6">
                <div className="flex items-start gap-3 p-6">
                  <BarChart3 className="mt-1 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
                  <div className="min-w-0 flex-1 space-y-2.5">
                    <h3 className="text-base font-semibold text-foreground">
                      Funnel Conversion &amp; Cycle Velocity
                    </h3>
                    <p className="text-base leading-relaxed text-muted-foreground">
                      Measure stage-to-stage progression rates and average days from deal creation
                      to Closed Won across active pipelines.
                    </p>
                    <div
                      aria-label="Illustrative example of funnel stage bars"
                      className="space-y-1.5 pt-1 text-xs text-muted-foreground"
                    >
                      <div className="flex items-center gap-2">
                        <span className="w-20 shrink-0">Qualified</span>
                        <div className="h-2 flex-1 rounded-full bg-muted">
                          <div className="h-2 w-[78%] rounded-full bg-primary/60" />
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="w-20 shrink-0">Proposal</span>
                        <div className="h-2 flex-1 rounded-full bg-muted">
                          <div className="h-2 w-[52%] rounded-full bg-primary/80" />
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="w-20 shrink-0">Closed Won</span>
                        <div className="h-2 flex-1 rounded-full bg-muted">
                          <div className="h-2 w-[34%] rounded-full bg-success" />
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex items-start gap-3 p-6">
                  <CheckCircle2 className="mt-1 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
                  <div className="min-w-0 flex-1 space-y-2.5">
                    <h3 className="text-base font-semibold text-foreground">
                      Win/Loss Reasons &amp; Lead Source ROI
                    </h3>
                    <p className="text-base leading-relaxed text-muted-foreground">
                      Compare standardized Win/Loss reasons alongside channel conversion performance
                      to see which lead sources produce closed revenue.
                    </p>
                    <div className="space-y-1.5 pt-1 text-xs">
                      <div className="flex items-center justify-between text-muted-foreground">
                        <span>Won vs. Lost split</span>
                        <span>Illustrative example</span>
                      </div>
                      <div
                        className="flex h-2.5 w-full overflow-hidden rounded-full bg-muted"
                        role="img"
                        aria-label="Illustrative example split bar showing Closed Won and Closed Lost share"
                      >
                        <div className="h-full w-[68%] bg-success" />
                        <div className="h-full w-[32%] bg-destructive/75" />
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex items-start gap-3 p-6">
                  <FileSpreadsheet
                    className="mt-1 h-5 w-5 shrink-0 text-primary"
                    aria-hidden="true"
                  />
                  <div className="min-w-0 flex-1 space-y-2.5">
                    <h3 className="text-base font-semibold text-foreground">
                      PDF &amp; CSV Executive Report Exports
                    </h3>
                    <p className="text-base leading-relaxed text-muted-foreground">
                      Filter metrics by date range or sales representative and stream formatted PDF
                      or CSV reports for leadership reviews.
                    </p>
                    <div className="flex flex-wrap gap-2 pt-1">
                      <Badge variant="neutral">PDF Executive Report</Badge>
                      <Badge variant="neutral">CSV Data Export</Badge>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 11. Collaboration and post-sale */}
        <section
          id="collaboration-post-sale"
          aria-labelledby="collaboration-post-sale-heading"
          className="section-tint-wash scroll-mt-20 bg-muted/30"
        >
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 md:py-24">
            <div className="grid gap-6 lg:grid-cols-12 lg:items-end">
              <div className="min-w-0 space-y-2 lg:col-span-7">
                <h2
                  id="collaboration-post-sale-heading"
                  className="font-display text-2xl font-semibold tracking-[-0.01em] text-foreground [text-wrap:balance] sm:text-3xl"
                >
                  Team collaboration, engagement tracking, and post-sale renewals
                </h2>
              </div>
              <p className="text-base leading-relaxed text-muted-foreground lg:col-span-5">
                Keep outbound messaging consistent, spot buyer intent in real time, coordinate on
                deals, and protect recurring revenue.
              </p>
            </div>

            <div className="mt-10 grid gap-6 lg:grid-cols-12 lg:items-stretch">
              {/* Hero bento tile */}
              <Reveal className="flex min-w-0 flex-col lg:col-span-6">
                <div className="surface-interactive flex min-w-0 flex-1 flex-col justify-between gap-5 rounded-lg border border-border bg-card p-6">
                  <div className="space-y-3">
                    <div className="flex items-center gap-2.5">
                      <BellRing className="h-5 w-5 text-primary" aria-hidden="true" />
                      <h3 className="text-lg font-semibold text-foreground">
                        Post-Sale Lifecycle &amp; 30-Day Renewal Alerts
                      </h3>
                    </div>
                    <p className="text-base leading-relaxed text-muted-foreground">
                      Closed Won deals transition companies to Active Customer status with optional
                      contract end dates. Automated daily checks send 30-day renewal alerts and let
                      account owners spin up Renewal or Upsell deals pre-linked to the existing
                      Company and Contact in one click.
                    </p>
                  </div>
                  <RenewalAlertPreview />
                </div>
              </Reveal>

              {/* Stacked tiles */}
              <div className="flex min-w-0 flex-col justify-between gap-6 lg:col-span-6">
                <Reveal delayMs={60} className="flex flex-1 flex-col">
                  <div className="surface-interactive flex-1 rounded-lg border border-border bg-card p-6">
                    <div className="flex items-center gap-2.5">
                      <MailCheck className="h-5 w-5 text-primary" aria-hidden="true" />
                      <h3 className="text-base font-semibold text-foreground">
                        Email Templates &amp; Open/Click Engagement Tracking
                      </h3>
                    </div>
                    <p className="mt-2.5 text-base leading-relaxed text-muted-foreground">
                      Select shared templates with dynamic contact, company, and deal placeholders,
                      then receive timeline logs and instant alerts when prospects open emails or
                      click proposal links.
                    </p>
                  </div>
                </Reveal>

                <Reveal delayMs={120} className="flex flex-1 flex-col">
                  <div className="surface-interactive flex-1 rounded-lg border border-border bg-card p-6">
                    <div className="flex items-center gap-2.5">
                      <AtSign className="h-5 w-5 text-primary" aria-hidden="true" />
                      <h3 className="text-base font-semibold text-foreground">
                        Live Deal Presence &amp; @mentions
                      </h3>
                    </div>
                    <p className="mt-2.5 text-base leading-relaxed text-muted-foreground">
                      See which teammates are actively viewing the same deal, and tag managers with{" "}
                      <span translate="no">@mentions</span> inside internal notes for instant
                      deep-linked notifications without leaving the deal workspace.
                    </p>
                  </div>
                </Reveal>
              </div>
            </div>
          </div>
        </section>

        {/* 12. Secure multi-tenant foundation */}
        <section
          id="security"
          aria-labelledby="security-heading"
          className="security-dark-grid grain-overlay scroll-mt-20 bg-slate-950 text-slate-50"
        >
          {/* 112px gradient transition from light Section 11 into dark Section 12 */}
          <div
            aria-hidden="true"
            className="h-28 w-full bg-gradient-to-b from-[color-mix(in_srgb,hsl(var(--muted))_30%,hsl(var(--background)))] via-slate-900/75 to-transparent"
          />

          <div className="mx-auto max-w-6xl px-4 pb-16 pt-8 sm:px-6 md:pb-24 md:pt-12">
            <div className="grid gap-6 lg:grid-cols-12 lg:items-end">
              <div className="min-w-0 space-y-2 lg:col-span-7">
                <h2
                  id="security-heading"
                  className="font-display text-2xl font-semibold tracking-[-0.01em] text-white [text-wrap:balance] sm:text-3xl"
                >
                  Secure{" "}
                  <span className="bg-gradient-to-r from-sky-400 to-blue-400 bg-clip-text text-transparent">
                    multi-tenant foundation
                  </span>{" "}
                  and governance
                </h2>
              </div>
              <p className="text-base leading-relaxed text-slate-300 [text-wrap:pretty] lg:col-span-5">
                Every workflow runs on strict workspace isolation, transactional integrity, and
                role-scoped governance from day one.
              </p>
            </div>

            <div className="mt-10 grid gap-8 lg:grid-cols-12 lg:items-stretch">
              <ol className="flex flex-col justify-between divide-y divide-white/10 rounded-lg border border-white/10 bg-white/[0.04] backdrop-blur-sm lg:col-span-7">
                {GOVERNANCE_STEPS.map((item, index) => (
                  <li key={item.title} className="flex flex-1 items-start gap-4 p-5">
                    <span className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-sky-400/15 text-xs font-semibold tabular-nums text-sky-300">
                      {index + 1}
                    </span>
                    <div className="min-w-0 space-y-1">
                      <h3 className="text-base font-semibold text-white">{item.title}</h3>
                      <p className="text-base leading-relaxed text-slate-300">{item.description}</p>
                    </div>
                  </li>
                ))}
              </ol>

              <div className="flex min-w-0 flex-col justify-between rounded-lg border border-white/10 bg-white/[0.04] p-6 backdrop-blur-sm lg:col-span-5">
                <div>
                  <h3 className="text-lg font-semibold text-white">
                    Purpose-built Hybrid Architecture
                  </h3>
                  <p className="mt-2 text-base leading-relaxed text-slate-300">
                    Each protocol handles the workload it fits best—combining typed relational
                    queries, ephemeral real-time rooms, and streaming binary endpoints.
                  </p>
                </div>

                <dl className="mt-6 space-y-4 border-t border-white/10 pt-5">
                  <div>
                    <dt className="text-base font-semibold text-white">
                      Relational Application API
                    </dt>
                    <dd className="mt-1 text-base leading-relaxed text-slate-300">
                      Powers 360° profiles, Kanban boards, quotations, quotas, and analytics with
                      strictly typed contracts and zero over-fetching.
                    </dd>
                  </div>
                  <div>
                    <dt className="text-base font-semibold text-white">
                      Real-Time Workspace Rooms
                    </dt>
                    <dd className="mt-1 text-base leading-relaxed text-slate-300">
                      Delivers live pipeline updates, assignment alerts, quota progress, and deal
                      presence with automatic reconnection.
                    </dd>
                  </div>
                  <div>
                    <dt className="text-base font-semibold text-white">
                      Streaming &amp; Webhook Endpoints
                    </dt>
                    <dd className="mt-1 text-base leading-relaxed text-slate-300">
                      Handles bulk CSV uploads, branded PDF streaming, engagement tracking, and
                      public Web-to-Lead capture.
                    </dd>
                  </div>
                </dl>
              </div>
            </div>

            <TenantIsolationVisual />
          </div>
        </section>
      </main>

      {/* Dark Footer continuing Section 12 with Closing CTA band */}
      <footer className="border-t border-white/10 bg-slate-950 text-slate-200">
        <div className="border-b border-white/10 bg-[radial-gradient(60%_80%_at_50%_0%,hsl(var(--primary)/0.16),transparent_75%)]">
          <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-4 py-12 sm:px-6 lg:flex-row lg:items-center">
            <div className="min-w-0 space-y-2">
              <p className="font-display text-2xl font-semibold tracking-[-0.01em] text-white [text-wrap:balance]">
                Ready to bring discipline to your sales pipeline?
              </p>
              <p className="max-w-[56ch] text-base leading-relaxed text-slate-300 [text-wrap:pretty]">
                Evaluate the seeded workspace across Admin, Sales Manager, and Sales Representative
                roles.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Link
                href="/login"
                className="group inline-flex h-11 items-center justify-center gap-2 whitespace-nowrap rounded-md bg-primary px-5 text-sm font-medium text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950"
              >
                <span>Try Live Demo</span>
                <ArrowRight
                  className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </Link>
              <Link
                href="/register"
                className="inline-flex h-11 items-center justify-center whitespace-nowrap rounded-md border border-white/20 bg-white/[0.05] px-5 text-sm font-medium text-white transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950"
              >
                Create Workspace
              </Link>
            </div>
          </div>
        </div>
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
          <div className="grid gap-8 md:grid-cols-12">
            <div className="space-y-3 md:col-span-4">
              <Link
                href="/"
                aria-label="BizPilot home"
                className="inline-block w-fit rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950"
              >
                <BizPilotLogo inverted />
              </Link>
              <p className="max-w-[34ch] text-base leading-relaxed text-slate-300">
                Multi-tenant B2B CRM and Sales Pipeline Management platform for consultative sales
                teams.
              </p>
            </div>

            <nav
              aria-label="Homepage sections"
              className="grid grid-cols-2 gap-x-6 gap-y-2.5 text-sm sm:grid-cols-3 md:col-span-6"
            >
              {FOOTER_SECTION_LINKS.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  className="w-fit rounded-sm text-slate-300 transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950"
                >
                  {item.label}
                </a>
              ))}
            </nav>

            <nav
              aria-label="Account navigation"
              className="flex flex-col gap-2.5 text-sm md:col-span-2 md:items-end"
            >
              <Link
                href="/login"
                className="w-fit rounded-sm font-medium text-white transition-colors hover:text-sky-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950"
              >
                Sign in
              </Link>
              <Link
                href="/register"
                className="w-fit rounded-sm font-medium text-sky-400 transition-colors hover:text-sky-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950"
              >
                Create workspace
              </Link>
            </nav>
          </div>
        </div>
      </footer>
    </div>
  );
}
