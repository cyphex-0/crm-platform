import { Permission, uuidSchema } from "@bizpilot/shared";
import type { QuotaPeriodType } from "@bizpilot/database";
import {
  deleteQuotaSchema,
  listQuotasFilterSchema,
  quotaPeriodTypeSchema,
  upsertSalesQuotaSchema,
} from "../../modules/quotas/quota.schema.js";
import {
  reassignLeadOwnerSchema,
  toggleRoutingAvailabilitySchema,
  upsertRoutingRuleSchema,
} from "../../modules/routing/routing.schema.js";
import {
  completeTaskSchema,
  createTaskSchema,
  deleteTaskSchema,
  listTasksSchema,
  taskIdSchema,
  updateTaskSchema,
} from "../../modules/tasks/task.schema.js";
import { requireGqlAuth, requireGqlPermission } from "../auth-guards.js";
import type { GraphQLContext } from "../context.js";

export const phase5Resolvers = {
  Query: {
    routingRules: async (_parent: unknown, _args: unknown, ctx: GraphQLContext) => {
      const auth = await requireGqlPermission(ctx, Permission.ROUTING_READ);
      return ctx.services.routingService.listRules(auth);
    },
    task: async (_parent: unknown, args: { id: string }, ctx: GraphQLContext) => {
      const auth = await requireGqlPermission(ctx, Permission.TASKS_READ);
      const { id } = taskIdSchema.parse(args);
      return ctx.services.taskService.getById(auth, id);
    },
    tasks: async (
      _parent: unknown,
      args: {
        filter?: Record<string, unknown> | null;
        pagination?: { page?: number; pageSize?: number } | null;
      },
      ctx: GraphQLContext,
    ) => {
      const auth = await requireGqlPermission(ctx, Permission.TASKS_READ);
      const parsed = listTasksSchema.parse({
        ...(args.filter ?? {}),
        ...(args.pagination ?? {}),
      });
      const { page, pageSize, ...filter } = parsed;
      return ctx.services.taskService.list(auth, filter, { page, pageSize });
    },
    salesQuotas: async (_parent: unknown, args: { filter?: unknown }, ctx: GraphQLContext) => {
      const auth = await requireGqlPermission(ctx, Permission.QUOTAS_READ);
      const filter = args.filter ? listQuotasFilterSchema.parse(args.filter) : {};
      return ctx.services.quotaService.listQuotas(auth, filter);
    },
    myQuotaProgress: async (
      _parent: unknown,
      args: { periodType?: string | null },
      ctx: GraphQLContext,
    ) => {
      const auth = await requireGqlPermission(ctx, Permission.QUOTAS_READ);
      const periodType = args.periodType
        ? (quotaPeriodTypeSchema.parse(args.periodType) as QuotaPeriodType)
        : undefined;
      return ctx.services.quotaService.myQuotaProgress(auth, periodType);
    },
    quotaLeaderboard: async (
      _parent: unknown,
      args: { periodType?: string | null; periodStart?: string | null },
      ctx: GraphQLContext,
    ) => {
      const auth = await requireGqlPermission(ctx, Permission.QUOTAS_READ);
      const periodType = args.periodType
        ? (quotaPeriodTypeSchema.parse(args.periodType) as QuotaPeriodType)
        : undefined;
      const periodStart = args.periodStart ? new Date(args.periodStart) : undefined;
      return ctx.services.quotaService.quotaLeaderboard(auth, periodType, periodStart);
    },
  },

  Mutation: {
    upsertRoutingRule: async (_parent: unknown, args: { input: unknown }, ctx: GraphQLContext) => {
      const auth = await requireGqlPermission(ctx, Permission.ROUTING_MANAGE);
      const input = upsertRoutingRuleSchema.parse(args.input);
      return ctx.services.routingService.upsertRule(auth, input, ctx.requestMeta);
    },
    toggleMyRoutingAvailability: async (
      _parent: unknown,
      args: { isAvailable: boolean },
      ctx: GraphQLContext,
    ) => {
      const auth = await requireGqlAuth(ctx);
      const { isAvailable } = toggleRoutingAvailabilitySchema.parse(args);
      return ctx.services.routingService.toggleMyAvailability(auth, isAvailable, ctx.requestMeta);
    },
    reassignLeadOwner: async (
      _parent: unknown,
      args: { leadId: string; newOwnerId: string; reason?: string | null },
      ctx: GraphQLContext,
    ) => {
      const auth = await requireGqlPermission(ctx, Permission.LEADS_REASSIGN);
      const parsed = reassignLeadOwnerSchema.parse(args);
      return ctx.services.routingService.reassignLeadOwner(
        auth,
        parsed.leadId,
        parsed.newOwnerId,
        parsed.reason,
        ctx.requestMeta,
      );
    },
    createTask: async (_parent: unknown, args: { input: unknown }, ctx: GraphQLContext) => {
      const auth = await requireGqlPermission(ctx, Permission.TASKS_WRITE);
      const input = createTaskSchema.parse(args.input);
      return ctx.services.taskService.create(auth, input, ctx.requestMeta);
    },
    updateTask: async (
      _parent: unknown,
      args: { id: string; input: unknown },
      ctx: GraphQLContext,
    ) => {
      const auth = await requireGqlPermission(ctx, Permission.TASKS_WRITE);
      const { id } = taskIdSchema.parse({ id: args.id });
      const input = updateTaskSchema.parse(args.input);
      return ctx.services.taskService.update(auth, id, input, ctx.requestMeta);
    },
    completeTask: async (
      _parent: unknown,
      args: { id: string; completionNote?: string | null },
      ctx: GraphQLContext,
    ) => {
      const auth = await requireGqlPermission(ctx, Permission.TASKS_WRITE);
      const parsed = completeTaskSchema.parse(args);
      return ctx.services.taskService.complete(
        auth,
        parsed.id,
        parsed.completionNote,
        ctx.requestMeta,
      );
    },
    softDeleteTask: async (
      _parent: unknown,
      args: { id: string; version: number },
      ctx: GraphQLContext,
    ) => {
      const auth = await requireGqlPermission(ctx, Permission.TASKS_DELETE);
      const parsed = deleteTaskSchema.parse(args);
      return ctx.services.taskService.softDelete(auth, parsed.id, parsed.version, ctx.requestMeta);
    },
    upsertSalesQuota: async (_parent: unknown, args: { input: unknown }, ctx: GraphQLContext) => {
      const auth = await requireGqlPermission(ctx, Permission.QUOTAS_MANAGE);
      const input = upsertSalesQuotaSchema.parse(args.input);
      return ctx.services.quotaService.upsertQuota(auth, input, ctx.requestMeta);
    },
    deleteSalesQuota: async (_parent: unknown, args: { id: string }, ctx: GraphQLContext) => {
      const auth = await requireGqlPermission(ctx, Permission.QUOTAS_MANAGE);
      const { id } = deleteQuotaSchema.parse(args);
      return ctx.services.quotaService.deleteQuota(auth, id, ctx.requestMeta);
    },
  },

  RoutingRule: {
    lastAssignedUser: async (
      parent: { organizationId: string; lastAssignedUserId: string | null },
      _args: unknown,
      ctx: GraphQLContext,
    ) => {
      if (!parent.lastAssignedUserId) return null;
      await requireGqlPermission(ctx, Permission.USERS_READ);
      return ctx.loaders.userLoader.load({
        orgId: parent.organizationId,
        id: parent.lastAssignedUserId,
      });
    },
    fallbackManager: async (
      parent: { organizationId: string; fallbackManagerId: string | null },
      _args: unknown,
      ctx: GraphQLContext,
    ) => {
      if (!parent.fallbackManagerId) return null;
      await requireGqlPermission(ctx, Permission.USERS_READ);
      return ctx.loaders.userLoader.load({
        orgId: parent.organizationId,
        id: parent.fallbackManagerId,
      });
    },
  },

  Task: {
    assignee: async (
      parent: { organizationId: string; assigneeId: string },
      _args: unknown,
      ctx: GraphQLContext,
    ) => {
      await requireGqlPermission(ctx, Permission.USERS_READ);
      return ctx.loaders.userLoader.load({
        orgId: parent.organizationId,
        id: parent.assigneeId,
      });
    },
    createdBy: async (
      parent: { organizationId: string; createdById: string },
      _args: unknown,
      ctx: GraphQLContext,
    ) => {
      await requireGqlPermission(ctx, Permission.USERS_READ);
      return ctx.loaders.userLoader.load({
        orgId: parent.organizationId,
        id: parent.createdById,
      });
    },
    lead: async (
      parent: { organizationId: string; leadId: string | null },
      _args: unknown,
      ctx: GraphQLContext,
    ) => {
      if (!parent.leadId) return null;
      await requireGqlPermission(ctx, Permission.LEADS_READ);
      return ctx.loaders.leadLoader.load({ orgId: parent.organizationId, id: parent.leadId });
    },
    contact: async (
      parent: { organizationId: string; contactId: string | null },
      _args: unknown,
      ctx: GraphQLContext,
    ) => {
      if (!parent.contactId) return null;
      await requireGqlPermission(ctx, Permission.CONTACTS_READ);
      return ctx.loaders.contactLoader.load({
        orgId: parent.organizationId,
        id: parent.contactId,
      });
    },
    company: async (
      parent: { organizationId: string; companyId: string | null },
      _args: unknown,
      ctx: GraphQLContext,
    ) => {
      if (!parent.companyId) return null;
      await requireGqlPermission(ctx, Permission.COMPANIES_READ);
      return ctx.loaders.companyLoader.load({
        orgId: parent.organizationId,
        id: parent.companyId,
      });
    },
    deal: async (
      parent: { organizationId: string; dealId: string | null },
      _args: unknown,
      ctx: GraphQLContext,
    ) => {
      if (!parent.dealId) return null;
      await requireGqlPermission(ctx, Permission.DEALS_READ);
      return ctx.loaders.dealLoader.load({ orgId: parent.organizationId, id: parent.dealId });
    },
  },

  SalesQuota: {
    user: async (
      parent: { organizationId: string; userId: string | null },
      _args: unknown,
      ctx: GraphQLContext,
    ) => {
      if (!parent.userId) return null;
      await requireGqlPermission(ctx, Permission.USERS_READ);
      return ctx.loaders.userLoader.load({
        orgId: parent.organizationId,
        id: uuidSchema.parse(parent.userId),
      });
    },
  },
};
