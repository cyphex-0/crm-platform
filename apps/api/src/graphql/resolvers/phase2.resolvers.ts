import { Permission } from "@bizpilot/shared";
import type {
  ActivityDto,
  ActivityListFilters,
} from "../../modules/activities/activity.interface.js";
import type { CompanyDto, CompanyListFilters } from "../../modules/companies/company.interface.js";
import type { ContactDto, ContactListFilters } from "../../modules/contacts/contact.interface.js";
import type { DealDto, DealListFilters } from "../../modules/deals/deal.interface.js";
import type { LeadDto, LeadListFilters } from "../../modules/leads/lead.interface.js";
import {
  activityIdSchema,
  createActivitySchema,
  listActivitiesSchema,
  listActivityTimelineSchema,
  updateActivitySchema,
} from "../../modules/activities/activity.schema.js";
import {
  companyContactIdSchema,
  companyDealIdSchema,
  companyIdSchema,
  companyLinkSchema,
  createCompanySchema,
  listCompaniesSchema,
  updateCompanySchema,
} from "../../modules/companies/company.schema.js";
import {
  contactCompanyLinkSchema,
  contactIdSchema,
  contactDeleteSchema,
  createContactSchema,
  listContactsSchema,
  updateContactSchema,
} from "../../modules/contacts/contact.schema.js";
import {
  createDealSchema,
  dealDeleteSchema,
  dealIdSchema,
  listDealsSchema,
  updateDealSchema,
} from "../../modules/deals/deal.schema.js";
import {
  convertLeadSchema,
  createLeadSchema,
  bulkAssignLeadsSchema,
  bulkSoftDeleteLeadsSchema,
  bulkTagLeadsSchema,
  csvImportJobQuerySchema,
  deleteLeadSchema,
  getLeadByIdSchema,
  listLeadsSchema,
  updateLeadSchema,
} from "../../modules/leads/lead.schema.js";
import { getRepVisibilityWhere } from "../../modules/common/rep-visibility.js";
import { requireGqlPermission } from "../auth-guards.js";
import type { GraphQLContext } from "../context.js";

type PaginationArgs = {
  page?: number | null;
  pageSize?: number | null;
};

type CompanyParent = CompanyDto;
type ContactParent = ContactDto;
type DealParent = DealDto;
type LeadParent = LeadDto;
type ActivityParent = ActivityDto;

function companyKey(parent: { organizationId: string; id: string }) {
  return { orgId: parent.organizationId, id: parent.id };
}

function linkedEntityKey(parent: { organizationId: string }, id: string | null) {
  return id ? { orgId: parent.organizationId, id } : null;
}

