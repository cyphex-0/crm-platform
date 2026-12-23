import { Permission } from "@bizpilot/shared";
import { salesAnalyticsFilterSchema } from "../../modules/analytics/analytics.schema.js";
import { requireGqlPermission } from "../auth-guards.js";
import type { GraphQLContext } from "../context.js";

export const phase8bResolvers = {
  Query: {
    salesAnalyticsDashboard: async (
      _parent: unknown,
      args: { filter?: unknown },
      ctx: GraphQLContext,
    ) => {
      const auth = await requireGqlPermission(ctx, Permission.ANALYTICS_READ);
      const filter = salesAnalyticsFilterSchema.parse(args.filter ?? {});
      return ctx.services.analyticsService.getDashboard(auth, filter);
    },
  },
};
