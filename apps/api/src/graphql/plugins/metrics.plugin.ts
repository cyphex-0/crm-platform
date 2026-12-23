import type { ApolloServerPlugin } from "@apollo/server";
import type { GraphQLContext } from "../context.js";
import type { AppMetrics } from "../../infrastructure/metrics.js";

function sanitizeOperationName(raw: string | null | undefined): string {
  if (!raw) {
    return "anonymous";
  }
  const cleaned = raw.trim().slice(0, 64);
  return /^[A-Za-z_][A-Za-z0-9_]*$/.test(cleaned) ? cleaned : "unknown";
}

/**
 * Apollo Server v4 plugin capturing operation throughput, error counts, and execution
 * duration histograms into Prometheus with bounded label cardinality.
 */
export function createGraphQLMetricsPlugin(
  metrics: AppMetrics,
): ApolloServerPlugin<GraphQLContext> {
  return {
    async requestDidStart() {
      const start = process.hrtime.bigint();
      let operationType: "query" | "mutation" | "subscription" | "unknown" = "unknown";
      let operationName = "anonymous";

      return {
        async didResolveOperation(ctx) {
          operationType = ctx.operation?.operation ?? "unknown";
          operationName = sanitizeOperationName(ctx.operationName ?? ctx.operation?.name?.value);
        },
        async willSendResponse(ctx) {
          const elapsedSeconds = Number(process.hrtime.bigint() - start) / 1e9;
          const hasErrors = Boolean(ctx.errors && ctx.errors.length > 0);
          const status = hasErrors ? "error" : "ok";

          metrics.graphqlOperationsTotal.labels(operationType, status).inc();
          metrics.graphqlOperationDurationSeconds
            .labels(operationType, operationName, status)
            .observe(elapsedSeconds);
        },
      };
    },
  };
}