export const phase2Resolvers = {
  Query: {
    lead: async (_parent: unknown, args: { id: string }, ctx: GraphQLContext) => {
      const auth = await requireGqlPermission(ctx, Permission.LEADS_READ);
      const { id } = getLeadByIdSchema.parse(args);
      return ctx.services.leadService.getLeadById(auth, id);
    },
    leads: async (
      _parent: unknown,
      args: { filter?: LeadListFilters | null; pagination?: PaginationArgs | null },
      ctx: GraphQLContext,
    ) => {
      const auth = await requireGqlPermission(ctx, Permission.LEADS_READ);
      const query = listLeadsSchema.parse({ ...(args.filter ?? {}), ...(args.pagination ?? {}) });
      const { page, pageSize, sortBy, sortDirection, ...filters } = query;
      return ctx.services.leadService.listLeads(
        auth,
        { ...filters, sortBy, sortDirection },
        { page: page ?? 1, pageSize: pageSize ?? 25 },
      );
    },
    findLeadDuplicates: async (
      _parent: unknown,
      args: { email?: string | null; phone?: string | null },
      ctx: GraphQLContext,
    ) => {
      const auth = await requireGqlPermission(ctx, Permission.LEADS_READ);
      await requireGqlPermission(ctx, Permission.CONTACTS_READ);
      return ctx.services.leadService.findLeadDuplicates(auth, args);
    },
    csvImportJob: async (
      _parent: unknown,
      args: {
        jobId: string;
        statusFilter?:
          "PENDING" | "READY" | "INVALID" | "INSERTED" | "SKIPPED" | "MERGED" | "FAILED";
        page?: number;
        pageSize?: number;
      },
      ctx: GraphQLContext,
    ) => {
      const auth = await requireGqlPermission(ctx, Permission.LEADS_READ);
      return ctx.services.leadService.getCsvImportJob(auth, csvImportJobQuerySchema.parse(args));
    },
    company: async (_parent: unknown, args: { id: string }, ctx: GraphQLContext) => {
      const auth = await requireGqlPermission(ctx, Permission.COMPANIES_READ);
      const { id } = companyIdSchema.parse(args);
      return ctx.services.companyService.getById(auth, id);
    },
    companies: async (
      _parent: unknown,
      args: { filter?: CompanyListFilters | null; pagination?: PaginationArgs | null },
      ctx: GraphQLContext,
    ) => {
      const auth = await requireGqlPermission(ctx, Permission.COMPANIES_READ);
      const query = listCompaniesSchema.parse({
        ...(args.filter ?? {}),
        ...(args.pagination ?? {}),
      });
      const { page, pageSize, ...filters } = query;
      return ctx.services.companyService.list(auth, filters, {
        page: page ?? 1,
        pageSize: pageSize ?? 25,
      });
    },
    contact: async (_parent: unknown, args: { id: string }, ctx: GraphQLContext) => {
      const auth = await requireGqlPermission(ctx, Permission.CONTACTS_READ);
      const { id } = contactIdSchema.parse(args);
      return ctx.services.contactService.getById(auth, id);
    },
    contacts: async (
      _parent: unknown,
      args: { filter?: ContactListFilters | null; pagination?: PaginationArgs | null },
      ctx: GraphQLContext,
    ) => {
      const auth = await requireGqlPermission(ctx, Permission.CONTACTS_READ);
      const query = listContactsSchema.parse({
        ...(args.filter ?? {}),
        ...(args.pagination ?? {}),
      });
      const { page, pageSize, ...filters } = query;
      return ctx.services.contactService.list(auth, filters, {
        page: page ?? 1,
        pageSize: pageSize ?? 25,
      });
    },
    deal: async (_parent: unknown, args: { id: string }, ctx: GraphQLContext) => {
      const auth = await requireGqlPermission(ctx, Permission.DEALS_READ);
      const { id } = dealIdSchema.parse(args);
      return ctx.services.dealService.getById(auth, id);
    },
    deals: async (
      _parent: unknown,
      args: { filter?: DealListFilters | null; pagination?: PaginationArgs | null },
      ctx: GraphQLContext,
    ) => {
      const auth = await requireGqlPermission(ctx, Permission.DEALS_READ);
      const query = listDealsSchema.parse({ ...(args.filter ?? {}), ...(args.pagination ?? {}) });
      const { page, pageSize, ...filters } = query;
      return ctx.services.dealService.list(auth, filters, {
        page: page ?? 1,
        pageSize: pageSize ?? 25,
      });
    },
    activity: async (_parent: unknown, args: { id: string }, ctx: GraphQLContext) => {
      const auth = await requireGqlPermission(ctx, Permission.ACTIVITIES_READ);
      const { id } = activityIdSchema.parse(args);
      return ctx.services.activityService.getById(auth, id);
    },
    activities: async (
      _parent: unknown,
      args: {
        filter?: ActivityListFilters | null;
        pagination?: PaginationArgs | null;
        entityType?: string | null;
        entityId?: string | null;
        types?: string[] | null;
        cursor?: string | null;
        limit?: number | null;
      },
      ctx: GraphQLContext,
    ) => {
      const auth = await requireGqlPermission(ctx, Permission.ACTIVITIES_READ);
      if (args.entityType && args.entityId) {
        const timelineQuery = listActivityTimelineSchema.parse({
          entityType: args.entityType,
          entityId: args.entityId,
          types: args.types ?? undefined,
          cursor: args.cursor,
          limit: args.limit,
        });
        return ctx.services.activityService.listTimelineCursor(auth, timelineQuery);
      }
      const query = listActivitiesSchema.parse({
        ...(args.filter ?? {}),
        ...(args.pagination ?? {}),
      });
      const { page, pageSize, ...filters } = query;
      const result = await ctx.services.activityService.list(auth, filters, {
        page: page ?? 1,
        pageSize: pageSize ?? 25,
      });
      return {
        ...result,
        pageInfo: {
          hasNextPage: result.page < result.totalPages,
          endCursor: null,
        },
      };
    },
  },

  Mutation: {
    createLead: async (_parent: unknown, args: { input: unknown }, ctx: GraphQLContext) => {
      const auth = await requireGqlPermission(ctx, Permission.LEADS_WRITE);
      return ctx.services.leadService.createLead(
        auth,
        createLeadSchema.parse(args.input),
        ctx.requestMeta,
      );
    },
    updateLead: async (
      _parent: unknown,
      args: { id: string; input: unknown },
      ctx: GraphQLContext,
    ) => {
      const auth = await requireGqlPermission(ctx, Permission.LEADS_WRITE);
      const { id } = getLeadByIdSchema.parse({ id: args.id });
      const result = await ctx.services.leadService.updateLead(
        auth,
        id,
        updateLeadSchema.parse(args.input),
        ctx.requestMeta,
      );
      return result.lead;
    },
    deleteLead: async (
      _parent: unknown,
      args: { id: string; version: number },
      ctx: GraphQLContext,
    ) => {
      const auth = await requireGqlPermission(ctx, Permission.LEADS_DELETE);
      const { id } = getLeadByIdSchema.parse({ id: args.id });
      return ctx.services.leadService.softDeleteLead(
        auth,
        id,
        deleteLeadSchema.parse({ version: args.version }).version,
        ctx.requestMeta,
      );
    },
    checkLeadDuplicate: async (
      _parent: unknown,
      args: { email?: string | null; phone?: string | null },
      ctx: GraphQLContext,
    ) => {
      const auth = await requireGqlPermission(ctx, Permission.LEADS_READ);
      return ctx.services.leadService.checkLeadDuplicate(auth, args);
    },
    convertLeadToDeal: async (
      _parent: unknown,
      args: { id: string; input: unknown },
      ctx: GraphQLContext,
    ) => {
      const auth = await requireGqlPermission(ctx, Permission.LEADS_CONVERT);
      await requireGqlPermission(ctx, Permission.DEALS_WRITE);
      const { id } = getLeadByIdSchema.parse({ id: args.id });
      return ctx.services.leadService.convertLeadToDeal(
        auth,
        id,
        convertLeadSchema.parse(args.input),
        ctx.requestMeta,
      );
    },
    bulkAssignLeads: async (_parent: unknown, args: { input: unknown }, ctx: GraphQLContext) => {
      const auth = await requireGqlPermission(ctx, Permission.LEADS_REASSIGN);
      const input = bulkAssignLeadsSchema.parse(args.input);
      return ctx.services.leadService.bulkAssignLeads(
        auth,
        input.leadIds,
        input.ownerId,
        ctx.requestMeta,
      );
    },
    bulkTagLeads: async (_parent: unknown, args: { input: unknown }, ctx: GraphQLContext) => {
      const auth = await requireGqlPermission(ctx, Permission.LEADS_WRITE);
      const input = bulkTagLeadsSchema.parse(args.input);
      return ctx.services.leadService.bulkTagLeads(
        auth,
        input.leadIds,
        input.tags,
        input.mode,
        ctx.requestMeta,
      );
    },
    bulkSoftDeleteLeads: async (
      _parent: unknown,
      args: { input: unknown },
      ctx: GraphQLContext,
    ) => {
      const auth = await requireGqlPermission(ctx, Permission.LEADS_DELETE);
      const input = bulkSoftDeleteLeadsSchema.parse(args.input);
      return ctx.services.leadService.bulkSoftDeleteLeads(auth, input.leadIds, ctx.requestMeta);
    },
    createCompany: async (_parent: unknown, args: { input: unknown }, ctx: GraphQLContext) => {
      const auth = await requireGqlPermission(ctx, Permission.COMPANIES_WRITE);
      return ctx.services.companyService.create(
        auth,
        createCompanySchema.parse(args.input),
        ctx.requestMeta,
      );
    },
    updateCompany: async (
      _parent: unknown,
      args: { id: string; input: unknown },
      ctx: GraphQLContext,
    ) => {
      const auth = await requireGqlPermission(ctx, Permission.COMPANIES_WRITE);
      const { id } = companyIdSchema.parse({ id: args.id });
      return ctx.services.companyService.update(
        auth,
        id,
        updateCompanySchema.parse(args.input),
        ctx.requestMeta,
      );
    },
    deleteCompany: async (
      _parent: unknown,
      args: { id: string; version: number },
      ctx: GraphQLContext,
    ) => {
      const auth = await requireGqlPermission(ctx, Permission.COMPANIES_DELETE);
      const { id } = companyIdSchema.parse({ id: args.id });
      const { version } = companyLinkSchema.parse({ version: args.version });
      return ctx.services.companyService.softDelete(auth, id, version, ctx.requestMeta);
    },
    linkContactToCompany: async (
      _parent: unknown,
      args: { companyId: string; contactId: string; version: number },
      ctx: GraphQLContext,
    ) => {
      const auth = await requireGqlPermission(ctx, Permission.COMPANIES_WRITE);
      await requireGqlPermission(ctx, Permission.CONTACTS_WRITE);
      const { id, contactId } = companyContactIdSchema.parse({
        id: args.companyId,
        contactId: args.contactId,
      });
      await ctx.services.companyService.linkContact(
        auth,
        id,
        contactId,
        companyLinkSchema.parse({ version: args.version }),
        ctx.requestMeta,
      );
      return true;
    },
    linkDealToCompany: async (
      _parent: unknown,
      args: { companyId: string; dealId: string; version: number },
      ctx: GraphQLContext,
    ) => {
      const auth = await requireGqlPermission(ctx, Permission.COMPANIES_WRITE);
      await requireGqlPermission(ctx, Permission.DEALS_WRITE);
      const { id, dealId } = companyDealIdSchema.parse({ id: args.companyId, dealId: args.dealId });
      await ctx.services.companyService.linkDeal(
        auth,
        id,
        dealId,
        companyLinkSchema.parse({ version: args.version }),
        ctx.requestMeta,
      );
      return true;
    },
    createContact: async (_parent: unknown, args: { input: unknown }, ctx: GraphQLContext) => {
      const auth = await requireGqlPermission(ctx, Permission.CONTACTS_WRITE);
      return ctx.services.contactService.create(
        auth,
        createContactSchema.parse(args.input),
        ctx.requestMeta,
      );
    },
    updateContact: async (
      _parent: unknown,
      args: { id: string; input: unknown },
      ctx: GraphQLContext,
    ) => {
      const auth = await requireGqlPermission(ctx, Permission.CONTACTS_WRITE);
      const { id } = contactIdSchema.parse({ id: args.id });
      return ctx.services.contactService.update(
        auth,
        id,
        updateContactSchema.parse(args.input),
        ctx.requestMeta,
      );
    },
    deleteContact: async (
      _parent: unknown,
      args: { id: string; version: number },
      ctx: GraphQLContext,
    ) => {
      const auth = await requireGqlPermission(ctx, Permission.CONTACTS_DELETE);
      const { id } = contactIdSchema.parse({ id: args.id });
      return ctx.services.contactService.softDelete(
        auth,
        id,
        contactDeleteSchema.parse({ version: args.version }).version,
        ctx.requestMeta,
      );
    },
    linkContactCompany: async (
      _parent: unknown,
      args: { id: string; input: unknown },
      ctx: GraphQLContext,
    ) => {
      const auth = await requireGqlPermission(ctx, Permission.CONTACTS_WRITE);
      const { id } = contactIdSchema.parse({ id: args.id });
      return ctx.services.contactService.linkToCompany(
        auth,
        id,
        contactCompanyLinkSchema.parse(args.input),
        ctx.requestMeta,
      );
    },
    createDeal: async (_parent: unknown, args: { input: unknown }, ctx: GraphQLContext) => {
      const auth = await requireGqlPermission(ctx, Permission.DEALS_WRITE);
      return ctx.services.dealService.create(
        auth,
        createDealSchema.parse(args.input),
        ctx.requestMeta,
      );
    },
    updateDeal: async (
      _parent: unknown,
      args: { id: string; input: unknown },
      ctx: GraphQLContext,
    ) => {
      const auth = await requireGqlPermission(ctx, Permission.DEALS_WRITE);
      const { id } = dealIdSchema.parse({ id: args.id });
      const input = updateDealSchema.parse(args.input);
      if (input.stageId !== undefined) await requireGqlPermission(ctx, Permission.DEALS_MOVE);
      return ctx.services.dealService.update(auth, id, input, ctx.requestMeta);
    },
    deleteDeal: async (
      _parent: unknown,
      args: { id: string; version: number },
      ctx: GraphQLContext,
    ) => {
      const auth = await requireGqlPermission(ctx, Permission.DEALS_DELETE);
      const { id } = dealIdSchema.parse({ id: args.id });
      return ctx.services.dealService.softDelete(
        auth,
        id,
        dealDeleteSchema.parse({ version: args.version }).version,
        ctx.requestMeta,
      );
    },
    createActivity: async (_parent: unknown, args: { input: unknown }, ctx: GraphQLContext) => {
      const auth = await requireGqlPermission(ctx, Permission.ACTIVITIES_WRITE);
      return ctx.services.activityService.create(
        auth,
        createActivitySchema.parse(args.input),
        ctx.requestMeta,
      );
    },
    updateActivity: async (
      _parent: unknown,
      args: { id: string; input: unknown },
      ctx: GraphQLContext,
    ) => {
      const auth = await requireGqlPermission(ctx, Permission.ACTIVITIES_WRITE);
      const { id } = activityIdSchema.parse({ id: args.id });
      return ctx.services.activityService.update(
        auth,
        id,
        updateActivitySchema.parse(args.input),
        ctx.requestMeta,
      );
    },
    markActivityComplete: async (_parent: unknown, args: { id: string }, ctx: GraphQLContext) => {
      const auth = await requireGqlPermission(ctx, Permission.ACTIVITIES_WRITE);
      const { id } = activityIdSchema.parse(args);
      return ctx.services.activityService.markComplete(auth, id, ctx.requestMeta);
    },
    deleteActivity: async (_parent: unknown, args: { id: string }, ctx: GraphQLContext) => {
      const auth = await requireGqlPermission(ctx, Permission.ACTIVITIES_DELETE);
      const { id } = activityIdSchema.parse(args);
      return ctx.services.activityService.softDelete(auth, id, ctx.requestMeta);
    },
  },

  Lead: {
    tags: (parent: LeadParent) => parent.tags,
    owner: async (parent: LeadParent, _args: unknown, ctx: GraphQLContext) => {
      await requireGqlPermission(ctx, Permission.LEADS_READ);
      const key = linkedEntityKey(parent, parent.ownerId);
      return key ? ctx.loaders.userLoader.load(key) : null;
    },
    ownershipHistory: async (parent: LeadParent, _args: unknown, ctx: GraphQLContext) => {
      await requireGqlPermission(ctx, Permission.LEADS_READ);
      const history = await ctx.loaders.leadOwnershipHistoryByLeadLoader.load({
        orgId: parent.organizationId,
        id: parent.id,
      });
      return history.map((item) => ({
        ...item,
        changedAt: item.createdAt,
      }));
    },
    convertedCompany: async (parent: LeadParent, _args: unknown, ctx: GraphQLContext) => {
      await requireGqlPermission(ctx, Permission.COMPANIES_READ);
      const key = linkedEntityKey(parent, parent.convertedCompanyId);
      return key ? ctx.loaders.companyLoader.load(key) : null;
    },
    convertedContact: async (parent: LeadParent, _args: unknown, ctx: GraphQLContext) => {
      await requireGqlPermission(ctx, Permission.CONTACTS_READ);
      const key = linkedEntityKey(parent, parent.convertedContactId);
      return key ? ctx.loaders.contactLoader.load(key) : null;
    },
    convertedDeal: async (parent: LeadParent, _args: unknown, ctx: GraphQLContext) => {
      await requireGqlPermission(ctx, Permission.DEALS_READ);
      const key = linkedEntityKey(parent, parent.convertedDealId);
      return key ? ctx.loaders.dealLoader.load(key) : null;
    },
  },

  LeadOwnershipHistory: {
    previousOwner: async (
      parent: { organizationId: string; previousOwnerId: string | null },
      _args: unknown,
      ctx: GraphQLContext,
    ) => {
      await requireGqlPermission(ctx, Permission.LEADS_READ);
      const key = linkedEntityKey(parent, parent.previousOwnerId);
      return key ? ctx.loaders.userLoader.load(key) : null;
    },
    newOwner: async (
      parent: { organizationId: string; newOwnerId: string | null },
      _args: unknown,
      ctx: GraphQLContext,
    ) => {
      await requireGqlPermission(ctx, Permission.LEADS_READ);
      const key = linkedEntityKey(parent, parent.newOwnerId);
      return key ? ctx.loaders.userLoader.load(key) : null;
    },
    changedBy: async (
      parent: { organizationId: string; changedById: string | null },
      _args: unknown,
      ctx: GraphQLContext,
    ) => {
      await requireGqlPermission(ctx, Permission.LEADS_READ);
      const key = linkedEntityKey(parent, parent.changedById);
      return key ? ctx.loaders.userLoader.load(key) : null;
    },
  },

  Company: {
    owner: async (parent: CompanyParent, _args: unknown, ctx: GraphQLContext) => {
      await requireGqlPermission(ctx, Permission.COMPANIES_READ);
      const key = linkedEntityKey(parent, parent.ownerId);
      return key ? ctx.loaders.userLoader.load(key) : null;
    },
    contacts: async (parent: CompanyParent, _args: unknown, ctx: GraphQLContext) => {
      const auth = await requireGqlPermission(ctx, Permission.COMPANIES_READ);
      await requireGqlPermission(ctx, Permission.CONTACTS_READ);
      const visibility = await getRepVisibilityWhere(ctx.prisma, auth);
      const contacts = await ctx.loaders.contactsByCompanyLoader.load(companyKey(parent));
      return visibility.ownerId
        ? contacts.filter((contact) => contact.ownerId === visibility.ownerId)
        : contacts;
    },
    deals: async (parent: CompanyParent, _args: unknown, ctx: GraphQLContext) => {
      const auth = await requireGqlPermission(ctx, Permission.COMPANIES_READ);
      await requireGqlPermission(ctx, Permission.DEALS_READ);
      const visibility = await getRepVisibilityWhere(ctx.prisma, auth);
      const deals = await ctx.loaders.dealsByCompanyLoader.load(companyKey(parent));
      return visibility.ownerId
        ? deals.filter((deal) => deal.ownerId === visibility.ownerId)
        : deals;
    },
  },

  Contact: {
    company: async (parent: ContactParent, _args: unknown, ctx: GraphQLContext) => {
      const auth = await requireGqlPermission(ctx, Permission.COMPANIES_READ);
      const key = linkedEntityKey(parent, parent.companyId);
      if (!key) return null;
      const visibility = await getRepVisibilityWhere(ctx.prisma, auth);
      const company = await ctx.loaders.companyLoader.load(key);
      if (!company) return null;
      return visibility.ownerId && company.ownerId !== visibility.ownerId ? null : company;
    },
    owner: async (parent: ContactParent, _args: unknown, ctx: GraphQLContext) => {
      await requireGqlPermission(ctx, Permission.CONTACTS_READ);
      const key = linkedEntityKey(parent, parent.ownerId);
      return key ? ctx.loaders.userLoader.load(key) : null;
    },
    deals: async (parent: ContactParent, _args: unknown, ctx: GraphQLContext) => {
      const auth = await requireGqlPermission(ctx, Permission.CONTACTS_READ);
      await requireGqlPermission(ctx, Permission.DEALS_READ);
      const visibility = await getRepVisibilityWhere(ctx.prisma, auth);
      const deals = await ctx.loaders.dealsByContactLoader.load({
        orgId: parent.organizationId,
        id: parent.id,
      });
      return visibility.ownerId
        ? deals.filter((deal) => deal.ownerId === visibility.ownerId)
        : deals;
    },
  },

  Deal: {
    stage: async (parent: DealParent, _args: unknown, ctx: GraphQLContext) => {
      await requireGqlPermission(ctx, Permission.DEALS_READ);
      return ctx.loaders.stageLoader.load({
        orgId: parent.organizationId,
        id: parent.stageId,
      });
    },
    winLossReason: async (
      parent: DealParent & { winLossReasonId?: string | null },
      _args: unknown,
      ctx: GraphQLContext,
    ) => {
      await requireGqlPermission(ctx, Permission.DEALS_READ);
      const key = linkedEntityKey(parent, parent.winLossReasonId ?? null);
      return key ? ctx.loaders.winLossReasonLoader.load(key) : null;
    },
    company: async (parent: DealParent, _args: unknown, ctx: GraphQLContext) => {
      await requireGqlPermission(ctx, Permission.COMPANIES_READ);
      const key = linkedEntityKey(parent, parent.companyId);
      return key ? ctx.loaders.companyLoader.load(key) : null;
    },
    contact: async (parent: DealParent, _args: unknown, ctx: GraphQLContext) => {
      await requireGqlPermission(ctx, Permission.CONTACTS_READ);
      const key = linkedEntityKey(parent, parent.contactId);
      return key ? ctx.loaders.contactLoader.load(key) : null;
    },
    owner: async (parent: DealParent, _args: unknown, ctx: GraphQLContext) => {
      await requireGqlPermission(ctx, Permission.DEALS_READ);
      const key = linkedEntityKey(parent, parent.ownerId);
      return key ? ctx.loaders.userLoader.load(key) : null;
    },
  },

  Activity: {
    actor: async (parent: ActivityParent, _args: unknown, ctx: GraphQLContext) => {
      await requireGqlPermission(ctx, Permission.ACTIVITIES_READ);
      return ctx.loaders.userLoader.load({ orgId: parent.organizationId, id: parent.actorId });
    },
    author: async (parent: ActivityParent, _args: unknown, ctx: GraphQLContext) => {
      await requireGqlPermission(ctx, Permission.ACTIVITIES_READ);
      const key = linkedEntityKey(parent, parent.authorId ?? null);
      return key ? ctx.loaders.userLoader.load(key) : null;
    },
    lead: async (parent: ActivityParent, _args: unknown, ctx: GraphQLContext) => {
      await requireGqlPermission(ctx, Permission.LEADS_READ);
      const key = linkedEntityKey(parent, parent.leadId);
      return key ? ctx.loaders.leadLoader.load(key) : null;
    },
    contact: async (parent: ActivityParent, _args: unknown, ctx: GraphQLContext) => {
      await requireGqlPermission(ctx, Permission.CONTACTS_READ);
      const key = linkedEntityKey(parent, parent.contactId);
      return key ? ctx.loaders.contactLoader.load(key) : null;
    },
    company: async (parent: ActivityParent, _args: unknown, ctx: GraphQLContext) => {
      await requireGqlPermission(ctx, Permission.COMPANIES_READ);
      const key = linkedEntityKey(parent, parent.companyId);
      return key ? ctx.loaders.companyLoader.load(key) : null;
    },
    deal: async (parent: ActivityParent, _args: unknown, ctx: GraphQLContext) => {
      await requireGqlPermission(ctx, Permission.DEALS_READ);
      const key = linkedEntityKey(parent, parent.dealId);
      return key ? ctx.loaders.dealLoader.load(key) : null;
    },
  },
};
