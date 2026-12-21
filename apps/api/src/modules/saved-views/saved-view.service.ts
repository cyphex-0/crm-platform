import {
  BadRequestError,
  ForbiddenError,
  NotFoundError,
  Permission,
  assertPermission,
  type SavedViewEntityType,
} from "@bizpilot/shared";
import { Prisma, type BizPilotPrismaClient, type SavedView } from "@bizpilot/database";
import { ZodError } from "zod";
import type { AuthContext } from "../../types/express.d.js";
import type { AuditLogService } from "../audit-recycle/audit-log.service.js";
import type { RequestMeta } from "../common/request-meta.js";
import type { WorkspaceBootstrapService } from "../organizations/workspace-bootstrap.service.js";
import {
  validateFiltersForEntity,
  type CreateSavedViewInput,
  type UpdateSavedViewInput,
} from "./saved-view.schema.js";

export class SavedViewService {
  constructor(
    private readonly prisma: BizPilotPrismaClient,
    private readonly workspaceBootstrap: WorkspaceBootstrapService,
    private readonly auditLog: AuditLogService,
  ) {}

  async list(actor: AuthContext, entityType: SavedViewEntityType): Promise<SavedView[]> {
    // Idempotent backfill for existing organizations that predate Phase 3 system presets.
    await this.workspaceBootstrap.ensureDefaultSavedViews(
      this.prisma,
      actor.organizationId,
      actor.userId,
    );

    return this.prisma.savedView.findMany({
      where: {
        organizationId: actor.organizationId,
        entityType,
        OR: [
          { createdById: actor.userId },
          { isShared: true },
          { isSystemPreset: true },
        ],
      },
      orderBy: [{ isSystemPreset: "desc" }, { isShared: "desc" }, { name: "asc" }],
    });
  }

  async create(
    actor: AuthContext,
    input: CreateSavedViewInput,
    meta: RequestMeta = {},
  ): Promise<SavedView> {
    if (input.isShared) {
      assertPermission(actor.role, Permission.SAVED_VIEWS_SHARE);
    }
    return this.prisma.$transaction(async (tx) => {
      const savedView = await tx.savedView.create({
        data: {
          organizationId: actor.organizationId,
          createdById: actor.userId,
          entityType: input.entityType,
          name: input.name,
          filtersJson: input.filtersJson as Prisma.InputJsonValue,
          sortJson: input.sortJson as Prisma.InputJsonValue,
          columnsJson:
            input.columnsJson === undefined || input.columnsJson === null
              ? undefined
              : (input.columnsJson as Prisma.InputJsonValue),
          isShared: input.isShared ?? false,
          isSystemPreset: false,
        },
      });

      await this.auditLog.record(tx, {
        organizationId: actor.organizationId,
        actorId: actor.userId,
        actorRole: actor.role,
        action: "SAVED_VIEW_CREATED",
        entityType: "SAVED_VIEW",
        entityId: savedView.id,
        afterJson: {
          id: savedView.id,
          entityType: savedView.entityType,
          name: savedView.name,
          isShared: savedView.isShared,
        },
        ...meta,
      });

      return savedView;
    });
  }

  async update(
    actor: AuthContext,
    id: string,
    input: UpdateSavedViewInput,
    meta: RequestMeta = {},
  ): Promise<SavedView> {
    return this.prisma.$transaction(async (tx) => {
      const current = await tx.savedView.findFirst({
        where: { id, organizationId: actor.organizationId },
      });
      if (!current) {
        throw new NotFoundError("Saved view not found", { savedViewId: id });
      }
      if (current.isSystemPreset) {
        throw new ForbiddenError("System preset views are read-only");
      }
      if (current.createdById !== actor.userId) {
        throw new ForbiddenError("You can only edit your own saved views");
      }
      if (input.isShared === true) {
        assertPermission(actor.role, Permission.SAVED_VIEWS_SHARE);
      }

      const data: Prisma.SavedViewUpdateInput = {};
      if (input.name !== undefined) data.name = input.name;
      if (input.filtersJson !== undefined) {
        try {
          data.filtersJson = validateFiltersForEntity(
            current.entityType,
            input.filtersJson,
          ) as Prisma.InputJsonValue;
        } catch (err) {
          if (err instanceof ZodError) {
            throw new BadRequestError("Invalid saved view filters", {
              issues: err.issues,
            });
          }
          throw err;
        }
      }
      if (input.sortJson !== undefined) {
        data.sortJson = input.sortJson as Prisma.InputJsonValue;
      }
      if (input.columnsJson !== undefined) {
        data.columnsJson =
          input.columnsJson === null
            ? Prisma.DbNull
            : (input.columnsJson as Prisma.InputJsonValue);
      }
      if (input.isShared !== undefined) data.isShared = input.isShared;

      const updated = await tx.savedView.update({
        where: { id },
        data,
      });

      await this.auditLog.record(tx, {
        organizationId: actor.organizationId,
        actorId: actor.userId,
        actorRole: actor.role,
        action: "SAVED_VIEW_UPDATED",
        entityType: "SAVED_VIEW",
        entityId: id,
        beforeJson: {
          name: current.name,
          isShared: current.isShared,
        },
        afterJson: {
          name: updated.name,
          isShared: updated.isShared,
        },
        ...meta,
      });

      return updated;
    });
  }

  async delete(
    actor: AuthContext,
    id: string,
    meta: RequestMeta = {},
  ): Promise<{ id: string; deleted: boolean }> {
    return this.prisma.$transaction(async (tx) => {
      const current = await tx.savedView.findFirst({
        where: { id, organizationId: actor.organizationId },
      });
      if (!current) {
        throw new NotFoundError("Saved view not found", { savedViewId: id });
      }
      if (current.isSystemPreset) {
        throw new ForbiddenError("System preset views are read-only");
      }
      if (current.createdById !== actor.userId) {
        throw new ForbiddenError("You can only delete your own saved views");
      }

      await tx.savedView.delete({ where: { id } });

      await this.auditLog.record(tx, {
        organizationId: actor.organizationId,
        actorId: actor.userId,
        actorRole: actor.role,
        action: "SAVED_VIEW_DELETED",
        entityType: "SAVED_VIEW",
        entityId: id,
        beforeJson: {
          id: current.id,
          entityType: current.entityType,
          name: current.name,
        },
        ...meta,
      });

      return { id, deleted: true };
    });
  }
}
