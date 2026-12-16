import {
  BadRequestError,
  ENTITY_TYPES,
  NotFoundError,
  Permission,
  assertPermission,
  clampPageSize,
  type EntityType,
  type OffsetPageResult,
} from "@bizpilot/shared";
import type { BizPilotPrismaClient, Prisma } from "@bizpilot/database";
import type { AuthContext } from "../../types/express.d.js";
import type { RequestMeta } from "../common/request-meta.js";
import type { AuditLogService } from "./audit-log.service.js";

export interface RecycleBinItemDto {
  id: string;
  entityType: EntityType;
  displayName: string;
  subtitle: string | null;
  deletedAt: Date;
  deletedById: string | null;
  metadataJson: Record<string, unknown> | null;
}

export interface RecycleBinRestoreResult {
  displayName: string;
  beforeJson: Record<string, unknown>;
  afterJson: Record<string, unknown>;
}

export interface RecycleBinPurgeResult {
  displayName: string;
  beforeJson: Record<string, unknown>;
  postCommitCleanup?: () => Promise<void>;
}

export interface RecycleBinAdapter {
  readonly entityType: EntityType;
  listDeleted(
    prisma: BizPilotPrismaClient,
    organizationId: string,
    page: number,
    pageSize: number,
  ): Promise<OffsetPageResult<RecycleBinItemDto>>;
  restore(
    tx: Prisma.TransactionClient,
    organizationId: string,
    id: string,
    actor: AuthContext,
  ): Promise<RecycleBinRestoreResult>;
  purge(
    tx: Prisma.TransactionClient,
    organizationId: string,
    id: string,
    actor: AuthContext,
  ): Promise<RecycleBinPurgeResult>;
}

/**
 * Pluggable entity-adapter registry for soft-deleted record listing, conflict-checked
 * restoration, and Admin-only permanent purge across Phases 2–8.
 */
export class RecycleBinRegistry {
  private readonly adapters = new Map<EntityType, RecycleBinAdapter>();

  register(adapter: RecycleBinAdapter): void {
    this.adapters.set(adapter.entityType, adapter);
  }

  get(entityType: EntityType): RecycleBinAdapter | undefined {
    return this.adapters.get(entityType);
  }

  listRegisteredTypes(): EntityType[] {
    return Array.from(this.adapters.keys());
  }
}

export interface RecycleBinActionResult {
  id: string;
  entityType: EntityType;
  displayName: string;
  action: "RESTORED" | "PURGED";
}

function assertValidEntityType(entityType: EntityType): void {
  if (!(ENTITY_TYPES as readonly string[]).includes(entityType)) {
    throw new BadRequestError(`Unsupported Recycle Bin entity type: ${String(entityType)}`);
  }
}

export class RecycleBinService {
  constructor(
    private readonly prisma: BizPilotPrismaClient,
    private readonly registry: RecycleBinRegistry,
    private readonly auditLog: AuditLogService,
    private readonly maxPageSize: number,
    private readonly onCleanupError?: (err: unknown, entityType: EntityType, id: string) => void,
  ) {}

  async listDeletedItems(
    actor: AuthContext,
    entityType: EntityType,
    pagination: { page?: number | null; pageSize?: number | null } = {},
  ): Promise<OffsetPageResult<RecycleBinItemDto>> {
    assertPermission(actor.role, Permission.RECYCLE_BIN_READ);
    assertValidEntityType(entityType);

    const page = Math.max(1, Math.trunc(pagination.page ?? 1));
    const pageSize = clampPageSize(pagination.pageSize ?? undefined, this.maxPageSize);
    const adapter = this.registry.get(entityType);

    if (!adapter) {
      return {
        items: [],
        totalCount: 0,
        page,
        pageSize,
        totalPages: 0,
      };
    }

    return adapter.listDeleted(this.prisma, actor.organizationId, page, pageSize);
  }

  async restoreSoftDeletedRecord(
    actor: AuthContext,
    entityType: EntityType,
    id: string,
    meta: RequestMeta = {},
  ): Promise<RecycleBinActionResult> {
    assertPermission(actor.role, Permission.RECYCLE_BIN_RESTORE);
    assertValidEntityType(entityType);

    const adapter = this.registry.get(entityType);
    if (!adapter) {
      throw new NotFoundError(`No soft-deleted ${entityType} record found`, { entityType, id });
    }

    const restored = await this.prisma.$transaction(async (tx) => {
      const outcome = await adapter.restore(tx, actor.organizationId, id, actor);
      await this.auditLog.record(tx, {
        organizationId: actor.organizationId,
        actorId: actor.userId,
        actorRole: actor.role,
        action: "RECORD_RESTORED",
        entityType,
        entityId: id,
        beforeJson: outcome.beforeJson,
        afterJson: outcome.afterJson,
        ...meta,
      });
      return outcome;
    });

    return {
      id,
      entityType,
      displayName: restored.displayName,
      action: "RESTORED",
    };
  }

  async purgeSoftDeletedRecord(
    actor: AuthContext,
    entityType: EntityType,
    id: string,
    meta: RequestMeta = {},
  ): Promise<RecycleBinActionResult> {
    assertPermission(actor.role, Permission.RECYCLE_BIN_PURGE);
    assertValidEntityType(entityType);

    const adapter = this.registry.get(entityType);
    if (!adapter) {
      throw new NotFoundError(`No soft-deleted ${entityType} record found`, { entityType, id });
    }

    const purged = await this.prisma.$transaction(async (tx) => {
      const outcome = await adapter.purge(tx, actor.organizationId, id, actor);
      await this.auditLog.record(tx, {
        organizationId: actor.organizationId,
        actorId: actor.userId,
        actorRole: actor.role,
        action: "RECORD_PURGED",
        entityType,
        entityId: id,
        beforeJson: outcome.beforeJson,
        afterJson: null,
        ...meta,
      });
      return outcome;
    });

    if (purged.postCommitCleanup) {
      try {
        await purged.postCommitCleanup();
      } catch (error) {
        this.onCleanupError?.(error, entityType, id);
      }
    }

    return {
      id,
      entityType,
      displayName: purged.displayName,
      action: "PURGED",
    };
  }
}
