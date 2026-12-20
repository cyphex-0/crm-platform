import {
  ArrowRight,
  ArrowRightLeft,
  FileSpreadsheet,
  History,
  Network,
  ShieldCheck,
  UsersRound,
} from "lucide-react";
import Link from "next/link";
import { WorkspacePreview } from "../components/landing/workspace-preview";
import { BizPilotLogo } from "../components/layout/bizpilot-logo";
import { HomeNavbar } from "../components/layout/public-navbar";
import { Badge, type BadgeVariant } from "../components/ui/badge";
import { BootstrapStatus } from "./bootstrap-status";

interface CapabilityItem {
  title: string;
  description: string;
  icon: typeof UsersRound;
}

interface RoleItem {
  title: string;
  role: "ADMIN" | "MANAGER" | "REP";
  badgeVariant: BadgeVariant;
  description: string;
  email: string;
}

const CAPABILITIES: readonly CapabilityItem[] = [
  {
    title: "Lead Management & Deduplication",
    description:
      "Normalized email and E.164 phone matching checks active leads and contacts before duplicate records enter your pipeline.",
    icon: UsersRound,
  },
  {
    title: "Streaming Bulk CSV Import & Export",
    description:
      "Multi-step upload preview with Skip or Merge conflict handling, chunked commits, and formula-safe CSV exports.",
    icon: FileSpreadsheet,
  },
  {
    title: "Atomic Lead-to-Deal Conversion",
    description:
      "Transaction-locked creation of linked Company, Contact, and Deal records with full notes and ownership history carry-over.",
    icon: ArrowRightLeft,
  },
  {
    title: "Multi-Tenant Workspace & RBAC",
    description:
      "Strict organization isolation, live-verified Admin, Manager, and Rep permissions, and configurable rep visibility scopes.",
    icon: ShieldCheck,
  },
  {
    title: "Immutable Audit Log & Recycle Bin",
    description:
      "Append-only field-level JSON diffs, soft-delete recovery, and transactional portfolio reassignment during offboarding.",
    icon: History,
  },
  {
    title: "Hybrid GraphQL, REST & Realtime Architecture",
    description:
      "Typed GraphQL queries backed by DataLoaders, streaming REST endpoints for CSV and branding assets, and Socket.IO readiness.",
    icon: Network,
  },
];

