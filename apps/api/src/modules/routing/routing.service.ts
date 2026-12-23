import {
  BadRequestError,
  NotFoundError,
  Permission,
  assertPermission,
  type LeadSource,
} from "@bizpilot/shared";
import { Prisma, type BizPilotPrismaClient, type RoutingRule } from "@bizpilot/database";
import type { AuthContext } from "../../types/express.d.js";
import type { AuditLogService } from "../audit-recycle/audit-log.service.js";
import type { RequestMeta } from "../common/request-meta.js";
import type { NotificationDto } from "../notifications/notification.interface.js";
import type { NotificationService } from "../notifications/notification.service.js";
import type {
  AssignLeadResult,
  RoutingMatchConditions,
  RoutingRuleDto,
  UpsertRoutingRuleInput,
} from "./routing.interface.js";

function toDto(record: RoutingRule): RoutingRuleDto {
  const matchConditions =
    record.matchConditionsJson &&
    typeof record.matchConditionsJson === "object" &&
    !Array.isArray(record.matchConditionsJson)
      ? (record.matchConditionsJson as RoutingMatchConditions)
      : null;

  const eligibleUsers = Array.isArray(record.eligibleUserIdsJson)
    ? record.eligibleUserIdsJson.map((entry) => String(entry))
    : [];

  return {
    id: record.id,
    organizationId: record.organizationId,
    name: record.name,
    isActive: record.isActive,
    priority: record.priority,
    strategy: record.strategy,
    matchConditionsJson: matchConditions,
    eligibleUserIdsJson: eligibleUsers,
    lastAssignedIndex: record.lastAssignedIndex,
    lastAssignedUserId: record.lastAssignedUserId,
    respectMaxActiveLeads: record.respectMaxActiveLeads,
    fallbackManagerId: record.fallbackManagerId,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

function matchesLeadSource(conditions: RoutingMatchConditions | null, source: LeadSource): boolean {
  if (!conditions?.sources || conditions.sources.length === 0) {
    return true;
  }
  return conditions.sources.includes(source);
}

export class RoutingService {
  constructor(
    private readonly prisma: BizPilotPrismaClient,
    private readonly auditLog: AuditLogService,
    private readonly notificationService: NotificationService,
  ) {}

  async listRules(actor: AuthContext): Promise<RoutingRuleDto[]> {
    assertPermission(actor.role, Permission.ROUTING_READ);
    const rules = await this.prisma.routingRule.findMany({
      where: { organizationId: actor.organizationId },
      orderBy: [{ priority: "asc" }, { createdAt: "asc" }],
    });
    return rules.map(toDto);
  }

  async upsertRule(
    actor: AuthContext,
    input: UpsertRoutingRuleInput,
    meta: RequestMeta = {},
  ): Promise<RoutingRuleDto> {
    assertPermission(actor.role, Permission.ROUTING_MANAGE);

    return this.prisma.$transaction(async (tx) => {
      const users = await tx.user.findMany({
        where: {
          organizationId: actor.organizationId,
          id: { in: input.eligibleUserIdsJson },
          status: "ACTIVE",
        },
        select: { id: true },
      });
      if (users.length !== input.eligibleUserIdsJson.length) {
        throw new BadRequestError("All eligible users must be active members of the organization");
      }

      if (input.fallbackManagerId) {
        const manager = await tx.user.findFirst({
          where: {
            id: input.fallbackManagerId,
            organizationId: actor.organizationId,
            status: "ACTIVE",
            role: { in: ["ADMIN", "MANAGER"] },
          },
          select: { id: true },
        });
        if (!manager) {
          throw new NotFoundError("Fallback manager not found or not an active Manager/Admin", {
            fallbackManagerId: input.fallbackManagerId,
          });
        }
      }

      const matchConditionsValue =
        input.matchConditionsJson === undefined || input.matchConditionsJson === null
          ? Prisma.DbNull
          : (input.matchConditionsJson as Prisma.InputJsonValue);

      let saved: RoutingRule;
      if (input.id) {
        const existing = await tx.routingRule.findFirst({
          where: { id: input.id, organizationId: actor.organizationId },
        });
        if (!existing) {
          throw new NotFoundError("Routing rule not found", { id: input.id });
        }
        saved = await tx.routingRule.update({
          where: { id: existing.id },
          data: {
            name: input.name,
            isActive: input.isActive ?? existing.isActive,
            priority: input.priority ?? existing.priority,
            strategy: input.strategy,
            matchConditionsJson: matchConditionsValue,
            eligibleUserIdsJson: input.eligibleUserIdsJson as Prisma.InputJsonValue,
            respectMaxActiveLeads: input.respectMaxActiveLeads ?? existing.respectMaxActiveLeads,
            fallbackManagerId: input.fallbackManagerId ?? null,
          },
        });
        await this.auditLog.record(tx, {
          organizationId: actor.organizationId,
          actorId: actor.userId,
          actorRole: actor.role,
          action: "ROUTING_RULE_UPDATED",
          entityType: "ROUTING_RULE",
          entityId: saved.id,
          beforeJson: toDto(existing) as unknown as Record<string, unknown>,
          afterJson: toDto(saved) as unknown as Record<string, unknown>,
          ...meta,
        });
      } else {
        saved = await tx.routingRule.create({
          data: {
            organizationId: actor.organizationId,
            name: input.name,
            isActive: input.isActive ?? true,
            priority: input.priority ?? 100,
            strategy: input.strategy,
            matchConditionsJson: matchConditionsValue,
            eligibleUserIdsJson: input.eligibleUserIdsJson as Prisma.InputJsonValue,
            respectMaxActiveLeads: input.respectMaxActiveLeads ?? true,
            fallbackManagerId: input.fallbackManagerId ?? null,
          },
        });
        await this.auditLog.record(tx, {
          organizationId: actor.organizationId,
          actorId: actor.userId,
          actorRole: actor.role,
          action: "ROUTING_RULE_CREATED",
          entityType: "ROUTING_RULE",
          entityId: saved.id,
          afterJson: toDto(saved) as unknown as Record<string, unknown>,
          ...meta,
        });
      }

      return toDto(saved);
    });
  }

  async toggleMyAvailability(actor: AuthContext, isAvailable: boolean, meta: RequestMeta = {}) {
    return this.prisma.$transaction(async (tx) => {
      const current = await tx.user.findFirst({
        where: { id: actor.userId, organizationId: actor.organizationId, status: "ACTIVE" },
      });
      if (!current) {
        throw new NotFoundError("Active user not found");
      }
      const updated = await tx.user.update({
        where: { id: current.id },
        data: { isAvailableForRouting: isAvailable },
      });
      await this.auditLog.record(tx, {
        organizationId: actor.organizationId,
        actorId: actor.userId,
        actorRole: actor.role,
        action: "USER_ROUTING_AVAILABILITY_UPDATED",
        entityType: "USER",
        entityId: updated.id,
        beforeJson: { isAvailableForRouting: current.isAvailableForRouting },
        afterJson: { isAvailableForRouting: updated.isAvailableForRouting },
        ...meta,
      });
      return updated;
    });
  }

  async reassignLeadOwner(
    actor: AuthContext,
    leadId: string,
    newOwnerId: string,
    reason?: string | null,
    meta: RequestMeta = {},
  ) {
    assertPermission(actor.role, Permission.LEADS_REASSIGN);

    const txResult = await this.prisma.$transaction(async (tx) => {
      const lead = await tx.lead.findFirst({
        where: { id: leadId, organizationId: actor.organizationId, deletedAt: null },
      });
      if (!lead) {
        throw new NotFoundError("Lead not found", { leadId });
      }
      const newOwner = await tx.user.findFirst({
        where: { id: newOwnerId, organizationId: actor.organizationId, status: "ACTIVE" },
      });
      if (!newOwner) {
        throw new NotFoundError("Target owner not found in organization", { newOwnerId });
      }

      if (lead.ownerId === newOwnerId) {
        return { lead, notifications: [] as NotificationDto[] };
      }

      const updated = await tx.lead.update({
        where: { id: lead.id },
        data: {
          ownerId: newOwnerId,
          version: { increment: 1 },
        },
      });

      await tx.leadOwnershipHistory.create({
        data: {
          organizationId: actor.organizationId,
          leadId: lead.id,
          previousOwnerId: lead.ownerId,
          newOwnerId,
          changedById: actor.userId,
          assignmentMode: "MANUAL",
          reason: reason?.trim() || "Manual lead reassignment",
        },
      });

      const leadName = lead.fullName ?? `${lead.firstName} ${lead.lastName}`.trim();
      const notification = await this.notificationService.create(tx, {
        organizationId: actor.organizationId,
        recipientId: newOwnerId,
        actorId: actor.userId,
        type: "LEAD_ASSIGNED",
        title: `Lead assigned: ${leadName}`,
        body: reason?.trim()
          ? `${leadName} was reassigned to you (${reason.trim()}).`
          : `${leadName} was assigned to you.`,
        entityType: "LEAD",
        entityId: lead.id,
        actionUrl: `/leads/${lead.id}`,
      });

      await this.auditLog.record(tx, {
        organizationId: actor.organizationId,
        actorId: actor.userId,
        actorRole: actor.role,
        action: "LEAD_REASSIGNED",
        entityType: "LEAD",
        entityId: lead.id,
        beforeJson: { ownerId: lead.ownerId },
        afterJson: { ownerId: newOwnerId, reason: reason ?? null },
        ...meta,
      });

      return { lead: updated, notifications: [notification] };
    });

    await this.notificationService.emitPostCommit(txResult.notifications);
    return txResult.lead;
  }

  /**
   * Assigns a newly created Lead inside the caller's `$transaction` using `SELECT ... FOR UPDATE`
   * on the matching active `RoutingRule`. Returns created notifications so the caller emits post-commit.
   */
  async assignLeadInTransaction(
    tx: Prisma.TransactionClient,
    params: {
      organizationId: string;
      leadId: string;
      leadName: string;
      source: LeadSource;
      actorId: string | null;
      preferredRuleId?: string | null;
    },
  ): Promise<{ assignment: AssignLeadResult; notifications: NotificationDto[] }> {
    const candidateRules = await tx.routingRule.findMany({
      where: {
        organizationId: params.organizationId,
        isActive: true,
        ...(params.preferredRuleId ? { id: params.preferredRuleId } : {}),
      },
      orderBy: [{ priority: "asc" }, { createdAt: "asc" }],
    });

    const matchedRule = candidateRules.find((rule) => {
      const cond =
        rule.matchConditionsJson && typeof rule.matchConditionsJson === "object"
          ? (rule.matchConditionsJson as RoutingMatchConditions)
          : null;
      return matchesLeadSource(cond, params.source);
    });

    if (!matchedRule) {
      return {
        assignment: {
          assignedUserId: null,
          assignmentMode: "MANUAL",
          ruleId: null,
          fallbackUsed: false,
        },
        notifications: [],
      };
    }

    // Lock the routing rule row to serialize pointer rotation across concurrent arrivals.
    const lockedRows = await tx.$queryRaw<RoutingRule[]>`
      SELECT * FROM "RoutingRule"
      WHERE "id" = ${matchedRule.id}::uuid
        AND "organizationId" = ${params.organizationId}::uuid
      FOR UPDATE
    `;
    const lockedRule = lockedRows[0];
    if (!lockedRule) {
      throw new NotFoundError("Routing rule not found", { id: matchedRule.id });
    }
    const orderedUserIds = Array.isArray(lockedRule.eligibleUserIdsJson)
      ? lockedRule.eligibleUserIdsJson.map((entry) => String(entry))
      : [];

    if (orderedUserIds.length === 0) {
      return this.handleNoEligibleReps(tx, lockedRule, params);
    }

    const activeUsers = await tx.user.findMany({
      where: {
        organizationId: params.organizationId,
        id: { in: orderedUserIds },
        status: "ACTIVE",
        isRoutingEligible: true,
        isAvailableForRouting: true,
      },
      select: { id: true, maxActiveLeads: true },
    });
    const activeById = new Map(activeUsers.map((u) => [u.id, u]));

    const activeCounts = await tx.lead.groupBy({
      by: ["ownerId"],
      where: {
        organizationId: params.organizationId,
        ownerId: { in: activeUsers.map((u) => u.id) },
        deletedAt: null,
        status: { not: "CONVERTED" },
      },
      _count: { _all: true },
    });
    const countByUserId = new Map(activeCounts.map((row) => [row.ownerId ?? "", row._count._all]));

    const isUserEligible = (userId: string): boolean => {
      const user = activeById.get(userId);
      if (!user) return false;
      if (lockedRule.respectMaxActiveLeads && user.maxActiveLeads !== null) {
        const currentCount = countByUserId.get(user.id) ?? 0;
        if (currentCount >= user.maxActiveLeads) {
          return false;
        }
      }
      return true;
    };

    let selectedUserId: string | null = null;
    let selectedIndex = lockedRule.lastAssignedIndex;
    const assignmentMode =
      lockedRule.strategy === "LEAST_ACTIVE_LOAD" ? "WORKLOAD_BALANCE" : "ROUND_ROBIN";

    if (lockedRule.strategy === "ROUND_ROBIN") {
      const total = orderedUserIds.length;
      const startIndex =
        lockedRule.lastAssignedIndex >= 0 ? (lockedRule.lastAssignedIndex + 1) % total : 0;
      for (let offset = 0; offset < total; offset += 1) {
        const idx = (startIndex + offset) % total;
        const candidateId = orderedUserIds[idx];
        if (candidateId && isUserEligible(candidateId)) {
          selectedUserId = candidateId;
          selectedIndex = idx;
          break;
        }
      }
    } else {
      let bestLoad = Number.POSITIVE_INFINITY;
      for (let idx = 0; idx < orderedUserIds.length; idx += 1) {
        const candidateId = orderedUserIds[idx];
        if (!candidateId || !isUserEligible(candidateId)) continue;
        const load = countByUserId.get(candidateId) ?? 0;
        if (load < bestLoad) {
          bestLoad = load;
          selectedUserId = candidateId;
          selectedIndex = idx;
        }
      }
    }

    if (!selectedUserId) {
      return this.handleNoEligibleReps(tx, lockedRule, params);
    }

    await tx.routingRule.update({
      where: { id: lockedRule.id },
      data: {
        lastAssignedIndex: selectedIndex,
        lastAssignedUserId: selectedUserId,
      },
    });

    await tx.lead.update({
      where: { id: params.leadId },
      data: { ownerId: selectedUserId },
    });

    await tx.leadOwnershipHistory.create({
      data: {
        organizationId: params.organizationId,
        leadId: params.leadId,
        previousOwnerId: null,
        newOwnerId: selectedUserId,
        changedById: params.actorId,
        assignmentMode,
        reason: `Auto-assigned via rule "${lockedRule.name}"`,
      },
    });

    const notification = await this.notificationService.create(tx, {
      organizationId: params.organizationId,
      recipientId: selectedUserId,
      actorId: params.actorId,
      type: "LEAD_ASSIGNED",
      title: `New lead assigned: ${params.leadName}`,
      body: `${params.leadName} was routed to you via "${lockedRule.name}".`,
      entityType: "LEAD",
      entityId: params.leadId,
      actionUrl: `/leads/${params.leadId}`,
    });

    return {
      assignment: {
        assignedUserId: selectedUserId,
        assignmentMode,
        ruleId: lockedRule.id,
        fallbackUsed: false,
      },
      notifications: [notification],
    };
  }

  private async handleNoEligibleReps(
    tx: Prisma.TransactionClient,
    rule: RoutingRule,
    params: {
      organizationId: string;
      leadId: string;
      leadName: string;
      actorId: string | null;
    },
  ): Promise<{ assignment: AssignLeadResult; notifications: NotificationDto[] }> {
    let fallbackOwnerId: string | null = null;
    if (rule.fallbackManagerId) {
      const manager = await tx.user.findFirst({
        where: {
          id: rule.fallbackManagerId,
          organizationId: params.organizationId,
          status: "ACTIVE",
        },
        select: { id: true },
      });
      if (manager) {
        fallbackOwnerId = manager.id;
        await tx.lead.update({
          where: { id: params.leadId },
          data: { ownerId: fallbackOwnerId },
        });
        await tx.leadOwnershipHistory.create({
          data: {
            organizationId: params.organizationId,
            leadId: params.leadId,
            previousOwnerId: null,
            newOwnerId: fallbackOwnerId,
            changedById: params.actorId,
            assignmentMode: "ROUND_ROBIN",
            reason: `Fallback manager assigned via rule "${rule.name}" (no eligible reps)`,
          },
        });
      }
    }

    const managers = await tx.user.findMany({
      where: {
        organizationId: params.organizationId,
        status: "ACTIVE",
        role: { in: ["ADMIN", "MANAGER"] },
      },
      select: { id: true },
    });

    const notifications: NotificationDto[] = [];
    for (const mgr of managers) {
      const notif = await this.notificationService.create(tx, {
        organizationId: params.organizationId,
        recipientId: mgr.id,
        actorId: params.actorId,
        type: "ROUTING_ATTENTION",
        title: `Routing attention needed: ${params.leadName}`,
        body: fallbackOwnerId
          ? `No eligible reps in "${rule.name}". Assigned to fallback manager.`
          : `No eligible reps in "${rule.name}". Lead left unassigned.`,
        entityType: "LEAD",
        entityId: params.leadId,
        actionUrl: `/leads/${params.leadId}`,
      });
      notifications.push(notif);
    }

    return {
      assignment: {
        assignedUserId: fallbackOwnerId,
        assignmentMode: "ROUND_ROBIN",
        ruleId: rule.id,
        fallbackUsed: true,
      },
      notifications,
    };
  }
}
