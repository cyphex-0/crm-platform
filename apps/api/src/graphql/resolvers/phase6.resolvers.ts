import { Permission, uuidSchema } from "@bizpilot/shared";
import type { QuotationStatus } from "@bizpilot/database";
import {
  createCatalogItemSchema,
  deleteCatalogItemSchema,
  listCatalogItemsSchema,
  updateCatalogItemSchema,
} from "../../modules/catalog-quotations/catalog.schema.js";
import {
  createQuotationSchema,
  quotationIdSchema,
  reviseQuotationSchema,
  updateQuotationStatusSchema,
} from "../../modules/catalog-quotations/quotation.schema.js";
import { toLineItemDto } from "../../modules/catalog-quotations/quotation.service.js";
import {
  createWebLeadFormSchema,
  updateWebLeadFormSchema,
  webLeadFormIdSchema,
} from "../../modules/web-to-lead/web-lead-form.schema.js";
import { requireGqlPermission } from "../auth-guards.js";
import type { GraphQLContext } from "../context.js";

export const phase6Resolvers = {
  Query: {
    catalogItems: async (
      _parent: unknown,
      args: {
        filter?: Record<string, unknown> | null;
        pagination?: { page?: number; pageSize?: number } | null;
      },
      ctx: GraphQLContext,
    ) => {
      const auth = await requireGqlPermission(ctx, Permission.CATALOG_READ);
      const parsed = listCatalogItemsSchema.parse({
        ...(args.filter ?? {}),
        ...(args.pagination ?? {}),
      });
      return ctx.services.catalogService.list(auth, parsed);
    },
    quotationsByDeal: async (_parent: unknown, args: { dealId: string }, ctx: GraphQLContext) => {
      const auth = await requireGqlPermission(ctx, Permission.QUOTATIONS_READ);
      const dealId = uuidSchema.parse(args.dealId);
      return ctx.services.quotationService.listByDeal(auth, dealId);
    },
    quotation: async (_parent: unknown, args: { id: string }, ctx: GraphQLContext) => {
      const auth = await requireGqlPermission(ctx, Permission.QUOTATIONS_READ);
      const { id } = quotationIdSchema.parse(args);
      return ctx.services.quotationService.getById(auth, id);
    },
    webLeadForms: async (_parent: unknown, _args: unknown, ctx: GraphQLContext) => {
      const auth = await requireGqlPermission(ctx, Permission.WEBFORMS_READ);
      return ctx.services.webLeadFormService.list(auth);
    },
    webLeadForm: async (_parent: unknown, args: { id: string }, ctx: GraphQLContext) => {
      const auth = await requireGqlPermission(ctx, Permission.WEBFORMS_READ);
      const { id } = webLeadFormIdSchema.parse(args);
      return ctx.services.webLeadFormService.getById(auth, id);
    },
  },
  Mutation: {
    createCatalogItem: async (_parent: unknown, args: { input: unknown }, ctx: GraphQLContext) => {
      const auth = await requireGqlPermission(ctx, Permission.CATALOG_MANAGE);
      const input = createCatalogItemSchema.parse(args.input);
      return ctx.services.catalogService.create(auth, input, ctx.requestMeta);
    },
    updateCatalogItem: async (
      _parent: unknown,
      args: { id: string; input: unknown },
      ctx: GraphQLContext,
    ) => {
      const auth = await requireGqlPermission(ctx, Permission.CATALOG_MANAGE);
      const id = uuidSchema.parse(args.id);
      const input = updateCatalogItemSchema.parse(args.input);
      return ctx.services.catalogService.update(auth, id, input, ctx.requestMeta);
    },
    softDeleteCatalogItem: async (
      _parent: unknown,
      args: { id: string; version: number },
      ctx: GraphQLContext,
    ) => {
      const auth = await requireGqlPermission(ctx, Permission.CATALOG_MANAGE);
      const { id, version } = deleteCatalogItemSchema.parse(args);
      return ctx.services.catalogService.softDelete(auth, id, version, ctx.requestMeta);
    },
    createQuotation: async (_parent: unknown, args: { input: unknown }, ctx: GraphQLContext) => {
      const auth = await requireGqlPermission(ctx, Permission.QUOTATIONS_WRITE);
      const input = createQuotationSchema.parse(args.input);
      return ctx.services.quotationService.create(auth, input, ctx.requestMeta);
    },
    reviseQuotation: async (_parent: unknown, args: { input: unknown }, ctx: GraphQLContext) => {
      const auth = await requireGqlPermission(ctx, Permission.QUOTATIONS_WRITE);
      const input = reviseQuotationSchema.parse(args.input);
      return ctx.services.quotationService.revise(auth, input, ctx.requestMeta);
    },
    updateQuotationStatus: async (
      _parent: unknown,
      args: { id: string; status: string },
      ctx: GraphQLContext,
    ) => {
      const auth = await requireGqlPermission(ctx, Permission.QUOTATIONS_WRITE);
      const { id, status } = updateQuotationStatusSchema.parse(args);
      return ctx.services.quotationService.updateStatus(
        auth,
        id,
        status as QuotationStatus,
        ctx.requestMeta,
      );
    },
    generateQuotationShareToken: async (
      _parent: unknown,
      args: { id: string },
      ctx: GraphQLContext,
    ) => {
      const auth = await requireGqlPermission(ctx, Permission.QUOTATIONS_WRITE);
      const { id } = quotationIdSchema.parse(args);
      return ctx.services.quotationService.generateShareToken(auth, id, ctx.requestMeta);
    },
    softDeleteQuotation: async (_parent: unknown, args: { id: string }, ctx: GraphQLContext) => {
      const auth = await requireGqlPermission(ctx, Permission.QUOTATIONS_DELETE);
      const { id } = quotationIdSchema.parse(args);
      return ctx.services.quotationService.softDelete(auth, id, ctx.requestMeta);
    },
    createWebLeadForm: async (_parent: unknown, args: { input: unknown }, ctx: GraphQLContext) => {
      const auth = await requireGqlPermission(ctx, Permission.WEBFORMS_MANAGE);
      const input = createWebLeadFormSchema.parse(args.input);
      return ctx.services.webLeadFormService.create(auth, input, ctx.requestMeta);
    },
    updateWebLeadForm: async (
      _parent: unknown,
      args: { id: string; input: unknown },
      ctx: GraphQLContext,
    ) => {
      const auth = await requireGqlPermission(ctx, Permission.WEBFORMS_MANAGE);
      const { id } = webLeadFormIdSchema.parse({ id: args.id });
      const input = updateWebLeadFormSchema.parse(args.input);
      return ctx.services.webLeadFormService.update(auth, id, input, ctx.requestMeta);
    },
    rotateWebLeadFormSecret: async (
      _parent: unknown,
      args: { id: string },
      ctx: GraphQLContext,
    ) => {
      const auth = await requireGqlPermission(ctx, Permission.WEBFORMS_MANAGE);
      const { id } = webLeadFormIdSchema.parse(args);
      return ctx.services.webLeadFormService.rotateSecret(auth, id, ctx.requestMeta);
    },
    deleteWebLeadForm: async (_parent: unknown, args: { id: string }, ctx: GraphQLContext) => {
      const auth = await requireGqlPermission(ctx, Permission.WEBFORMS_MANAGE);
      const { id } = webLeadFormIdSchema.parse(args);
      return ctx.services.webLeadFormService.delete(auth, id, ctx.requestMeta);
    },
  },
  Quotation: {
    lineItems: async (
      parent: { id: string; organizationId: string },
      _args: unknown,
      ctx: GraphQLContext,
    ) => {
      const rows = await ctx.loaders.quotationLineItemsByQuotationLoader.load({
        orgId: parent.organizationId,
        id: parent.id,
      });
      return rows.map(toLineItemDto);
    },
    deal: (
      parent: { dealId: string; organizationId: string },
      _args: unknown,
      ctx: GraphQLContext,
    ) => ctx.loaders.dealLoader.load({ orgId: parent.organizationId, id: parent.dealId }),
    company: (
      parent: { companyId: string | null; organizationId: string },
      _args: unknown,
      ctx: GraphQLContext,
    ) =>
      parent.companyId
        ? ctx.loaders.companyLoader.load({ orgId: parent.organizationId, id: parent.companyId })
        : null,
    contact: (
      parent: { contactId: string | null; organizationId: string },
      _args: unknown,
      ctx: GraphQLContext,
    ) =>
      parent.contactId
        ? ctx.loaders.contactLoader.load({ orgId: parent.organizationId, id: parent.contactId })
        : null,
    createdBy: (
      parent: { createdById: string; organizationId: string },
      _args: unknown,
      ctx: GraphQLContext,
    ) => ctx.loaders.userLoader.load({ orgId: parent.organizationId, id: parent.createdById }),
  },
};