const EVALUATION_ROLES: readonly RoleItem[] = [
  {
    title: "Workspace Admin",
    role: "ADMIN",
    badgeVariant: "primary",
    description:
      "Configures company profile, currency and tax defaults, pipeline stages, user roles, lead scoring weights, Audit Log, and Recycle Bin access.",
    email: "admin@bizpilot.demo",
  },
  {
    title: "Sales Manager",
    role: "MANAGER",
    badgeVariant: "warning",
    description:
      "Monitors team-wide leads and deals, reassigns records, exports filtered lead reports, reopens closed deals, and manages routing policies.",
    email: "manager@bizpilot.demo",
  },
  {
    title: "Sales Representative",
    role: "REP",
    badgeVariant: "neutral",
    description:
      "Works assigned leads, imports CSV batches, converts qualified prospects into deals, advances stages, and logs calls, meetings, and notes.",
    email: "rep@bizpilot.demo",
  },
];

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <HomeNavbar />

      <main id="main-content" className="flex-1">
        {/* Hero */}
        <section className="border-b border-border bg-card">
          <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-14 sm:px-6 md:py-20 lg:grid-cols-12 lg:gap-12">
            <div className="min-w-0 space-y-6 lg:col-span-6">
              <Badge variant="primary">Multi-Tenant B2B Sales CRM</Badge>

              <div className="space-y-4">
                <h1 className="text-3xl font-bold tracking-tight text-foreground [text-wrap:balance] sm:text-4xl lg:text-[2.75rem] lg:leading-[1.12]">
                  Your sales command center, from first lead to closed deal.
                </h1>
                <p className="max-w-[54ch] text-base leading-relaxed text-muted-foreground">
                  Replace scattered spreadsheets with structured lead management, automatic
                  deduplication, streaming CSV workflows, and governed pipelines built for growing
                  B2B teams.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  href="/login"
                  className="inline-flex h-10 items-center justify-center gap-2 whitespace-nowrap rounded-md bg-primary px-5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                >
                  <span>Try Live Demo</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link
                  href="/register"
                  className="inline-flex h-10 items-center justify-center whitespace-nowrap rounded-md border border-border bg-card px-5 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                >
                  Create Workspace
                </Link>
              </div>

              <p className="text-xs leading-relaxed text-muted-foreground">
                3 pre-seeded role accounts are available on{" "}
                <Link
                  href="/login"
                  className="rounded-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1"
                >
                  /login
                </Link>{" "}
                for instant Admin, Manager, and Rep evaluation.
              </p>
            </div>

            <div className="min-w-0 lg:col-span-6">
              <WorkspacePreview />
            </div>
          </div>
        </section>

        {/* Core Capabilities */}
        <section
          id="features"
          aria-labelledby="features-heading"
          className="scroll-mt-20 mx-auto max-w-6xl px-4 py-16 sm:px-6 md:py-20"
        >
          <div className="mb-10 max-w-2xl space-y-2">
            <h2
              id="features-heading"
              className="text-2xl font-semibold tracking-tight text-foreground [text-wrap:balance] sm:text-3xl"
            >
              Core capabilities built for real sales operations
            </h2>
            <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
              Every module shares one tenant-scoped foundation, strict validation, and transactional
              integrity.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {CAPABILITIES.map((item) => {
              const Icon = item.icon;
              return (
                <article
                  key={item.title}
                  className="flex min-w-0 flex-col gap-3 rounded-lg border border-border bg-card p-6 transition-colors hover:border-primary/40"
                >
                  <div className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <h3 className="text-base font-semibold text-foreground">{item.title}</h3>
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    {item.description}
                  </p>
                </article>
              );
            })}
          </div>
        </section>

        {/* 3-Role Live Evaluation Strip */}
        <section
          id="roles"
          aria-labelledby="roles-heading"
          className="scroll-mt-20 border-t border-border bg-muted/35"
        >
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 md:py-20">
            <div className="mb-10 max-w-2xl space-y-2">
              <h2
                id="roles-heading"
                className="text-2xl font-semibold tracking-tight text-foreground [text-wrap:balance] sm:text-3xl"
              >
                Evaluate every workspace role in one click
              </h2>
              <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
                Test live role-scoped authentication across Admin, Sales Manager, and Sales
                Representative permissions inside the seeded demo workspace.
              </p>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              {EVALUATION_ROLES.map((item) => (
                <article
                  key={item.role}
                  className="flex min-w-0 flex-col justify-between gap-4 rounded-lg border border-border bg-card p-6"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-base font-semibold text-foreground">{item.title}</h3>
                      <Badge variant={item.badgeVariant}>{item.role}</Badge>
                    </div>
                    <p className="text-sm leading-relaxed text-muted-foreground">
                      {item.description}
                    </p>
                  </div>
                  <p
                    translate="no"
                    className="truncate border-t border-border pt-3 text-xs font-medium text-muted-foreground"
                  >
                    {item.email}
                  </p>
                </article>
              ))}
            </div>

            <div className="mt-6 flex flex-col items-start justify-between gap-4 rounded-lg border border-border bg-card px-6 py-5 sm:flex-row sm:items-center">
              <div className="space-y-0.5">
                <p className="text-sm font-semibold text-foreground">
                  Ready to inspect live role boundaries?
                </p>
                <p className="text-sm text-muted-foreground">
                  Launch the seeded <span translate="no">BizPilot Demo Workspace</span> directly
                  from the Quick Test Login panel.
                </p>
              </div>
              <Link
                href="/login"
                className="inline-flex h-10 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-md bg-primary px-5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
              >
                <span>Open Quick Test Login</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </section>

        {/* Compact Live System Readiness */}
        <div className="mx-auto max-w-6xl px-4 pb-12 pt-10 sm:px-6">
          <BootstrapStatus />
        </div>
      </main>

      {/* Minimal Footer */}
      <footer className="border-t border-border bg-card">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 px-4 py-8 sm:flex-row sm:items-center sm:px-6">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-3">
            <Link
              href="/"
              aria-label="BizPilot home"
              className="w-fit rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
            >
              <BizPilotLogo />
            </Link>
            <span aria-hidden="true" className="hidden text-border sm:inline">
              |
            </span>
            <p className="text-xs text-muted-foreground">
              Multi-tenant B2B CRM &amp; sales pipeline platform.
            </p>
          </div>

          <nav aria-label="Footer navigation" className="flex items-center gap-5 text-sm">
            <Link
              href="/login"
              className="rounded-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
            >
              Sign in
            </Link>
            <Link
              href="/register"
              className="rounded-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
            >
              Create workspace
            </Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
