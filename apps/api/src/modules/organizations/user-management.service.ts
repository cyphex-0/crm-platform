import {
  BadRequestError,
  ConflictError,
  NotFoundError,
  Permission,
  USER_ROLES,
  USER_STATUSES,
  assertPermission,
  clampPageSize,
  nonEmptyStringSchema,
  type OffsetPageResult,
  type UserRole,
  type UserStatus,
} from "@bizpilot/shared";
import { Prisma, type BizPilotPrismaClient, type Invitation, type User } from "@bizpilot/database";
import { z } from "zod";
import type { AuthContext } from "../../types/express.d.js";
import type { AuditLogService } from "../audit-recycle/audit-log.service.js";
import type { RequestMeta } from "../common/request-meta.js";
import type { PortfolioReassignmentRegistry } from "./portfolio-reassignment.registry.js";

const updateMyPreferencesSchema = z.object({
  fullName: nonEmptyStringSchema.max(160).optional(),
  isAvailableForRouting: z.boolean().optional(),
  notificationPrefsJson: z.record(z.unknown()).optional(),
});

const updateUserRoleSchema = z.object({
  role: z.enum(USER_ROLES),
});

export interface ListUsersFilter {
  status?: UserStatus | null;
  role?: UserRole | null;
  search?: string | null;
}

export interface DeactivateUserResult {
  user: User;
  reassignedCount: number;
}

export class UserManagementService {
  constructor(
    private readonly prisma: BizPilotPrismaClient,
    private readonly auditLog: AuditLogService,
    private readonly portfolioRegistry: PortfolioReassignmentRegistry,
    private readonly maxPageSize: number,
    private readonly disconnectUserSockets?: (
      organizationId: string,
      userId: string,
    ) => Promise<void>,
  ) {}

  async getMe(userId: string, organizationId: string): Promise<User> {
    const user = await this.prisma.user.findFirst({
      where: {
        id: userId,
        organizationId,
      },
    });
    if (!user) {
      throw new NotFoundError("Authenticated user not found");
    }
    return user;
  }

