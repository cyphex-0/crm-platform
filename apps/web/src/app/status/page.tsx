import Link from "next/link";
import { BizPilotLogo } from "../../components/layout/bizpilot-logo";
import { BootstrapStatus } from "../bootstrap-status";

export default function StatusPage() {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between px-4 sm:px-6">
          <Link
            href="/"
            aria-label="BizPilot home"
            className="rounded-md py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
          >
            <BizPilotLogo />
          </Link>
          <Link
            href="/"
            className="rounded-md px-3 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
          >
            Back to Home
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-12 sm:px-6">
        <div className="mb-6 space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            System Readiness
          </h1>
          <p className="text-base text-muted-foreground">
            Live connectivity check for REST API, PostgreSQL, Redis, and GraphQL endpoints.
          </p>
        </div>

        <BootstrapStatus />
      </main>
    </div>
  );
}
