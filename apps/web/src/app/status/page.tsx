import { AuthNavbar } from "../../components/layout/public-navbar";
import { BootstrapStatus } from "../bootstrap-status";

export default function StatusPage() {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <AuthNavbar />

      <main id="main-content" className="mx-auto w-full max-w-4xl flex-1 px-4 py-12 sm:px-6">
        <div className="mb-6 space-y-1">
          <h1 className="font-display text-2xl font-bold tracking-[-0.015em] text-foreground [text-wrap:balance]">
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
