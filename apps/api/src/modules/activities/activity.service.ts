import {
  BadRequestError,
  ConflictError,
  NotFoundError,
  Permission,
  assertPermission,
  clampPageSize,
  orgDealRoom,
  orgPipelineRoom,
} from "@bizpilot/shared";
import type { Prisma, BizPilotPrismaClient } from "@bizpilot/database";
import type { RealtimeEventBus } from "../../realtime/event-bus.js";
import type { AuthContext } from "../../types/express.d.js";
import { getRepVisibilityWhere } from "../common/rep-visibility.js";
import type { RequestMeta } from "../common/request-meta.js";
import type { AuditLogService } from "../audit-recycle/audit-log.service.js";
import type { LeadScoringService } from "../scoring-risk/lead-scoring.service.js";
import type { NotificationService } from "../notifications/notification.service.js";
import { syncActivityMentions } from "./mention.helper.js";
import type {
  ActivityDeleteResult,
  ActivityDto,
  ActivityListFilters,
  ActivityListResult,
  ActivityPagination,
  ActivityTimelineQuery,
  CreateActivityInput,
  TimelineEntityType,
  UpdateActivityInput,
  UpdateActivityNoteInput,
} from "./activity.interface.js";

type ActivityRecord = Prisma.ActivityGetPayload<Record<string, never>>;

