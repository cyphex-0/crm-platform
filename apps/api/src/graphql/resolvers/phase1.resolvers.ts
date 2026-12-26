import {
  Permission,
  type EntityType,
  type UserRole,
  type UserStatus,
  type WinLossType,
} from "@bizpilot/shared";
import type { AuditLog, Invitation, Organization, User } from "@bizpilot/database";
import { requireGqlAuth, requireGqlPermission } from "../auth-guards.js";
import type { GraphQLContext } from "../context.js";
import type { RecycleBinItemDto } from "../../modules/audit-recycle/recycle-bin.service.js";
import type { InvitationDispatchResult } from "../../modules/auth/auth.service.js";

type InvitationParent = Invitation &
  Partial<Pick<InvitationDispatchResult, "emailSent" | "emailError" | "inviteUrl">>;

export const phase1Resolvers = {
  Organization: {
    hasLogo: (parent: Organization): boolean => Boolean(parent.logoStorageKey),
  },

  Invitation: {
    invitedBy: (
      parent: InvitationParent,
      _args: unknown,
      ctx: GraphQLContext,
    ): Promise<User | null> =>
      ctx.loaders.userLoader.load({
        orgId: parent.organizationId,
        id: parent.invitedById,
      }),
    emailSent: (parent: InvitationParent): boolean | null => parent.emailSent ?? null,
    emailError: (parent: InvitationParent): string | null => parent.emailError ?? null,
    inviteUrl: (parent: InvitationParent): string | null => parent.inviteUrl ?? null,
  },

  AuditLog: {
    actor: (parent: AuditLog, _args: unknown, ctx: GraphQLContext): Promise<User | null> => {
      if (!parent.actorId) {
        return Promise.resolve(null);
      }
      return ctx.loaders.userLoader.load({
        orgId: parent.organizationId,
        id: parent.actorId,
      });
    },
    changedFieldsJson: (parent: AuditLog): string[] => {
      if (Array.isArray(parent.changedFieldsJson)) {
        return parent.changedFieldsJson.map((entry) => String(entry));
      }
      return [];
    },
  },

  RecycleBinItem: {
    deletedBy: (
      parent: RecycleBinItemDto,
      _args: unknown,
      ctx: GraphQLContext,
    ): Promise<User | null> => {
      if (!parent.deletedById || !ctx.auth) {
        return Promise.resolve(null);
      }
      return ctx.loaders.userLoader.load({
        orgId: ctx.auth.organizationId,
        id: parent.deletedById,
      });
    },
  },

  Query: {
    me: async (_parent: unknown, _args: unknown, ctx: GraphQLContext) => {
      const auth = await requireGqlAuth(ctx);
      return ctx.services.userManagementService.getMe(auth.userId, auth.organizationId);
    },

    organizationProfile: async (_parent: unknown, _args: unknown, ctx: GraphQLContext) => {
      const auth = await requireGqlPermission(ctx, Permission.ORG_SETTINGS_READ);
      return ctx.services.organizationService.getOrganizationProfile(auth.organizationId);
    },

    organizationSettings: async (_parent: unknown, _args: unknown, ctx: GraphQLContext) => {
      const auth = await requireGqlPermission(ctx, Permission.ORG_SETTINGS_READ);
      return ctx.services.organizationService.getOrganizationSettings(auth.organizationId);
    },

    organizationUsers: async (
      _parent: unknown,
      args: {
        filter?: { status?: UserStatus; role?: UserRole; search?: string };
        pagination?: { page?: number; pageSize?: number };
      },
      ctx: GraphQLContext,
    ) => {
      const auth = await requireGqlPermission(ctx, Permission.USERS_READ);
      return ctx.services.userManagementService.listUsers(
        auth,
        args.filter ?? {},
        args.pagination ?? {},
      );
    },

    pendingInvitations: async (_parent: unknown, _args: unknown, ctx: GraphQLContext) => {
      const auth = await requireGqlPermission(ctx, Permission.USERS_MANAGE);
      return ctx.services.userManagementService.listPendingInvitations(auth);
    },

    pipelineStages: async (
      _parent: unknown,
      args: { includeInactive?: boolean },
      ctx: GraphQLContext,
    ) => {
      const auth = await requireGqlPermission(ctx, Permission.ORG_SETTINGS_READ);
      return ctx.services.pipelineStageService.listPipelineStages(
        auth.organizationId,
        args.includeInactive ?? false,
      );
    },

    winLossReasons: async (
      _parent: unknown,
      args: { type?: WinLossType; includeInactive?: boolean },
      ctx: GraphQLContext,
    ) => {
      const auth = await requireGqlPermission(ctx, Permission.ORG_SETTINGS_READ);
      return ctx.services.pipelineStageService.listWinLossReasons(
        auth.organizationId,
        args.type ?? null,
        args.includeInactive ?? false,
      );
    },

    auditLogs: async (
      _parent: unknown,
      args: {
        filter?: {
          action?: string;
          entityType?: string;
          entityId?: string;
          actorId?: string;
          fromDate?: Date;
          toDate?: Date;
        };
        pagination?: { page?: number; pageSize?: number };
      },
      ctx: GraphQLContext,
    ) => {
      const auth = await requireGqlPermission(ctx, Permission.AUDIT_LOG_READ);
      return ctx.services.auditLogService.listAuditLogs(
        auth.organizationId,
        args.filter ?? {},
        args.pagination ?? {},
      );
    },

    recycleBinItems: async (
      _parent: unknown,
      args: {
        entityType: EntityType;
        pagination?: { page?: number; pageSize?: number };
      },
      ctx: GraphQLContext,
    ) => {
      const auth = await requireGqlPermission(ctx, Permission.RECYCLE_BIN_READ);
      return ctx.services.recycleBinService.listDeletedItems(
        auth,
        args.entityType,
        args.pagination ?? {},
      );
    },
  },

  Mutation: {
    updateOrganizationProfile: async (
      _parent: unknown,
      args: { input: unknown },
      ctx: GraphQLContext,
    ) => {
      const auth = await requireGqlPermission(ctx, Permission.ORG_SETTINGS_MANAGE);
      return ctx.services.organizationService.updateOrganizationProfile(
        auth,
        args.input,
        ctx.requestMeta,
      );
    },

    updateOrganizationSettings: async (
      _parent: unknown,
      args: { input: unknown },
      ctx: GraphQLContext,
    ) => {
      const auth = await requireGqlPermission(ctx, Permission.ORG_SETTINGS_MANAGE);
      return ctx.services.organizationService.updateOrganizationSettings(
        auth,
        args.input,
        ctx.requestMeta,
      );
    },

    upsertCurrencyRate: async (_parent: unknown, args: { input: unknown }, ctx: GraphQLContext) => {
      const auth = await requireGqlPermission(ctx, Permission.ORG_SETTINGS_MANAGE);
      return ctx.services.organizationService.upsertCurrencyRate(auth, args.input, ctx.requestMeta);
    },

    inviteUser: async (_parent: unknown, args: { input: unknown }, ctx: GraphQLContext) => {
      const auth = await requireGqlPermission(ctx, Permission.USERS_MANAGE);
      return ctx.services.authService.inviteUser(auth, args.input, ctx.requestMeta);
    },

    resendInvitation: async (
      _parent: unknown,
      args: { invitationId: string },
      ctx: GraphQLContext,
    ) => {
      const auth = await requireGqlPermission(ctx, Permission.USERS_MANAGE);
      return ctx.services.authService.resendInvitation(auth, args.invitationId, ctx.requestMeta);
    },

    revokeInvitation: async (
      _parent: unknown,
      args: { invitationId: string },
      ctx: GraphQLContext,
    ) => {
      const auth = await requireGqlPermission(ctx, Permission.USERS_MANAGE);
      return ctx.services.authService.revokeInvitation(auth, args.invitationId, ctx.requestMeta);
    },

    updateUserRole: async (
      _parent: unknown,
      args: { userId: string; role: UserRole },
      ctx: GraphQLContext,
    ) => {
      const auth = await requireGqlPermission(ctx, Permission.USERS_MANAGE);
      return ctx.services.userManagementService.updateUserRole(
        auth,
        args.userId,
        args.role,
        ctx.requestMeta,
      );
    },

    deactivateUser: async (
      _parent: unknown,
      args: { userId: string; reassignToUserId?: string },
      ctx: GraphQLContext,
    ) => {
      const auth = await requireGqlPermission(ctx, Permission.USERS_MANAGE);
      return ctx.services.userManagementService.deactivateUser(
        auth,
        args.userId,
        args.reassignToUserId ?? null,
        ctx.requestMeta,
      );
    },

    updateMyPreferences: async (
      _parent: unknown,
      args: { input: unknown },
      ctx: GraphQLContext,
    ) => {
      const auth = await requireGqlAuth(ctx);
      return ctx.services.userManagementService.updateMyPreferences(
        auth,
        args.input,
        ctx.requestMeta,
      );
    },

    createPipelineStage: async (
      _parent: unknown,
      args: { input: unknown },
      ctx: GraphQLContext,
    ) => {
      const auth = await requireGqlPermission(ctx, Permission.ORG_SETTINGS_MANAGE);
      return ctx.services.pipelineStageService.createPipelineStage(
        auth,
        args.input,
        ctx.requestMeta,
      );
    },

    updatePipelineStage: async (
      _parent: unknown,
      args: { id: string; input: unknown },
      ctx: GraphQLContext,
    ) => {
      const auth = await requireGqlPermission(ctx, Permission.ORG_SETTINGS_MANAGE);
      return ctx.services.pipelineStageService.updatePipelineStage(
        auth,
        args.id,
        args.input,
        ctx.requestMeta,
      );
    },

    reorderPipelineStages: async (
      _parent: unknown,
      args: { stageIds: string[] },
      ctx: GraphQLContext,
    ) => {
      const auth = await requireGqlPermission(ctx, Permission.ORG_SETTINGS_MANAGE);
      return ctx.services.pipelineStageService.reorderPipelineStages(
        auth,
        args.stageIds,
        ctx.requestMeta,
      );
    },

    deactivatePipelineStage: async (
      _parent: unknown,
      args: { stageId: string; migrateDealsToStageId?: string },
      ctx: GraphQLContext,
    ) => {
      const auth = await requireGqlPermission(ctx, Permission.ORG_SETTINGS_MANAGE);
      return ctx.services.pipelineStageService.deactivatePipelineStage(
        auth,
        args.stageId,
        args.migrateDealsToStageId ?? null,
        ctx.requestMeta,
      );
    },

    upsertWinLossReason: async (
      _parent: unknown,
      args: { input: unknown },
      ctx: GraphQLContext,
    ) => {
      const auth = await requireGqlPermission(ctx, Permission.ORG_SETTINGS_MANAGE);
      return ctx.services.pipelineStageService.upsertWinLossReason(
        auth,
        args.input,
        ctx.requestMeta,
      );
    },

    restoreSoftDeletedRecord: async (
      _parent: unknown,
      args: { entityType: EntityType; id: string },
      ctx: GraphQLContext,
    ) => {
      const auth = await requireGqlPermission(ctx, Permission.RECYCLE_BIN_RESTORE);
      return ctx.services.recycleBinService.restoreSoftDeletedRecord(
        auth,
        args.entityType,
        args.id,
        ctx.requestMeta,
      );
    },

    purgeSoftDeletedRecord: async (
      _parent: unknown,
      args: { entityType: EntityType; id: string },
      ctx: GraphQLContext,
    ) => {
      const auth = await requireGqlPermission(ctx, Permission.RECYCLE_BIN_PURGE);
      return ctx.services.recycleBinService.purgeSoftDeletedRecord(
        auth,
        args.entityType,
        args.id,
        ctx.requestMeta,
      );
    },
  },
};