  async listUsers(
    actor: AuthContext,
    filter: ListUsersFilter = {},
    pagination: { page?: number | null; pageSize?: number | null } = {},
  ): Promise<OffsetPageResult<User>> {
    assertPermission(actor.role, Permission.USERS_READ);

    const page = Math.max(1, Math.trunc(pagination.page ?? 1));
    const pageSize = clampPageSize(pagination.pageSize ?? undefined, this.maxPageSize);

    const where: Prisma.UserWhereInput = {
      organizationId: actor.organizationId,
    };

    if (filter.status && (USER_STATUSES as readonly string[]).includes(filter.status)) {
      where.status = filter.status;
    }

    if (filter.role && (USER_ROLES as readonly string[]).includes(filter.role)) {
      where.role = filter.role;
    }

    if (filter.search && filter.search.trim().length > 0) {
      const q = filter.search.trim();
      where.OR = [
        { fullName: { contains: q, mode: "insensitive" } },
        { email: { contains: q, mode: "insensitive" } },
      ];
    }

    const [totalCount, items] = await Promise.all([
      this.prisma.user.count({ where }),
      this.prisma.user.findMany({
        where,
        orderBy: [{ createdAt: "asc" }, { id: "asc" }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);

    return {
      items,
      totalCount,
      page,
      pageSize,
      totalPages: totalCount === 0 ? 0 : Math.ceil(totalCount / pageSize),
    };
  }

  async listPendingInvitations(actor: AuthContext): Promise<Invitation[]> {
    assertPermission(actor.role, Permission.USERS_MANAGE);
    const now = new Date();
    return this.prisma.invitation.findMany({
      where: {
        organizationId: actor.organizationId,
        acceptedAt: null,
        revokedAt: null,
        expiresAt: { gt: now },
      },
      orderBy: { createdAt: "desc" },
    });
  }

  async updateMyPreferences(
    actor: AuthContext,
    rawInput: unknown,
    meta: RequestMeta = {},
  ): Promise<User> {
    const input = updateMyPreferencesSchema.parse(rawInput);

    return this.prisma.$transaction(async (tx) => {
      const current = await tx.user.findFirst({
        where: { id: actor.userId, organizationId: actor.organizationId },
      });
      if (!current) {
        throw new NotFoundError("Authenticated user not found");
      }

      const updated = await tx.user.update({
        where: { id: current.id },
        data: {
          ...(input.fullName !== undefined ? { fullName: input.fullName } : {}),
          ...(input.isAvailableForRouting !== undefined
            ? { isAvailableForRouting: input.isAvailableForRouting }
            : {}),
          ...(input.notificationPrefsJson !== undefined
            ? { notificationPrefsJson: input.notificationPrefsJson as Prisma.InputJsonValue }
            : {}),
        },
      });

      await this.auditLog.record(tx, {
        organizationId: actor.organizationId,
        actorId: actor.userId,
        actorRole: actor.role,
        action: "USER_PREFERENCES_UPDATED",
        entityType: "USER",
        entityId: updated.id,
        beforeJson: {
          fullName: current.fullName,
          isAvailableForRouting: current.isAvailableForRouting,
          notificationPrefsJson: current.notificationPrefsJson,
        },
        afterJson: {
          fullName: updated.fullName,
          isAvailableForRouting: updated.isAvailableForRouting,
          notificationPrefsJson: updated.notificationPrefsJson,
        },
        ...meta,
      });

      return updated;
    });
  }

  async updateUserRole(
    actor: AuthContext,
    targetUserId: string,
    rawRole: unknown,
    meta: RequestMeta = {},
  ): Promise<User> {
    assertPermission(actor.role, Permission.USERS_MANAGE);
    const { role: newRole } = updateUserRoleSchema.parse({ role: rawRole });

    return this.prisma.$transaction(async (tx) => {
      const lockedRows = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
        SELECT id FROM "User"
        WHERE id = ${targetUserId}::uuid AND "organizationId" = ${actor.organizationId}::uuid
        FOR UPDATE
      `);
      if (!lockedRows[0]) {
        throw new NotFoundError("User not found in organization", { userId: targetUserId });
      }

      const target = await tx.user.findUnique({ where: { id: targetUserId } });
      if (!target || target.organizationId !== actor.organizationId) {
        throw new NotFoundError("User not found in organization", { userId: targetUserId });
      }
      if (target.status === "DEACTIVATED") {
        throw new ConflictError("Cannot update role of a deactivated user");
      }

      if (target.role === "ADMIN" && newRole !== "ADMIN" && target.status === "ACTIVE") {
        const activeAdmins = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
          SELECT id FROM "User"
          WHERE "organizationId" = ${actor.organizationId}::uuid
            AND role = 'ADMIN'
            AND status = 'ACTIVE'
          ORDER BY id ASC
          FOR UPDATE
        `);
        if (activeAdmins.length <= 1) {
          throw new ConflictError(
            "Cannot demote the sole remaining active Admin in the organization",
          );
        }
      }

      if (target.role === newRole) {
        return target;
      }

      const updated = await tx.user.update({
        where: { id: target.id },
        data: { role: newRole },
      });

      await this.auditLog.record(tx, {
        organizationId: actor.organizationId,
        actorId: actor.userId,
        actorRole: actor.role,
        action: "USER_ROLE_UPDATED",
        entityType: "USER",
        entityId: target.id,
        beforeJson: { role: target.role },
        afterJson: { role: updated.role },
        ...meta,
      });

      return updated;
    });
  }

  async deactivateUser(
    actor: AuthContext,
    targetUserId: string,
    reassignToUserId?: string | null,
    meta: RequestMeta = {},
  ): Promise<DeactivateUserResult> {
    assertPermission(actor.role, Permission.USERS_MANAGE);
    const now = new Date();

    if (reassignToUserId && reassignToUserId === targetUserId) {
      throw new BadRequestError("Cannot reassign portfolio to the user being deactivated");
    }

    const result = await this.prisma.$transaction(async (tx) => {
      const lockedTarget = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
        SELECT id FROM "User"
        WHERE id = ${targetUserId}::uuid AND "organizationId" = ${actor.organizationId}::uuid
        FOR UPDATE
      `);
      if (!lockedTarget[0]) {
        throw new NotFoundError("User not found in organization", { userId: targetUserId });
      }

      const target = await tx.user.findUnique({ where: { id: targetUserId } });
      if (!target || target.organizationId !== actor.organizationId) {
        throw new NotFoundError("User not found in organization", { userId: targetUserId });
      }
      if (target.status === "DEACTIVATED") {
        throw new ConflictError("User is already deactivated");
      }

      if (target.role === "ADMIN" && target.status === "ACTIVE") {
        const activeAdmins = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
          SELECT id FROM "User"
          WHERE "organizationId" = ${actor.organizationId}::uuid
            AND role = 'ADMIN'
            AND status = 'ACTIVE'
          ORDER BY id ASC
          FOR UPDATE
        `);
        if (activeAdmins.length <= 1) {
          throw new ConflictError(
            "Cannot deactivate the sole remaining active Admin in the organization",
          );
        }
      }

      let reassignmentSummary: { totalReassigned: number; byDomain: Record<string, number> } = {
        totalReassigned: 0,
        byDomain: {},
      };

      if (reassignToUserId) {
        const assignee = await tx.user.findFirst({
          where: {
            id: reassignToUserId,
            organizationId: actor.organizationId,
          },
        });
        if (!assignee) {
          throw new NotFoundError("Reassignment target user not found in organization", {
            reassignToUserId,
          });
        }
        if (assignee.status !== "ACTIVE") {
          throw new ConflictError("Reassignment target user must be ACTIVE");
        }

        reassignmentSummary = await this.portfolioRegistry.reassignAll({
          tx,
          organizationId: actor.organizationId,
          fromUserId: target.id,
          toUserId: assignee.id,
          actorId: actor.userId,
        });
      }

      const deactivated = await tx.user.update({
        where: { id: target.id },
        data: {
          status: "DEACTIVATED",
          isAvailableForRouting: false,
          isRoutingEligible: false,
        },
      });

      await tx.refreshSession.updateMany({
        where: { userId: target.id, revokedAt: null },
        data: { revokedAt: now },
      });

      await this.auditLog.record(tx, {
        organizationId: actor.organizationId,
        actorId: actor.userId,
        actorRole: actor.role,
        action: "USER_DEACTIVATED",
        entityType: "USER",
        entityId: target.id,
        beforeJson: {
          status: target.status,
          isAvailableForRouting: target.isAvailableForRouting,
        },
        afterJson: {
          status: deactivated.status,
          isAvailableForRouting: deactivated.isAvailableForRouting,
          reassignToUserId: reassignToUserId ?? null,
          reassignedCount: reassignmentSummary.totalReassigned,
          reassignedByDomain: reassignmentSummary.byDomain,
        },
        ...meta,
      });

      return {
        user: deactivated,
        reassignedCount: reassignmentSummary.totalReassigned,
      };
    });

    if (this.disconnectUserSockets) {
      await this.disconnectUserSockets(actor.organizationId, targetUserId);
    }

    return result;
  }
}
