import { Permission, uuidSchema } from "@bizpilot/shared";
import {
  dealDeleteSchema,
  dealIdSchema,
  moveDealStageSchema,
  pipelineBoardFiltersSchema,
} from "../../modules/deals/deal.schema.js";
import { requireGqlAuth, requireGqlPermission } from "../auth-guards.js";
import type { GraphQLContext } from "../context.js";

function toCursorPageInfo(page: { hasNextPage: boolean; endCursor: string | null }) {
  return {
    hasNextPage: page.hasNextPage,
    endCursor: page.endCursor,
  };
}

export const phase4Resolvers = {
  Query: {
    pipelineBoard: async (_parent: unknown, args: { filters?: unknown }, ctx: GraphQLContext) => {
      const auth = await requireGqlPermission(ctx, Permission.DEALS_READ);
      const filters = args.filters ? pipelineBoardFiltersSchema.parse(args.filters) : {};
      const board = await ctx.services.dealService.pipelineBoard(auth, filters);
      return {
        defaultCurrency: board.defaultCurrency,
        stages: board.stages.map((col) => ({
          ...col,
          deals: {
            items: col.deals.items,
            totalCount: col.deals.totalCount,
            pageInfo: toCursorPageInfo(col.deals),
          },
        })),
      };
    },
    stageDeals: async (
      _parent: unknown,
      args: { stageId: string; filters?: unknown; cursor?: string | null; limit?: number | null },
      ctx: GraphQLContext,
    ) => {
      const auth = await requireGqlPermission(ctx, Permission.DEALS_READ);
      const stageId = uuidSchema.parse(args.stageId);
      const filters = args.filters ? pipelineBoardFiltersSchema.parse(args.filters) : {};
      const page = await ctx.services.dealService.stageDeals(
        auth,
        stageId,
        filters,
        args.cursor ?? null,
        args.limit ?? 25,
      );
      return {
        items: page.items,
        totalCount: page.totalCount,
        pageInfo: toCursorPageInfo(page),
      };
    },
    notifications: async (
      _parent: unknown,
      args: { unreadOnly?: boolean | null; cursor?: string | null; limit?: number | null },
      ctx: GraphQLContext,
    ) => {
      const auth = await requireGqlAuth(ctx);
      const page = await ctx.services.notificationService.list(auth, {
        unreadOnly: args.unreadOnly ?? false,
        cursor: args.cursor ?? null,
        limit: args.limit ?? 20,
      });
      return {
        items: page.items,
        totalCount: page.totalCount,
        pageInfo: toCursorPageInfo(page),
      };
    },
    unreadNotificationCount: async (_parent: unknown, _args: unknown, ctx: GraphQLContext) => {
      const auth = await requireGqlAuth(ctx);
      return ctx.services.notificationService.unreadCount(auth);
    },
  },

  Mutation: {
    moveDealStage: async (_parent: unknown, args: { input: unknown }, ctx: GraphQLContext) => {
      const auth = await requireGqlPermission(ctx, Permission.DEALS_MOVE);
      const input = moveDealStageSchema.parse(args.input);
      return ctx.services.dealService.moveDealStage(auth, input, ctx.requestMeta);
    },
    softDeleteDeal: async (
      _parent: unknown,
      args: { id: string; version: number },
      ctx: GraphQLContext,
    ) => {
      const auth = await requireGqlPermission(ctx, Permission.DEALS_DELETE);
      const { id } = dealIdSchema.parse({ id: args.id });
      const { version } = dealDeleteSchema.parse({ version: args.version });
      return ctx.services.dealService.softDelete(auth, id, version, ctx.requestMeta);
    },
    markNotificationRead: async (_parent: unknown, args: { id: string }, ctx: GraphQLContext) => {
      const auth = await requireGqlAuth(ctx);
      const id = uuidSchema.parse(args.id);
      return ctx.services.notificationService.markRead(auth, id);
    },
    markAllNotificationsRead: async (_parent: unknown, _args: unknown, ctx: GraphQLContext) => {
      const auth = await requireGqlAuth(ctx);
      return ctx.services.notificationService.markAllRead(auth);
    },
  },

  Deal: {
    stageHistory: async (
      parent: { id: string; organizationId: string },
      _args: unknown,
      ctx: GraphQLContext,
    ) => {
      await requireGqlPermission(ctx, Permission.DEALS_READ);
      return ctx.loaders.dealStageHistoryByDealLoader.load({
        orgId: parent.organizationId,
        id: parent.id,
      });
    },
    attachments: async (
      parent: { id: string; organizationId: string },
      _args: unknown,
      ctx: GraphQLContext,
    ) => {
      await requireGqlPermission(ctx, Permission.DEALS_READ);
      return ctx.loaders.attachmentsByEntityLoader.load({
        orgId: parent.organizationId,
        id: parent.id,
      });
    },
    timeline: async (
      parent: { id: string; organizationId: string },
      _args: unknown,
      ctx: GraphQLContext,
    ) => {
      await requireGqlPermission(ctx, Permission.DEALS_READ);
      await requireGqlPermission(ctx, Permission.ACTIVITIES_READ);
      const page = await ctx.loaders.firstTimelinePageByEntityLoader.load({
        orgId: parent.organizationId,
        id: parent.id,
      });
      return {
        items: page.items,
        totalCount: page.totalCount,
        pageInfo: toCursorPageInfo(page),
      };
    },
  },

  DealStageHistory: {
    fromStage: async (
      parent: { organizationId: string; fromStageId: string | null },
      _args: unknown,
      ctx: GraphQLContext,
    ) => {
      if (!parent.fromStageId) return null;
      await requireGqlPermission(ctx, Permission.DEALS_READ);
      return ctx.loaders.stageLoader.load({
        orgId: parent.organizationId,
        id: parent.fromStageId,
      });
    },
    toStage: async (
      parent: { organizationId: string; toStageId: string },
      _args: unknown,
      ctx: GraphQLContext,
    ) => {
      await requireGqlPermission(ctx, Permission.DEALS_READ);
      return ctx.loaders.stageLoader.load({
        orgId: parent.organizationId,
        id: parent.toStageId,
      });
    },
    movedBy: async (
      parent: { organizationId: string; movedById: string | null },
      _args: unknown,
      ctx: GraphQLContext,
    ) => {
      if (!parent.movedById) return null;
      await requireGqlPermission(ctx, Permission.USERS_READ);
      return ctx.loaders.userLoader.load({
        orgId: parent.organizationId,
        id: parent.movedById,
      });
    },
  },

  Notification: {
    actor: async (
      parent: { organizationId: string; actorId: string | null },
      _args: unknown,
      ctx: GraphQLContext,
    ) => {
      if (!parent.actorId) return null;
      await requireGqlAuth(ctx);
      return ctx.loaders.userLoader.load({
        orgId: parent.organizationId,
        id: parent.actorId,
      });
    },
  },
};
