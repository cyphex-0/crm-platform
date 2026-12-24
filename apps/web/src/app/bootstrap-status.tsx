"use client";

import { gql, useQuery } from "@apollo/client";
import { RefreshCw } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Badge, type BadgeVariant } from "../components/ui/badge";
import { Button } from "../components/ui/button";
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

function getStatusBadgeVariant(value: string): BadgeVariant {
  if (value === "ready" || value === "ok") {
    return "success";
  }
  if (value === "unreachable") {
    return "destructive";
  }
  if (value === "degraded") {
    return "warning";
  }
  return "neutral";
}

export function BootstrapStatus({ headingAs = "h2" }: { headingAs?: "h2" | "h3" } = {}) {
  const Heading = headingAs;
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

  const graphqlStatus = loading ? "checking" : error ? "unreachable" : (data?.health ?? "unknown");

  return (
    <aside
      aria-label="System Connectivity Status"
      className="mt-8 flex flex-col gap-4 rounded-lg border border-border bg-background/60 px-5 py-4 lg:flex-row lg:items-center lg:justify-between"
    >
      <div className="min-w-0 space-y-0.5">
        <Heading className="text-sm font-semibold text-foreground">
          BizPilot Multi-Tenant CRM Foundation
        </Heading>
        <p className="truncate text-xs text-muted-foreground">
          Live readiness check against{" "}
          <span translate="no">{publicEnv.NEXT_PUBLIC_API_URL || "same-origin proxy"}</span>
        </p>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-5">
        <dl
          aria-live="polite"
          className="flex flex-wrap items-center gap-x-5 gap-y-2 sm:flex-nowrap sm:divide-x sm:divide-border"
        >
          <div className="flex items-center gap-2">
            <dt className="whitespace-nowrap text-xs text-muted-foreground">REST API</dt>
            <dd className="flex items-center gap-2">
              <Badge variant={getStatusBadgeVariant(readyState.status)}>
                <span data-testid="rest-status">{readyState.status}</span>
              </Badge>
              {readyState.postgres ? (
                <span className="hidden whitespace-nowrap text-[11px] text-muted-foreground xl:inline">
                  PG: {readyState.postgres} · Redis: {readyState.redis}
                </span>
              ) : null}
            </dd>
          </div>

          <div className="flex items-center gap-2 sm:pl-5">
            <dt className="whitespace-nowrap text-xs text-muted-foreground">GraphQL</dt>
            <dd>
              <Badge variant={getStatusBadgeVariant(graphqlStatus)}>
                <span data-testid="graphql-status">{graphqlStatus}</span>
              </Badge>
            </dd>
          </div>
        </dl>

        <Button
          variant="secondary"
          size="sm"
          className="self-start sm:self-auto"
          onClick={() => {
            void checkReadiness();
            void refetch();
          }}
        >
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Refresh</span>
        </Button>
      </div>
    </aside>
  );
}
