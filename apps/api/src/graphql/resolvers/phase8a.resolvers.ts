import { Permission, uuidSchema } from "@bizpilot/shared";
import {
  createEmailTemplateInputSchema,
  emailMessagesFilterSchema,
  previewRenderedTemplateInputSchema,
  updateEmailTemplateInputSchema,
} from "../../modules/email-engagement/email-engagement.schema.js";
import { requireGqlPermission } from "../auth-guards.js";
import type { GraphQLContext } from "../context.js";

export const phase8aResolvers = {
  Query: {
    emailTemplates: async (
      _parent: unknown,
      args: { category?: string | null },
      ctx: GraphQLContext,
    ) => {
      const auth = await requireGqlPermission(ctx, Permission.EMAIL_TEMPLATES_READ);
      return ctx.services.emailTemplateService.list(auth, args.category ?? undefined);
    },
    emailTemplate: async (_parent: unknown, args: { id: string }, ctx: GraphQLContext) => {
      const auth = await requireGqlPermission(ctx, Permission.EMAIL_TEMPLATES_READ);
      const id = uuidSchema.parse(args.id);
      return ctx.services.emailTemplateService.getById(auth, id);
    },
    previewRenderedTemplate: async (
      _parent: unknown,
      args: { input: Record<string, unknown> },
      ctx: GraphQLContext,
    ) => {
      const auth = await requireGqlPermission(ctx, Permission.EMAIL_TEMPLATES_READ);
      const input = previewRenderedTemplateInputSchema.parse(args.input);
      return ctx.services.emailTemplateService.previewRenderedTemplate(auth, input);
    },
    emailMessages: async (
      _parent: unknown,
      args: { entityType?: string | null; entityId?: string | null; limit?: number | null },
      ctx: GraphQLContext,
    ) => {
      const auth = await requireGqlPermission(ctx, Permission.ACTIVITIES_READ);
      const filter = emailMessagesFilterSchema.parse({
        entityType: args.entityType ?? undefined,
        entityId: args.entityId ?? undefined,
        limit: args.limit ?? undefined,
      });
      return ctx.services.emailTrackingService.listMessages(
        auth,
        filter.entityType,
        filter.entityId,
        filter.limit,
      );
    },
  },
  Mutation: {
    createEmailTemplate: async (
      _parent: unknown,
      args: { input: Record<string, unknown> },
      ctx: GraphQLContext,
    ) => {
      const auth = await requireGqlPermission(ctx, Permission.EMAIL_TEMPLATES_WRITE);
      const input = createEmailTemplateInputSchema.parse(args.input);
      return ctx.services.emailTemplateService.create(auth, input, ctx.requestMeta);
    },
    updateEmailTemplate: async (
      _parent: unknown,
      args: { id: string; input: Record<string, unknown> },
      ctx: GraphQLContext,
    ) => {
      const auth = await requireGqlPermission(ctx, Permission.EMAIL_TEMPLATES_WRITE);
      const id = uuidSchema.parse(args.id);
      const input = updateEmailTemplateInputSchema.parse(args.input);
      return ctx.services.emailTemplateService.update(auth, id, input, ctx.requestMeta);
    },
    softDeleteEmailTemplate: async (
      _parent: unknown,
      args: { id: string },
      ctx: GraphQLContext,
    ) => {
      const auth = await requireGqlPermission(ctx, Permission.EMAIL_TEMPLATES_DELETE);
      const id = uuidSchema.parse(args.id);
      const result = await ctx.services.emailTemplateService.softDelete(auth, id, ctx.requestMeta);
      return { id: result.id, deletedAt: result.deletedAt, version: 1 };
    },
  },
};
