import {
  BadRequestError,
  NotFoundError,
  Permission,
  VersionConflictError,
  assertPermission,
  clampPageSize,
  orgDealRoom,
  orgPipelineRoom,
} from "@bizpilot/shared";
import type { BizPilotPrismaClient, Prisma, Task } from "@bizpilot/database";
import type { RealtimeEventBus } from "../../realtime/event-bus.js";
import type { AuthContext } from "../../types/express.d.js";
import type { AuditLogService } from "../audit-recycle/audit-log.service.js";
import type { DbExecutor, RequestMeta } from "../common/request-meta.js";
import type {
  CreateTaskInput,
  TaskDeleteResult,
  TaskDto,
  TaskListFilter,
  TaskListResult,
  UpdateTaskInput,
} from "./task.interface.js";

function toDto(record: Task): TaskDto {
  return {
    id: record.id,
    organizationId: record.organizationId,
    title: record.title,
    description: record.description,
    type: record.type,
    priority: record.priority,
    status: record.status,
    dueAt: record.dueAt,
    reminderMinutesBefore: record.reminderMinutesBefore,
    reminderSentAt: record.reminderSentAt,
    overdueAlertSentAt: record.overdueAlertSentAt,
    assigneeId: record.assigneeId,
    createdById: record.createdById,
    leadId: record.leadId,
    contactId: record.contactId,
    companyId: record.companyId,
    dealId: record.dealId,
    completedAt: record.completedAt,
    version: record.version,
    deletedAt: record.deletedAt,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

function auditJson(record: TaskDto): Record<string, unknown> {
  return {
    ...record,
    dueAt: record.dueAt.toISOString(),
    reminderSentAt: record.reminderSentAt?.toISOString() ?? null,
    overdueAlertSentAt: record.overdueAlertSentAt?.toISOString() ?? null,
    completedAt: record.completedAt?.toISOString() ?? null,
    deletedAt: record.deletedAt?.toISOString() ?? null,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
  };
}

/**
 * Computes UTC [startOfToday, endOfToday] for a given IANA timezone.
 */
export function getDayBoundsInTimezone(
  now: Date,
  timeZone: string,
): {
  startUtc: Date;
  endUtc: Date;
} {
  try {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(now);

    const year = Number(parts.find((p) => p.type === "year")?.value ?? now.getUTCFullYear());
    const month = Number(parts.find((p) => p.type === "month")?.value ?? now.getUTCMonth() + 1);
    const day = Number(parts.find((p) => p.type === "day")?.value ?? now.getUTCDate());

    // Determine offset at UTC noon of that calendar day to convert local midnight to UTC
    const approxNoon = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
    const tzString = approxNoon.toLocaleString("en-US", { timeZone });
    const utcString = approxNoon.toLocaleString("en-US", { timeZone: "UTC" });
    const offsetMs = new Date(tzString).getTime() - new Date(utcString).getTime();

    const startUtc = new Date(Date.UTC(year, month - 1, day, 0, 0, 0, 0) - offsetMs);
    const endUtc = new Date(Date.UTC(year, month - 1, day, 23, 59, 59, 999) - offsetMs);
    return { startUtc, endUtc };
  } catch {
    const startUtc = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 0, 0, 0, 0),
    );
    const endUtc = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 23, 59, 59, 999),
    );
    return { startUtc, endUtc };
  }
}

export class TaskService {
  constructor(
    private readonly prisma: BizPilotPrismaClient,
    private readonly auditLog: AuditLogService,
    private readonly maxPageSize: number,
    private readonly eventBus?: RealtimeEventBus,
  ) {}

  private async getTaskVisibilityAssigneeId(
    tx: DbExecutor,
    actor: AuthContext,
  ): Promise<string | undefined> {
    if (actor.role !== "REP") return undefined;
    const settings = await tx.organizationSettings.findUnique({
      where: { organizationId: actor.organizationId },
      select: { repVisibilityScope: true },
    });
    return settings?.repVisibilityScope === "OWN_ASSIGNED" ? actor.userId : undefined;
  }

  private async assertAssignee(
    tx: DbExecutor,
    organizationId: string,
    assigneeId: string,
  ): Promise<void> {
    const user = await tx.user.findFirst({
      where: { id: assigneeId, organizationId, status: "ACTIVE" },
      select: { id: true },
    });
    if (!user) {
      throw new NotFoundError("Task assignee not found in organization", { assigneeId });
    }
  }

