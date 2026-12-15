import { Counter, Histogram, Registry, collectDefaultMetrics } from "prom-client";

export interface AppMetrics {
  registry: Registry;
  httpRequestDurationSeconds: Histogram<"method" | "route" | "status_code">;
  graphqlOperationsTotal: Counter<"operation_type" | "status">;
}

export function createMetrics(): AppMetrics {
  const registry = new Registry();
  collectDefaultMetrics({ register: registry });

  const httpRequestDurationSeconds = new Histogram({
    name: "bizpilot_http_request_duration_seconds",
    help: "Duration of HTTP requests in seconds",
    labelNames: ["method", "route", "status_code"],
    buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5],
    registers: [registry],
  });

  const graphqlOperationsTotal = new Counter({
    name: "bizpilot_graphql_operations_total",
    help: "Count of GraphQL operations processed",
    labelNames: ["operation_type", "status"],
    registers: [registry],
  });

  return {
    registry,
    httpRequestDurationSeconds,
    graphqlOperationsTotal,
  };
}