function toDto(record: ActivityRecord): ActivityDto {
  return {
    id: record.id,
    organizationId: record.organizationId,
    type: record.type,
    subject: record.subject,
    outcome: record.outcome,
    body: record.body,
    occurredAt: record.occurredAt,
    editedAt: record.editedAt,
    dueAt: record.dueAt,
    completedAt: record.completedAt,
    actorId: record.actorId,
    authorId: record.authorId,
    leadId: record.leadId,
    contactId: record.contactId,
    companyId: record.companyId,
    dealId: record.dealId,
    deletedAt: record.deletedAt,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

function encodeTimelineCursor(occurredAt: Date, id: string): string {
  return Buffer.from(JSON.stringify({ occurredAt: occurredAt.toISOString(), id })).toString(
    "base64url",
  );
}

function decodeTimelineCursor(cursor: string): { occurredAt: Date; id: string } {
  try {
    const parsed = JSON.parse(Buffer.from(cursor, "base64url").toString("utf8")) as {
      occurredAt?: unknown;
      id?: unknown;
    };
    if (typeof parsed.occurredAt !== "string" || typeof parsed.id !== "string") {
      throw new Error("Invalid cursor payload");
    }
    const occurredAt = new Date(parsed.occurredAt);
    if (Number.isNaN(occurredAt.getTime())) {
      throw new Error("Invalid cursor date");
    }
    return { occurredAt, id: parsed.id };
  } catch {
    throw new BadRequestError("Invalid timeline cursor");
  }
}

function auditJson(record: ActivityDto): Record<string, unknown> {
  return {
    ...record,
    occurredAt: record.occurredAt.toISOString(),
    editedAt: record.editedAt?.toISOString() ?? null,
    dueAt: record.dueAt?.toISOString() ?? null,
    completedAt: record.completedAt?.toISOString() ?? null,
    deletedAt: record.deletedAt?.toISOString() ?? null,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
  };
}

export class ActivityService {
  constructor(
    private readonly prisma: BizPilotPrismaClient,
    private readonly auditLog: AuditLogService,
    private readonly maxPageSize: number,
    private readonly leadScoringService?: LeadScoringService,
    private readonly eventBus?: RealtimeEventBus,
    private readonly notificationService?: NotificationService,
  ) {}

  private buildActivityVisibilityWhere(visibilityWhere: {
    ownerId?: string;
  }): Prisma.ActivityWhereInput {
    if (!visibilityWhere.ownerId) return {};
    const ownerId = visibilityWhere.ownerId;
    return {
      OR: [
        { deal: { ownerId, deletedAt: null } },
        {
          dealId: null,
          OR: [
            { lead: { ownerId, deletedAt: null } },
            { contact: { ownerId, deletedAt: null } },
            { company: { ownerId, deletedAt: null } },
          ],
        },
        {
          dealId: null,
          leadId: null,
          contactId: null,
          companyId: null,
          actorId: ownerId,
        },
      ],
    };
  }

  private async assertLinks(
    tx: Prisma.TransactionClient,
    actor: AuthContext,
    links: {
      leadId?: string | null;
      contactId?: string | null;
      companyId?: string | null;
      dealId?: string | null;
    },
  ) {
    const organizationId = actor.organizationId;
    const visibilityWhere = await getRepVisibilityWhere(tx, actor);

    if (links.leadId) {
      const record = await tx.lead.findFirst({
        where: { id: links.leadId, organizationId, deletedAt: null, ...visibilityWhere },
        select: { id: true },
      });
      if (!record)
        throw new NotFoundError("Lead not found in organization", { leadId: links.leadId });
    }
    if (links.contactId) {
      const record = await tx.contact.findFirst({
        where: { id: links.contactId, organizationId, deletedAt: null, ...visibilityWhere },
        select: { id: true },
      });
      if (!record)
        throw new NotFoundError("Contact not found in organization", {
          contactId: links.contactId,
        });
    }
    if (links.companyId) {
      const record = await tx.company.findFirst({
        where: { id: links.companyId, organizationId, deletedAt: null, ...visibilityWhere },
        select: { id: true },
      });
      if (!record)
        throw new NotFoundError("Company not found in organization", {
          companyId: links.companyId,
        });
    }
    if (links.dealId) {
      const record = await tx.deal.findFirst({
        where: { id: links.dealId, organizationId, deletedAt: null, ...visibilityWhere },
        select: { id: true },
      });
      if (!record)
        throw new NotFoundError("Deal not found in organization", { dealId: links.dealId });
    }
  }

  private async requireActivity(
    tx: Prisma.TransactionClient,
    actor: AuthContext,
    id: string,
  ): Promise<ActivityRecord> {
    const visibilityWhere = await getRepVisibilityWhere(tx, actor);
    const activity = await tx.activity.findFirst({
      where: {
        id,
        organizationId: actor.organizationId,
        deletedAt: null,
        ...this.buildActivityVisibilityWhere(visibilityWhere),
      },
    });
    if (!activity) throw new NotFoundError("Activity not found", { activityId: id });
    return activity;
  }

  async create(
    actor: AuthContext,
    input: CreateActivityInput,
    meta: RequestMeta = {},
  ): Promise<ActivityDto> {
    assertPermission(actor.role, Permission.ACTIVITIES_WRITE);
    const txResult = await this.prisma.$transaction(async (tx) => {
      const visibilityWhere = await getRepVisibilityWhere(tx, actor);
      let resolvedCompanyId = input.companyId ?? null;
      let resolvedContactId = input.contactId ?? null;

      if (input.dealId) {
        const deal = await tx.deal.findFirst({
          where: {
            id: input.dealId,
            organizationId: actor.organizationId,
            deletedAt: null,
            ...visibilityWhere,
          },
          select: { id: true, companyId: true, contactId: true },
        });
        if (!deal) {
          throw new NotFoundError("Deal not found in organization", { dealId: input.dealId });
        }
        resolvedCompanyId = resolvedCompanyId ?? deal.companyId ?? null;
        resolvedContactId = resolvedContactId ?? deal.contactId ?? null;
      }

      await this.assertLinks(tx, actor, {
        leadId: input.leadId,
        contactId: input.contactId,
        companyId: input.companyId,
        dealId: input.dealId,
      });

      const activity = await tx.activity.create({
        data: {
          organizationId: actor.organizationId,
          type: input.type,
          subject: input.subject,
          outcome: input.outcome ?? null,
          body: input.body ?? null,
          occurredAt: input.occurredAt,
          dueAt: input.dueAt ?? null,
          completedAt: input.completedAt ?? null,
          actorId: actor.userId,
          authorId: actor.userId,
          leadId: input.leadId ?? null,
          contactId: resolvedContactId,
          companyId: resolvedCompanyId,
          dealId: input.dealId ?? null,
        },
      });
      const lastActivityAt = activity.occurredAt;
      const olderOrNullWhere = {
        OR: [{ lastActivityAt: null }, { lastActivityAt: { lt: lastActivityAt } }],
      };
      if (activity.leadId) {
        await tx.lead.updateMany({
          where: {
            id: activity.leadId,
            organizationId: actor.organizationId,
            deletedAt: null,
            ...olderOrNullWhere,
          },
          data: { lastActivityAt },
        });
        if (this.leadScoringService) {
          await this.leadScoringService.scoreLeadInTransaction(
            tx,
            activity.leadId,
            actor.organizationId,
          );
        }
      }
      if (activity.contactId) {
        await tx.contact.updateMany({
          where: {
            id: activity.contactId,
            organizationId: actor.organizationId,
            deletedAt: null,
            ...olderOrNullWhere,
          },
          data: { lastActivityAt },
        });
      }
      if (activity.companyId) {
        await tx.company.updateMany({
          where: {
            id: activity.companyId,
            organizationId: actor.organizationId,
            deletedAt: null,
            ...olderOrNullWhere,
          },
          data: { lastActivityAt },
        });
      }
      let clearedRiskDealId: string | null = null;
      if (activity.dealId) {
        const cleared = await tx.deal.updateMany({
          where: {
            id: activity.dealId,
            organizationId: actor.organizationId,
            deletedAt: null,
            OR: [{ isAtRisk: true }, { riskAlertSentAt: { not: null } }],
          },
          data: {
            isAtRisk: false,
            atRiskReason: null,
            atRiskSince: null,
            riskAlertSentAt: null,
          },
        });
        if (cleared.count > 0) {
          clearedRiskDealId = activity.dealId;
        }
        await tx.deal.updateMany({
          where: {
            id: activity.dealId,
            organizationId: actor.organizationId,
            deletedAt: null,
            ...olderOrNullWhere,
          },
          data: { lastActivityAt },
        });
      }
      const dto = toDto(activity);
      const mentionNotifications = await syncActivityMentions(tx, {
        actor,
        activityId: activity.id,
        dealId: activity.dealId,
        subject: activity.subject,
        body: activity.body,
        notificationService: this.notificationService,
      });
      await this.auditLog.record(tx, {
        organizationId: actor.organizationId,
        actorId: actor.userId,
        actorRole: actor.role,
        action: "ACTIVITY_CREATED",
        entityType: "ACTIVITY",
        entityId: activity.id,
        afterJson: auditJson(dto),
        ...meta,
      });
      return { dto, clearedRiskDealId, mentionNotifications };
    });

    if (txResult.mentionNotifications.length > 0 && this.notificationService) {
      await this.notificationService.emitPostCommit(txResult.mentionNotifications);
    }

    if (txResult.clearedRiskDealId && this.eventBus) {
      const payload = {
        dealId: txResult.clearedRiskDealId,
        isAtRisk: false,
        atRiskReason: null,
      };
      this.eventBus.emitToRoom(orgPipelineRoom(actor.organizationId), "deal:risk_updated", {
        organizationId: actor.organizationId,
        actorId: actor.userId,
        version: 1,
        payload,
      });
      this.eventBus.emitToRoom(
        orgDealRoom(actor.organizationId, txResult.clearedRiskDealId),
        "deal:risk_updated",
        {
          organizationId: actor.organizationId,
          actorId: actor.userId,
          version: 1,
          payload,
        },
      );
    }

    return txResult.dto;
  }

  private async assertTimelineEntityVisible(
    actor: AuthContext,
    entityType: TimelineEntityType,
    entityId: string,
  ): Promise<void> {
    const visibilityWhere = await getRepVisibilityWhere(this.prisma, actor);
    const where = {
      id: entityId,
      organizationId: actor.organizationId,
      deletedAt: null,
      ...visibilityWhere,
    };
    const found =
      entityType === "COMPANY"
        ? await this.prisma.company.findFirst({ where, select: { id: true } })
        : entityType === "CONTACT"
          ? await this.prisma.contact.findFirst({ where, select: { id: true } })
          : entityType === "DEAL"
            ? await this.prisma.deal.findFirst({ where, select: { id: true } })
            : await this.prisma.lead.findFirst({ where, select: { id: true } });

    if (!found) {
      throw new NotFoundError(`${entityType} not found`, { entityType, entityId });
    }
  }

  async listTimelineCursor(
    actor: AuthContext,
    query: ActivityTimelineQuery,
  ): Promise<ActivityListResult> {
    assertPermission(actor.role, Permission.ACTIVITIES_READ);
    await this.assertTimelineEntityVisible(actor, query.entityType, query.entityId);

    const limit = clampPageSize(query.limit ?? 25, this.maxPageSize);
    const entityFilter: Prisma.ActivityWhereInput =
      query.entityType === "COMPANY"
        ? { companyId: query.entityId }
        : query.entityType === "CONTACT"
          ? { contactId: query.entityId }
          : query.entityType === "DEAL"
            ? { dealId: query.entityId }
            : { leadId: query.entityId };

    const visibilityWhere = await getRepVisibilityWhere(this.prisma, actor);
    const baseWhere: Prisma.ActivityWhereInput = {
      organizationId: actor.organizationId,
      deletedAt: null,
      ...entityFilter,
      ...this.buildActivityVisibilityWhere(visibilityWhere),
      ...(query.types && query.types.length > 0 ? { type: { in: query.types } } : {}),
    };

    const decodedCursor = query.cursor ? decodeTimelineCursor(query.cursor) : null;
    const pagedWhere: Prisma.ActivityWhereInput = decodedCursor
      ? {
          AND: [
            baseWhere,
            {
              OR: [
                { occurredAt: { lt: decodedCursor.occurredAt } },
                { occurredAt: decodedCursor.occurredAt, id: { lt: decodedCursor.id } },
              ],
            },
          ],
        }
      : baseWhere;

    const [totalCount, rows] = await Promise.all([
      this.prisma.activity.count({ where: baseWhere }),
      this.prisma.activity.findMany({
        where: pagedWhere,
        orderBy: [{ occurredAt: "desc" }, { id: "desc" }],
        take: limit + 1,
      }),
    ]);

    const hasNextPage = rows.length > limit;
    const sliced = hasNextPage ? rows.slice(0, limit) : rows;
    const last = sliced[sliced.length - 1];
    const endCursor = hasNextPage && last ? encodeTimelineCursor(last.occurredAt, last.id) : null;

    return {
      items: sliced.map(toDto),
      totalCount,
      page: 1,
      pageSize: limit,
      totalPages: totalCount === 0 ? 0 : Math.ceil(totalCount / limit),
      pageInfo: {
        hasNextPage,
        endCursor,
      },
    };
  }

  async updateNote(
    actor: AuthContext,
    id: string,
    input: UpdateActivityNoteInput,
    meta: RequestMeta = {},
  ): Promise<ActivityDto> {
    assertPermission(actor.role, Permission.ACTIVITIES_WRITE);
    const txResult = await this.prisma.$transaction(async (tx) => {
      const current = await this.requireActivity(tx, actor, id);
      const data: Prisma.ActivityUpdateManyMutationInput = {
        editedAt: new Date(),
      };
      if (input.subject !== undefined) data.subject = input.subject;
      if (input.outcome !== undefined) data.outcome = input.outcome;
      if (input.body !== undefined) data.body = input.body;

      const result = await tx.activity.updateMany({
        where: { id, organizationId: actor.organizationId, deletedAt: null },
        data,
      });
      if (result.count !== 1) throw new NotFoundError("Activity not found", { activityId: id });
      const updated = await this.requireActivity(tx, actor, id);
      const dto = toDto(updated);
      const mentionNotifications = await syncActivityMentions(tx, {
        actor,
        activityId: updated.id,
        dealId: updated.dealId,
        subject: updated.subject,
        body: updated.body,
        notificationService: this.notificationService,
      });
      await this.auditLog.record(tx, {
        organizationId: actor.organizationId,
        actorId: actor.userId,
        actorRole: actor.role,
        action: "ACTIVITY_NOTE_UPDATED",
        entityType: "ACTIVITY",
        entityId: id,
        beforeJson: auditJson(toDto(current)),
        afterJson: auditJson(dto),
        ...meta,
      });
      return { dto, mentionNotifications };
    });

    if (txResult.mentionNotifications.length > 0 && this.notificationService) {
      await this.notificationService.emitPostCommit(txResult.mentionNotifications);
    }

    return txResult.dto;
  }

  async getById(actor: AuthContext, id: string): Promise<ActivityDto> {
    assertPermission(actor.role, Permission.ACTIVITIES_READ);
    const visibilityWhere = await getRepVisibilityWhere(this.prisma, actor);
    const activity = await this.prisma.activity.findFirst({
      where: {
        id,
        organizationId: actor.organizationId,
        deletedAt: null,
        ...this.buildActivityVisibilityWhere(visibilityWhere),
      },
    });
    if (!activity) throw new NotFoundError("Activity not found", { activityId: id });
    return toDto(activity);
  }

  async list(
    actor: AuthContext,
    filters: ActivityListFilters = {},
    pagination: ActivityPagination = { page: 1, pageSize: 25 },
  ): Promise<ActivityListResult> {
    assertPermission(actor.role, Permission.ACTIVITIES_READ);
    const visibilityWhere = await getRepVisibilityWhere(this.prisma, actor);
    const page = Math.max(1, Math.trunc(pagination.page));
    const pageSize = clampPageSize(pagination.pageSize, this.maxPageSize);
    const ownerFilter = visibilityWhere.ownerId;
    const where: Prisma.ActivityWhereInput = {
      organizationId: actor.organizationId,
      deletedAt: null,
      ...this.buildActivityVisibilityWhere(visibilityWhere),
      ...(filters.type ? { type: filters.type } : {}),
      ...(filters.leadId
        ? ownerFilter
          ? { leadId: filters.leadId, lead: { ownerId: ownerFilter, deletedAt: null } }
          : { leadId: filters.leadId }
        : {}),
      ...(filters.contactId
        ? ownerFilter
          ? { contactId: filters.contactId, contact: { ownerId: ownerFilter, deletedAt: null } }
          : { contactId: filters.contactId }
        : {}),
      ...(filters.companyId
        ? ownerFilter
          ? { companyId: filters.companyId, company: { ownerId: ownerFilter, deletedAt: null } }
          : { companyId: filters.companyId }
        : {}),
      ...(filters.dealId
        ? ownerFilter
          ? { dealId: filters.dealId, deal: { ownerId: ownerFilter, deletedAt: null } }
          : { dealId: filters.dealId }
        : {}),
      ...(filters.actorId ? { actorId: filters.actorId } : {}),
    };
    const [totalCount, records] = await Promise.all([
      this.prisma.activity.count({ where }),
      this.prisma.activity.findMany({
        where,
        orderBy: [{ occurredAt: "desc" }, { id: "desc" }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);
    return {
      items: records.map(toDto),
      totalCount,
      page,
      pageSize,
      totalPages: totalCount === 0 ? 0 : Math.ceil(totalCount / pageSize),
    };
  }

  async update(
    actor: AuthContext,
    id: string,
    input: UpdateActivityInput,
    meta: RequestMeta = {},
  ): Promise<ActivityDto> {
    assertPermission(actor.role, Permission.ACTIVITIES_WRITE);
    return this.prisma.$transaction(async (tx) => {
      const current = await this.requireActivity(tx, actor, id);
      await this.assertLinks(tx, actor, {
        leadId: input.leadId === undefined ? current.leadId : input.leadId,
        contactId: input.contactId === undefined ? current.contactId : input.contactId,
        companyId: input.companyId === undefined ? current.companyId : input.companyId,
        dealId: input.dealId === undefined ? current.dealId : input.dealId,
      });
      const data: Prisma.ActivityUpdateManyMutationInput & {
        leadId?: string | null;
        contactId?: string | null;
        companyId?: string | null;
        dealId?: string | null;
      } = {};
      if (input.type !== undefined) data.type = input.type;
      if (input.subject !== undefined) data.subject = input.subject;
      if (input.body !== undefined) data.body = input.body;
      if (input.occurredAt !== undefined) data.occurredAt = input.occurredAt;
      if (input.dueAt !== undefined) data.dueAt = input.dueAt;
      if (input.completedAt !== undefined) data.completedAt = input.completedAt;
      if (input.leadId !== undefined) data.leadId = input.leadId;
      if (input.contactId !== undefined) data.contactId = input.contactId;
      if (input.companyId !== undefined) data.companyId = input.companyId;
      if (input.dealId !== undefined) data.dealId = input.dealId;
      const result = await tx.activity.updateMany({
        where: { id, organizationId: actor.organizationId, deletedAt: null },
        data,
      });
      if (result.count !== 1) throw new NotFoundError("Activity not found", { activityId: id });
      const updated = await this.requireActivity(tx, actor, id);
      const dto = toDto(updated);
      await this.auditLog.record(tx, {
        organizationId: actor.organizationId,
        actorId: actor.userId,
        actorRole: actor.role,
        action: "ACTIVITY_UPDATED",
        entityType: "ACTIVITY",
        entityId: id,
        beforeJson: auditJson(toDto(current)),
        afterJson: auditJson(dto),
        ...meta,
      });
      return dto;
    });
  }

  async markComplete(actor: AuthContext, id: string, meta: RequestMeta = {}): Promise<ActivityDto> {
    assertPermission(actor.role, Permission.ACTIVITIES_WRITE);
    return this.prisma.$transaction(async (tx) => {
      const current = await this.requireActivity(tx, actor, id);
      const completedAt = new Date();
      const result = await tx.activity.updateMany({
        where: { id, organizationId: actor.organizationId, deletedAt: null, completedAt: null },
        data: { completedAt },
      });
      if (result.count !== 1) {
        throw new ConflictError("Activity is already complete or has changed", { activityId: id });
      }
      const updated = await this.requireActivity(tx, actor, id);
      const dto = toDto(updated);
      await this.auditLog.record(tx, {
        organizationId: actor.organizationId,
        actorId: actor.userId,
        actorRole: actor.role,
        action: "ACTIVITY_COMPLETED",
        entityType: "ACTIVITY",
        entityId: id,
        beforeJson: auditJson(toDto(current)),
        afterJson: auditJson(dto),
        ...meta,
      });
      return dto;
    });
  }

  async softDelete(
    actor: AuthContext,
    id: string,
    meta: RequestMeta = {},
  ): Promise<ActivityDeleteResult> {
    assertPermission(actor.role, Permission.ACTIVITIES_DELETE);
    return this.prisma.$transaction(async (tx) => {
      const current = await this.requireActivity(tx, actor, id);
      const deletedAt = new Date();
      const result = await tx.activity.updateMany({
        where: { id, organizationId: actor.organizationId, deletedAt: null },
        data: { deletedAt, deletedById: actor.userId },
      });
      if (result.count !== 1) throw new NotFoundError("Activity not found", { activityId: id });
      await this.auditLog.record(tx, {
        organizationId: actor.organizationId,
        actorId: actor.userId,
        actorRole: actor.role,
        action: "ACTIVITY_SOFT_DELETED",
        entityType: "ACTIVITY",
        entityId: id,
        beforeJson: auditJson(toDto(current)),
        afterJson: { deletedAt: deletedAt.toISOString() },
        ...meta,
      });
      return { id, deletedAt };
    });
  }
}
