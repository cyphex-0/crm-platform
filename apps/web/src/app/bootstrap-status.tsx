"use client";

import { gql, useQuery } from "@apollo/client";
import { useCallback, useEffect, useState } from "react";
import { publicEnv } from "../lib/env";

const HEALTH_QUERY = gql`
  query BootstrapHealth {
    health
    serverTime
  }
`;

interface HealthQueryData {
  health: string;
  serverTime: string;
}

interface ReadyProbeState {
  status: "checking" | "ready" | "degraded" | "unreachable";
  postgres?: string;
  redis?: string;
}

export function BootstrapStatus() {
  const [readyState, setReadyState] = useState<ReadyProbeState>({ status: "checking" });
  const { data, loading, error, refetch } = useQuery<HealthQueryData>(HEALTH_QUERY, {
    fetchPolicy: "network-only",
  });

  const checkReadiness = useCallback(async () => {
    setReadyState({ status: "checking" });
    try {
      const response = await fetch(`${publicEnv.NEXT_PUBLIC_API_URL}/health/ready`, {
        credentials: "include",
      });
      const payload = (await response.json()) as {
        status?: string;
        checks?: { postgres?: string; redis?: string };
      };
      setReadyState({
        status: response.ok && payload.status === "ready" ? "ready" : "degraded",
        postgres: payload.checks?.postgres ?? "unknown",
        redis: payload.checks?.redis ?? "unknown",
      });
    } catch {
      setReadyState({ status: "unreachable" });
    }
  }, []);

  useEffect(() => {
    void checkReadiness();
  }, [checkReadiness]);

  return (
    <section
      aria-label="System Connectivity Status"
      className="rounded-lg border border-border bg-card p-6 shadow-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
        <div>
          <h2 className="text-lg font-semibold text-card-foreground">Core Spine Connectivity</h2>
          <p className="text-sm text-muted-foreground">
            Live verification against {publicEnv.NEXT_PUBLIC_API_URL}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            void checkReadiness();
            void refetch();
          }}
          className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90 focus:outline-none focus:ring-2 focus:ring-primary"
        >
          Refresh Probes
        </button>
      </div>

      <dl className="mt-4 grid gap-4 sm:grid-cols-2">
        <div className="rounded-md border border-border bg-background p-4">
          <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            REST Readiness (/health/ready)
          </dt>
          <dd className="mt-1 text-sm font-semibold text-foreground" data-testid="rest-status">
            {readyState.status}
          </dd>
          {readyState.postgres ? (
            <p className="mt-1 text-xs text-muted-foreground">
              PostgreSQL: {readyState.postgres} · Redis: {readyState.redis}
            </p>
          ) : null}
        </div>

        <div className="rounded-md border border-border bg-background p-4">
          <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            GraphQL Endpoint (/graphql)
          </dt>
          <dd className="mt-1 text-sm font-semibold text-foreground" data-testid="graphql-status">
            {loading ? "checking" : error ? "unreachable" : (data?.health ?? "unknown")}
          </dd>
          {data?.serverTime ? (
            <p className="mt-1 text-xs text-muted-foreground">Server time: {data.serverTime}</p>
          ) : null}
        </div>
      </dl>
    </section>
  );
}
