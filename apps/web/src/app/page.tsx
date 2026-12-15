import { BootstrapStatus } from "./bootstrap-status";

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-4xl flex-col justify-center gap-6 px-6 py-12">
      <header className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-wider text-primary">
          BizPilot Platform — Phase 0B Core Spine
        </p>
        <h1 className="text-3xl font-bold tracking-tight text-foreground">
          BizPilot Multi-Tenant CRM Foundation
        </h1>
        <p className="text-sm text-muted-foreground">
          Application runtime is booted. Feature modules (Auth, Leads, 360° Profiles, Kanban,
          Routing, Quotes, AI Copilot, and Analytics) are delivered sequentially in Phases 1–8.
        </p>
      </header>

      <BootstrapStatus />
    </main>
  );
}
