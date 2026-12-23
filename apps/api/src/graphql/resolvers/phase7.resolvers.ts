import { Permission, uuidSchema } from "@bizpilot/shared";
import {
  createTaskFromAiActionInputSchema,
  draftSalesEmailInputSchema,
  sendSalesEmailInputSchema,
  summarizeInteractionsInputSchema,
} from "../../modules/ai-copilot/ai-copilot.schema.js";
import { upsertLeadScoringRuleSchema } from "../../modules/scoring-risk/scoring.schema.js";
import { requireGqlPermission } from "../auth-guards.js";
import type { GraphQLContext } from "../context.js";

export const phase7Resolvers = {
  Query: {
    leadScoringRules: async (_parent: unknown, _args: unknown, ctx: GraphQLContext) => {
      const auth = await requireGqlPermission(ctx, Permission.SCORING_READ);
      return ctx.services.leadScoringService.listRules(auth);
    },
  },
  Mutation: {
    upsertLeadScoringRule: async (
      _parent: unknown,
      args: { input: Record<string, unknown> },
      ctx: GraphQLContext,
    ) => {
      const auth = await requireGqlPermission(ctx, Permission.SCORING_MANAGE);
      const input = upsertLeadScoringRuleSchema.parse(args.input);
      return ctx.services.leadScoringService.upsertRule(auth, input, ctx.requestMeta);
    },
    deleteLeadScoringRule: async (_parent: unknown, args: { id: string }, ctx: GraphQLContext) => {
      const auth = await requireGqlPermission(ctx, Permission.SCORING_MANAGE);
      const id = uuidSchema.parse(args.id);
      return ctx.services.leadScoringService.deleteRule(auth, id, ctx.requestMeta);
    },
    recalculateOrganizationLeadScores: async (
      _parent: unknown,
      _args: unknown,
      ctx: GraphQLContext,
    ) => {
      const auth = await requireGqlPermission(ctx, Permission.SCORING_MANAGE);
      return ctx.services.leadScoringService.recalculateOrganizationLeadScores(
        auth,
        ctx.requestMeta,
      );
    },
    draftSalesEmail: async (
      _parent: unknown,
      args: { input: Record<string, unknown> },
      ctx: GraphQLContext,
    ) => {
      const auth = await requireGqlPermission(ctx, Permission.AI_USE);
      const input = draftSalesEmailInputSchema.parse(args.input);
      return ctx.services.aiCopilotService.draftSalesEmail(auth, input);
    },
    sendSalesEmail: async (
      _parent: unknown,
      args: { input: Record<string, unknown> },
      ctx: GraphQLContext,
    ) => {
      const auth = await requireGqlPermission(ctx, Permission.ACTIVITIES_WRITE);
      const input = sendSalesEmailInputSchema.parse(args.input);
      return ctx.services.aiCopilotService.sendSalesEmail(auth, input, ctx.requestMeta);
    },
    summarizeInteractions: async (
      _parent: unknown,
      args: { entityType: string; entityId: string; forceRefresh?: boolean | null },
      ctx: GraphQLContext,
    ) => {
      const auth = await requireGqlPermission(ctx, Permission.AI_USE);
      const input = summarizeInteractionsInputSchema.parse({
        entityType: args.entityType,
        entityId: args.entityId,
        forceRefresh: args.forceRefresh ?? false,
      });
      return ctx.services.aiCopilotService.summarizeInteractions(auth, input);
    },
    createTaskFromAiAction: async (
      _parent: unknown,
      args: { input: Record<string, unknown> },
      ctx: GraphQLContext,
    ) => {
      const auth = await requireGqlPermission(ctx, Permission.TASKS_WRITE);
      const input = createTaskFromAiActionInputSchema.parse(args.input);
      return ctx.services.aiCopilotService.createTaskFromAiAction(auth, input, ctx.requestMeta);
    },
  },
};
