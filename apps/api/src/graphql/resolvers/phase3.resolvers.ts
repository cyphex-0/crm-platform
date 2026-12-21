import { Permission } from "@bizpilot/shared";
import {
  activityIdSchema,
  createActivitySchema,
  updateActivityNoteSchema,
} from "../../modules/activities/activity.schema.js";
import { attachmentIdSchema } from "../../modules/attachments/attachment.schema.js";
import { getRepVisibilityWhere } from "../../modules/common/rep-visibility.js";
import { companyIdSchema, companyLinkSchema } from "../../modules/companies/company.schema.js";
import { contactDeleteSchema, contactIdSchema } from "../../modules/contacts/contact.schema.js";
import {
  createSavedViewSchema,
  savedViewEntityTypeSchema,
  savedViewIdSchema,
  updateSavedViewSchema,
} from "../../modules/saved-views/saved-view.schema.js";
import { globalSearchArgsSchema } from "../../modules/search/search.schema.js";
import { requireGqlAuth, requireGqlPermission } from "../auth-guards.js";
import type { GraphQLContext } from "../context.js";

export const phase3Resolvers = {
  Query: {
    company360: async (_parent: unknown, args: { id: string }, ctx: GraphQLContext) => {
      const auth = await requireGqlPermission(ctx, Permission.COMPANIES_READ);
      const { id } = companyIdSchema.parse(args);
      const visibilityWhere = await getRepVisibilityWhere(ctx.prisma, auth);
      const company = await ctx.loaders.companyLoader.load({
        orgId: auth.organizationId,
        id,
      });
      if (!company) return null;
      if (visibilityWhere.ownerId && company.ownerId !== visibilityWhere.ownerId) {
        return null;
      }
      return { company };
    },
    contact360: async (_parent: unknown, args: { id: string }, ctx: GraphQLContext) => {
      const auth = await requireGqlPermission(ctx, Permission.CONTACTS_READ);
      const { id } = contactIdSchema.parse(args);
      const visibilityWhere = await getRepVisibilityWhere(ctx.prisma, auth);
      const contact = await ctx.loaders.contactLoader.load({
        orgId: auth.organizationId,
        id,
      });
      if (!contact) return null;
      if (visibilityWhere.ownerId && contact.ownerId !== visibilityWhere.ownerId) {
        return null;
      }
      return { contact };
    },
    globalSearch: async (
      _parent: unknown,
      args: { query: string; limitPerType?: number | null },
      ctx: GraphQLContext,
    ) => {
      const auth = await requireGqlAuth(ctx);
      const parsed = globalSearchArgsSchema.parse({
        query: args.query,
        limitPerType: args.limitPerType ?? undefined,
      });
      return ctx.services.globalSearchService.search(auth, parsed.query, parsed.limitPerType);
    },
    savedViews: async (
      _parent: unknown,
      args: { entityType: string },
      ctx: GraphQLContext,
    ) => {
      const auth = await requireGqlAuth(ctx);
      const { entityType } = savedViewEntityTypeSchema.parse(args);
      return ctx.services.savedViewService.list(auth, entityType);
    },
  },

  Mutation: {
    softDeleteCompany: async (
      _parent: unknown,
      args: { id: string; version: number },
      ctx: GraphQLContext,
    ) => {
      const auth = await requireGqlPermission(ctx, Permission.COMPANIES_DELETE);
      const { id } = companyIdSchema.parse({ id: args.id });
      const { version } = companyLinkSchema.parse({ version: args.version });
      return ctx.services.companyService.softDelete(auth, id, version, ctx.requestMeta);
    },
    softDeleteContact: async (
      _parent: unknown,
      args: { id: string; version: number },
      ctx: GraphQLContext,
    ) => {
      const auth = await requireGqlPermission(ctx, Permission.CONTACTS_DELETE);
      const { id } = contactIdSchema.parse({ id: args.id });
      const { version } = contactDeleteSchema.parse({ version: args.version });
      return ctx.services.contactService.softDelete(auth, id, version, ctx.requestMeta);
    },
    logActivity: async (_parent: unknown, args: { input: unknown }, ctx: GraphQLContext) => {
      const auth = await requireGqlPermission(ctx, Permission.ACTIVITIES_WRITE);
      return ctx.services.activityService.create(
        auth,
        createActivitySchema.parse(args.input),
        ctx.requestMeta,
      );
    },
    updateActivityNote: async (
      _parent: unknown,
      args: { id: string; input: unknown },
      ctx: GraphQLContext,
    ) => {
      const auth = await requireGqlPermission(ctx, Permission.ACTIVITIES_WRITE);
      const { id } = activityIdSchema.parse({ id: args.id });
      return ctx.services.activityService.updateNote(
        auth,
        id,
        updateActivityNoteSchema.parse(args.input),
        ctx.requestMeta,
      );
    },
    softDeleteActivity: async (_parent: unknown, args: { id: string }, ctx: GraphQLContext) => {
      const auth = await requireGqlPermission(ctx, Permission.ACTIVITIES_DELETE);
      const { id } = activityIdSchema.parse(args);
      return ctx.services.activityService.softDelete(auth, id, ctx.requestMeta);
    },
    softDeleteAttachment: async (_parent: unknown, args: { id: string }, ctx: GraphQLContext) => {
      const auth = await requireGqlAuth(ctx);
      const { id } = attachmentIdSchema.parse(args);
      return ctx.services.attachmentService.softDelete(auth, id, ctx.requestMeta);
    },
    createSavedView: async (_parent: unknown, args: { input: unknown }, ctx: GraphQLContext) => {
      const auth = await requireGqlAuth(ctx);
      const input = createSavedViewSchema.parse(args.input);
      return ctx.services.savedViewService.create(auth, input, ctx.requestMeta);
    },
    updateSavedView: async (
      _parent: unknown,
      args: { id: string; input: unknown },
      ctx: GraphQLContext,
    ) => {
      const auth = await requireGqlAuth(ctx);
      const { id } = savedViewIdSchema.parse({ id: args.id });
      const input = updateSavedViewSchema.parse(args.input);
      return ctx.services.savedViewService.update(auth, id, input, ctx.requestMeta);
    },
    deleteSavedView: async (_parent: unknown, args: { id: string }, ctx: GraphQLContext) => {
      const auth = await requireGqlAuth(ctx);
      const { id } = savedViewIdSchema.parse(args);
      return ctx.services.savedViewService.delete(auth, id, ctx.requestMeta);
    },
  },

  Company360: {
    contacts: async (
      parent: { company: { organizationId: string; id: string } },
      _args: unknown,
      ctx: GraphQLContext,
    ) => {
      const auth = await requireGqlPermission(ctx, Permission.COMPANIES_READ);
      await requireGqlPermission(ctx, Permission.CONTACTS_READ);
      const visibility = await getRepVisibilityWhere(ctx.prisma, auth);
      const contacts = await ctx.loaders.contactsByCompanyLoader.load({
        orgId: parent.company.organizationId,
        id: parent.company.id,
      });
      return visibility.ownerId
        ? contacts.filter((contact) => contact.ownerId === visibility.ownerId)
        : contacts;
    },
    deals: async (
      parent: { company: { organizationId: string; id: string } },
      _args: unknown,
      ctx: GraphQLContext,
    ) => {
      const auth = await requireGqlPermission(ctx, Permission.COMPANIES_READ);
      await requireGqlPermission(ctx, Permission.DEALS_READ);
      const visibility = await getRepVisibilityWhere(ctx.prisma, auth);
      const deals = await ctx.loaders.dealsByCompanyLoader.load({
        orgId: parent.company.organizationId,
        id: parent.company.id,
      });
      return visibility.ownerId
        ? deals.filter((deal) => deal.ownerId === visibility.ownerId)
        : deals;
    },
    attachments: async (
      parent: { company: { organizationId: string; id: string } },
      _args: unknown,
      ctx: GraphQLContext,
    ) => {
      await requireGqlPermission(ctx, Permission.COMPANIES_READ);
      return ctx.loaders.attachmentsByEntityLoader.load({
        orgId: parent.company.organizationId,
        id: parent.company.id,
      });
    },
    openTasksCount: async (
      parent: { company: { organizationId: string; id: string } },
      _args: unknown,
      ctx: GraphQLContext,
    ) => {
      await requireGqlPermission(ctx, Permission.COMPANIES_READ);
      return ctx.loaders.openTasksCountLoader.load({
        orgId: parent.company.organizationId,
        id: parent.company.id,
      });
    },
    timeline: async (
      parent: { company: { organizationId: string; id: string } },
      _args: unknown,
      ctx: GraphQLContext,
    ) => {
      const auth = await requireGqlPermission(ctx, Permission.COMPANIES_READ);
      await requireGqlPermission(ctx, Permission.ACTIVITIES_READ);
      const visibility = await getRepVisibilityWhere(ctx.prisma, auth);
      const page = await ctx.loaders.firstTimelinePageByEntityLoader.load({
        orgId: parent.company.organizationId,
        id: parent.company.id,
      });
      if (!visibility.ownerId) {
        return {
          items: page.items,
          totalCount: page.totalCount,
          pageInfo: {
            hasNextPage: page.hasNextPage,
            endCursor: page.endCursor,
          },
        };
      }
      const [contacts, deals] = await Promise.all([
        ctx.loaders.contactsByCompanyLoader.load({
          orgId: parent.company.organizationId,
          id: parent.company.id,
        }),
        ctx.loaders.dealsByCompanyLoader.load({
          orgId: parent.company.organizationId,
          id: parent.company.id,
        }),
      ]);
      const visibleContactIds = new Set(
        contacts.filter((c) => c.ownerId === visibility.ownerId).map((c) => c.id),
      );
      const visibleDealIds = new Set(
        deals.filter((d) => d.ownerId === visibility.ownerId).map((d) => d.id),
      );
      const filteredItems = page.items.filter(
        (item) =>
          item.actorId === visibility.ownerId ||
          (item.dealId !== null && visibleDealIds.has(item.dealId)) ||
          (item.contactId !== null && visibleContactIds.has(item.contactId)) ||
          (item.dealId === null && item.contactId === null),
      );
      return {
        items: filteredItems,
        totalCount: filteredItems.length,
        pageInfo: {
          hasNextPage: page.hasNextPage,
          endCursor: page.endCursor,
        },
      };
    },
  },

  Contact360: {
    company: async (
      parent: { contact: { organizationId: string; companyId: string | null } },
      _args: unknown,
      ctx: GraphQLContext,
    ) => {
      const auth = await requireGqlPermission(ctx, Permission.COMPANIES_READ);
      if (!parent.contact.companyId) return null;
      const visibility = await getRepVisibilityWhere(ctx.prisma, auth);
      const company = await ctx.loaders.companyLoader.load({
        orgId: parent.contact.organizationId,
        id: parent.contact.companyId,
      });
      if (!company) return null;
      if (visibility.ownerId && company.ownerId !== visibility.ownerId) {
        return null;
      }
      return company;
    },
    deals: async (
      parent: { contact: { organizationId: string; id: string } },
      _args: unknown,
      ctx: GraphQLContext,
    ) => {
      const auth = await requireGqlPermission(ctx, Permission.CONTACTS_READ);
      await requireGqlPermission(ctx, Permission.DEALS_READ);
      const visibility = await getRepVisibilityWhere(ctx.prisma, auth);
      const deals = await ctx.loaders.dealsByContactLoader.load({
        orgId: parent.contact.organizationId,
        id: parent.contact.id,
      });
      return visibility.ownerId
        ? deals.filter((deal) => deal.ownerId === visibility.ownerId)
        : deals;
    },
    attachments: async (
      parent: { contact: { organizationId: string; id: string } },
      _args: unknown,
      ctx: GraphQLContext,
    ) => {
      await requireGqlPermission(ctx, Permission.CONTACTS_READ);
      return ctx.loaders.attachmentsByEntityLoader.load({
        orgId: parent.contact.organizationId,
        id: parent.contact.id,
      });
    },
    openTasksCount: async (
      parent: { contact: { organizationId: string; id: string } },
      _args: unknown,
      ctx: GraphQLContext,
    ) => {
      await requireGqlPermission(ctx, Permission.CONTACTS_READ);
      return ctx.loaders.openTasksCountLoader.load({
        orgId: parent.contact.organizationId,
        id: parent.contact.id,
      });
    },
    timeline: async (
      parent: { contact: { organizationId: string; id: string } },
      _args: unknown,
      ctx: GraphQLContext,
    ) => {
      await requireGqlPermission(ctx, Permission.CONTACTS_READ);
      await requireGqlPermission(ctx, Permission.ACTIVITIES_READ);
      const page = await ctx.loaders.firstTimelinePageByEntityLoader.load({
        orgId: parent.contact.organizationId,
        id: parent.contact.id,
      });
      return {
        items: page.items,
        totalCount: page.totalCount,
        pageInfo: {
          hasNextPage: page.hasNextPage,
          endCursor: page.endCursor,
        },
      };
    },
  },

  Attachment: {
    uploadedBy: async (
      parent: { organizationId: string; uploadedById: string },
      _args: unknown,
      ctx: GraphQLContext,
    ) => {
      return ctx.loaders.userLoader.load({
        orgId: parent.organizationId,
        id: parent.uploadedById,
      });
    },
  },
};