  private async assertLinks(
    tx: DbExecutor,
    organizationId: string,
    links: {
      leadId?: string | null;
      contactId?: string | null;
      companyId?: string | null;
      dealId?: string | null;
    },
  ): Promise<{
    leadId: string | null;
    contactId: string | null;
    companyId: string | null;
    dealId: string | null;
  }> {
    let companyId = links.companyId ?? null;
    let contactId = links.contactId ?? null;
    const leadId = links.leadId ?? null;
    const dealId = links.dealId ?? null;

    if (leadId) {
      const lead = await tx.lead.findFirst({
        where: { id: leadId, organizationId, deletedAt: null },
        select: { id: true },
      });
      if (!lead) throw new NotFoundError("Lead not found in organization", { leadId });
    }
    if (contactId) {
      const contact = await tx.contact.findFirst({
        where: { id: contactId, organizationId, deletedAt: null },
        select: { id: true, companyId: true },
      });
      if (!contact) throw new NotFoundError("Contact not found in organization", { contactId });
      if (!companyId && contact.companyId) {
        companyId = contact.companyId;
      }
    }
    if (companyId) {
      const company = await tx.company.findFirst({
        where: { id: companyId, organizationId, deletedAt: null },
        select: { id: true },
      });
      if (!company) throw new NotFoundError("Company not found in organization", { companyId });
    }
    if (dealId) {
      const deal = await tx.deal.findFirst({
        where: { id: dealId, organizationId, deletedAt: null },
        select: { id: true, companyId: true, contactId: true },
      });
      if (!deal) throw new NotFoundError("Deal not found in organization", { dealId });
      if (!companyId && deal.companyId) companyId = deal.companyId;
      if (!contactId && deal.contactId) contactId = deal.contactId;
    }

    return { leadId, contactId, companyId, dealId };
  }

  private async requireTask(tx: DbExecutor, actor: AuthContext, id: string): Promise<Task> {
    const scopedAssigneeId = await this.getTaskVisibilityAssigneeId(tx, actor);
    const task = await tx.task.findFirst({
      where: {
        id,
        organizationId: actor.organizationId,
        deletedAt: null,
        ...(scopedAssigneeId ? { assigneeId: scopedAssigneeId } : {}),
      },
    });
    if (!task) throw new NotFoundError("Task not found", { taskId: id });
    return task;
  }

  async create(
    actor: AuthContext,
    input: CreateTaskInput,
    meta: RequestMeta = {},
  ): Promise<TaskDto> {
    assertPermission(actor.role, Permission.TASKS_WRITE);

    return this.prisma.$transaction(async (tx) => {
      const assigneeId = input.assigneeId ?? actor.userId;
      await this.assertAssignee(tx, actor.organizationId, assigneeId);
      const links = await this.assertLinks(tx, actor.organizationId, input);

      const created = await tx.task.create({
        data: {
          organizationId: actor.organizationId,
          title: input.title,
          description: input.description ?? null,
          type: input.type,
          priority: input.priority ?? "MEDIUM",
          status: "PENDING",
          dueAt: input.dueAt,
          reminderMinutesBefore: input.reminderMinutesBefore ?? null,
          assigneeId,
          createdById: actor.userId,
          leadId: links.leadId,
          contactId: links.contactId,
          companyId: links.companyId,
          dealId: links.dealId,
        },
      });

      const dto = toDto(created);
      await this.auditLog.record(tx, {
        organizationId: actor.organizationId,
        actorId: actor.userId,
        actorRole: actor.role,
        action: "TASK_CREATED",
        entityType: "TASK",
        entityId: created.id,
        afterJson: auditJson(dto),
        ...meta,
      });

      return dto;
    });
  }

  async getById(actor: AuthContext, id: string): Promise<TaskDto> {
    assertPermission(actor.role, Permission.TASKS_READ);
    const task = await this.requireTask(this.prisma, actor, id);
    return toDto(task);
  }

