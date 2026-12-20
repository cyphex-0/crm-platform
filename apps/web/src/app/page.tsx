import Link from "next/link";
import { HomeNavbar } from "../components/layout/public-navbar";
import { BootstrapStatus } from "./bootstrap-status";

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <HomeNavbar />
      <main
        id="main-content"
        className="mx-auto flex w-full max-w-4xl flex-1 flex-col justify-center gap-6 px-6 py-12"
      >
        <header className="space-y-3">
          <h1 className="text-3xl font-bold tracking-tight text-foreground">
            BizPilot Multi-Tenant CRM Foundation
          </h1>
          <p className="max-w-2xl text-sm text-muted-foreground">
            Multi-tenant B2B CRM platform with organization isolation, role-based access control,
            workspace governance, immutable audit logging, and soft-delete recovery.
          </p>
          <div className="flex flex-wrap gap-3 pt-1">
            <Link
              href="/login"
              className="inline-flex h-9 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              Sign in
            </Link>
            <Link
              href="/register"
              className="inline-flex h-9 items-center rounded-md border border-border bg-card px-4 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              Create workspace
            </Link>
            <Link
              href="/dashboard"
              className="inline-flex h-9 items-center rounded-md border border-border bg-card px-4 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              Open dashboard
            </Link>
          </div>
        </header>

        <BootstrapStatus />
      </main>
    </div>
  );
}
