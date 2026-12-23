import { Counter, Gauge, Histogram, Registry, collectDefaultMetrics } from "prom-client";

export interface AppMetrics {
  registry: Registry;
  httpRequestDurationSeconds: Histogram<"method" | "route" | "status_code">;
  graphqlOperationsTotal: Counter<"operation_type" | "status">;
  graphqlOperationDurationSeconds: Histogram<"operation_type" | "operation_name" | "status">;
  socketioActiveConnections: Gauge;
  socketioActiveRooms: Gauge;
  emailOutboxPending: Gauge;
  emailOutboxDeadLetter: Gauge;
  jobExecutionsTotal: Counter<"job_name" | "status">;
  aiRequestsTotal: Counter<"feature" | "provider" | "status">;
  aiRequestDurationSeconds: Histogram<"feature" | "provider" | "status">;
  aiTokensTotal: Counter<"feature" | "provider" | "type">;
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

  const graphqlOperationDurationSeconds = new Histogram({
    name: "bizpilot_graphql_operation_duration_seconds",
    help: "Duration of GraphQL operations in seconds",
    labelNames: ["operation_type", "operation_name", "status"],
    buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5],
    registers: [registry],
  });

  const socketioActiveConnections = new Gauge({
    name: "bizpilot_socketio_active_connections",
    help: "Number of currently connected Socket.IO clients",
    registers: [registry],
  });

  const socketioActiveRooms = new Gauge({
    name: "bizpilot_socketio_active_rooms",
    help: "Number of currently active non-private Socket.IO rooms",
    registers: [registry],
  });

  const emailOutboxPending = new Gauge({
    name: "bizpilot_email_outbox_pending",
    help: "Current count of PENDING EmailOutbox rows",
    registers: [registry],
  });

  const emailOutboxDeadLetter = new Gauge({
    name: "bizpilot_email_outbox_dead_letter",
    help: "Current count of DEAD_LETTER EmailOutbox rows",
    registers: [registry],
  });

  const jobExecutionsTotal = new Counter({
    name: "bizpilot_job_executions_total",
    help: "Count of scheduled background job executions by status",
    labelNames: ["job_name", "status"],
    registers: [registry],
  });

  const aiRequestsTotal = new Counter({
    name: "bizpilot_ai_requests_total",
    help: "Count of AI gateway requests by feature, provider, and status",
    labelNames: ["feature", "provider", "status"],
    registers: [registry],
  });

  const aiRequestDurationSeconds = new Histogram({
    name: "bizpilot_ai_request_duration_seconds",
    help: "Duration of AI gateway requests in seconds",
    labelNames: ["feature", "provider", "status"],
    buckets: [0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10, 15],
    registers: [registry],
  });

  const aiTokensTotal = new Counter({
    name: "bizpilot_ai_tokens_total",
    help: "Cumulative AI prompt and completion tokens consumed",
    labelNames: ["feature", "provider", "type"],
    registers: [registry],
  });

  return {
    registry,
    httpRequestDurationSeconds,
    graphqlOperationsTotal,
    graphqlOperationDurationSeconds,
    socketioActiveConnections,
    socketioActiveRooms,
    emailOutboxPending,
    emailOutboxDeadLetter,
    jobExecutionsTotal,
    aiRequestsTotal,
    aiRequestDurationSeconds,
    aiTokensTotal,
  };
}