  async list(
    actor: AuthContext,
    filter: TaskListFilter = {},
    pagination: { page?: number; pageSize?: number } = {},
  ): Promise<TaskListResult> {
    assertPermission(actor.role, Permission.TASKS_READ);
    const scopedAssigneeId = await this.getTaskVisibilityAssigneeId(this.prisma, actor);
    const settings = await this.prisma.organizationSettings.findUnique({
      where: { organizationId: actor.organizationId },
      select: { timezone: true },
    });

    const page = Math.max(1, Math.trunc(pagination.page ?? 1));
    const pageSize = clampPageSize(pagination.pageSize ?? 25, this.maxPageSize);
    const now = new Date();
    const { startUtc, endUtc } = getDayBoundsInTimezone(now, settings?.timezone ?? "UTC");

    const where: Prisma.TaskWhereInput = {
      organizationId: actor.organizationId,
      deletedAt: null,
      ...(scopedAssigneeId
        ? { assigneeId: scopedAssigneeId }
        : filter.assigneeId
          ? { assigneeId: filter.assigneeId }
          : {}),
      ...(filter.search ? { title: { contains: filter.search, mode: "insensitive" } } : {}),
    };

    if (filter.entityType && filter.entityId) {
      if (filter.entityType === "LEAD") where.leadId = filter.entityId;
      else if (filter.entityType === "CONTACT") where.contactId = filter.entityId;
      else if (filter.entityType === "COMPANY") where.companyId = filter.entityId;
      else if (filter.entityType === "DEAL") where.dealId = filter.entityId;
    }

    if (filter.bucket === "OVERDUE") {
      where.status = { in: ["PENDING", "IN_PROGRESS"] };
      where.dueAt = { lt: now };
    } else if (filter.bucket === "DUE_TODAY") {
      where.status = { in: ["PENDING", "IN_PROGRESS"] };
      where.dueAt = { gte: now > startUtc ? now : startUtc, lte: endUtc };
    } else if (filter.bucket === "UPCOMING") {
      where.status = { in: ["PENDING", "IN_PROGRESS"] };
      where.dueAt = { gt: endUtc };
    } else if (filter.bucket === "COMPLETED") {
      where.status = "COMPLETED";
    }

    const [totalCount, rows] = await Promise.all([
      this.prisma.task.count({ where }),
      this.prisma.task.findMany({
        where,
        orderBy:
          filter.bucket === "COMPLETED"
            ? [{ completedAt: "desc" }, { id: "desc" }]
            : [{ dueAt: "asc" }, { priority: "desc" }, { id: "asc" }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);

    return {
      items: rows.map(toDto),
      totalCount,
      page,
      pageSize,
      totalPages: totalCount === 0 ? 0 : Math.ceil(totalCount / pageSize),
    };
  }

  async update(
    actor: AuthContext,
    id: string,
    input: UpdateTaskInput,
    meta: RequestMeta = {},
  ): Promise<TaskDto> {
    assertPermission(actor.role, Permission.TASKS_WRITE);

    return this.prisma.$transaction(async (tx) => {
      const current = await this.requireTask(tx, actor, id);
      if (current.version !== input.version) {
        throw new VersionConflictError(input.version, current.version);
      }

      if (input.assigneeId !== undefined) {
        await this.assertAssignee(tx, actor.organizationId, input.assigneeId);
      }

      const links = await this.assertLinks(tx, actor.organizationId, {
        leadId: input.leadId !== undefined ? input.leadId : current.leadId,
        contactId: input.contactId !== undefined ? input.contactId : current.contactId,
        companyId: input.companyId !== undefined ? input.companyId : current.companyId,
        dealId: input.dealId !== undefined ? input.dealId : current.dealId,
      });

      const dueAtChanged =
        input.dueAt !== undefined && input.dueAt.getTime() !== current.dueAt.getTime();
      const completedAt =
        input.status === "COMPLETED"
          ? (current.completedAt ?? new Date())
          : input.status !== undefined
            ? null
            : current.completedAt;

      const result = await tx.task.updateMany({
        where: {
          id: current.id,
          organizationId: actor.organizationId,
          deletedAt: null,
          version: input.version,
        },
        data: {
          ...(input.title !== undefined ? { title: input.title } : {}),
          ...(input.description !== undefined ? { description: input.description } : {}),
          ...(input.type !== undefined ? { type: input.type } : {}),
          ...(input.priority !== undefined ? { priority: input.priority } : {}),
          ...(input.status !== undefined ? { status: input.status, completedAt } : {}),
          ...(input.dueAt !== undefined ? { dueAt: input.dueAt } : {}),
          ...(dueAtChanged ? { reminderSentAt: null, overdueAlertSentAt: null } : {}),
          ...(input.reminderMinutesBefore !== undefined
            ? { reminderMinutesBefore: input.reminderMinutesBefore }
            : {}),
          ...(input.assigneeId !== undefined ? { assigneeId: input.assigneeId } : {}),
          leadId: links.leadId,
          contactId: links.contactId,
          companyId: links.companyId,
          dealId: links.dealId,
          version: { increment: 1 },
        },
      });
      if (result.count !== 1) {
        throw new VersionConflictError(input.version, current.version);
      }

      const updated = await this.requireTask(tx, actor, id);
      const dto = toDto(updated);
      await this.auditLog.record(tx, {
        organizationId: actor.organizationId,
        actorId: actor.userId,
        actorRole: actor.role,
        action: "TASK_UPDATED",
        entityType: "TASK",
        entityId: id,
        beforeJson: auditJson(toDto(current)),
        afterJson: auditJson(dto),
        ...meta,
      });

      return dto;
    });
  }

  async complete(
    actor: AuthContext,
    id: string,
    completionNote?: string | null,
    meta: RequestMeta = {},
  ): Promise<TaskDto> {
    assertPermission(actor.role, Permission.TASKS_WRITE);

    const txResult = await this.prisma.$transaction(async (tx) => {
      const current = await this.requireTask(tx, actor, id);
      if (current.status === "COMPLETED") {
        throw new BadRequestError("Task is already completed", { taskId: id });
      }

      const now = new Date();
      const updated = await tx.task.update({
        where: { id: current.id },
        data: {
          status: "COMPLETED",
          completedAt: now,
          version: { increment: 1 },
        },
      });

      if (current.leadId || current.contactId || current.companyId || current.dealId) {
        await tx.activity.create({
          data: {
            organizationId: actor.organizationId,
            type: "TASK_COMPLETED",
            subject: `Completed ${current.type.toLowerCase()} task: ${current.title}`,
            body: completionNote?.trim() || current.description || null,
            occurredAt: now,
            completedAt: now,
            actorId: actor.userId,
            authorId: actor.userId,
            leadId: current.leadId,
            contactId: current.contactId,
            companyId: current.companyId,
            dealId: current.dealId,
          },
        });
      }

      if (current.leadId) {
        await tx.lead.updateMany({
          where: { id: current.leadId, organizationId: actor.organizationId, deletedAt: null },
          data: { lastActivityAt: now },
        });
      }
      if (current.contactId) {
        await tx.contact.updateMany({
          where: { id: current.contactId, organizationId: actor.organizationId, deletedAt: null },
          data: { lastActivityAt: now },
        });
      }
      if (current.companyId) {
        await tx.company.updateMany({
          where: { id: current.companyId, organizationId: actor.organizationId, deletedAt: null },
          data: { lastActivityAt: now },
        });
      }
      let clearedRiskDealId: string | null = null;
      if (current.dealId) {
        const cleared = await tx.deal.updateMany({
          where: {
            id: current.dealId,
            organizationId: actor.organizationId,
            deletedAt: null,
            OR: [{ isAtRisk: true }, { riskAlertSentAt: { not: null } }],
          },
          data: {
            lastActivityAt: now,
            isAtRisk: false,
            atRiskReason: null,
            atRiskSince: null,
            riskAlertSentAt: null,
          },
        });
        if (cleared.count > 0) {
          clearedRiskDealId = current.dealId;
        }
        await tx.deal.updateMany({
          where: { id: current.dealId, organizationId: actor.organizationId, deletedAt: null },
          data: { lastActivityAt: now },
        });
      }

      const dto = toDto(updated);
      await this.auditLog.record(tx, {
        organizationId: actor.organizationId,
        actorId: actor.userId,
        actorRole: actor.role,
        action: "TASK_COMPLETED",
        entityType: "TASK",
        entityId: id,
        beforeJson: auditJson(toDto(current)),
        afterJson: { ...auditJson(dto), completionNote: completionNote ?? null },
        ...meta,
      });

      return { dto, clearedRiskDealId };
    });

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

  async softDelete(
    actor: AuthContext,
    id: string,
    version: number,
    meta: RequestMeta = {},
  ): Promise<TaskDeleteResult> {
    assertPermission(actor.role, Permission.TASKS_DELETE);

    return this.prisma.$transaction(async (tx) => {
      const current = await this.requireTask(tx, actor, id);
      if (current.version !== version) {
        throw new VersionConflictError(version, current.version);
      }

      const deletedAt = new Date();
      const result = await tx.task.updateMany({
        where: {
          id,
          organizationId: actor.organizationId,
          deletedAt: null,
          version,
        },
        data: { deletedAt, deletedById: actor.userId, version: { increment: 1 } },
      });
      if (result.count !== 1) {
        throw new VersionConflictError(version, current.version);
      }

      const deleted = { id, deletedAt, version: version + 1 };
      await this.auditLog.record(tx, {
        organizationId: actor.organizationId,
        actorId: actor.userId,
        actorRole: actor.role,
        action: "TASK_SOFT_DELETED",
        entityType: "TASK",
        entityId: id,
        beforeJson: auditJson(toDto(current)),
        afterJson: { deletedAt: deletedAt.toISOString(), version: version + 1 },
        ...meta,
      });

      return deleted;
    });
  }
}
