import { Prisma } from "@bizpilot/database";
import { roundMoney } from "@bizpilot/shared";
import type { PortfolioReassignmentRegistry } from "./portfolio-reassignment.registry.js";
import type { StageDealMigrationRegistry } from "./stage-deal-migration.registry.js";

/**
 * Registers Phase 2 Lead and open-Deal portfolio reassignment handlers executed
 * atomically inside `UserManagementService.deactivateUser`'s `$transaction`.
 */
export function registerPhase2PortfolioHandlers(registry: PortfolioReassignmentRegistry): void {
  registry.registerHandler(
    "leads",
    async ({ tx, organizationId, fromUserId, toUserId, actorId }) => {
      const leads = await tx.lead.findMany({
        where: {
          organizationId,
          ownerId: fromUserId,
          deletedAt: null,
          status: { not: "CONVERTED" },
        },
        orderBy: { id: "asc" },
        select: { id: true },
      });
      if (leads.length === 0) {
        return { reassignedCount: 0 };
      }

      const leadIds = leads.map((lead) => lead.id);
      const updated = await tx.lead.updateMany({
        where: {
          id: { in: leadIds },
          organizationId,
          ownerId: fromUserId,
          deletedAt: null,
          status: { not: "CONVERTED" },
        },
        data: {
          ownerId: toUserId,
          version: { increment: 1 },
        },
      });

      await tx.leadOwnershipHistory.createMany({
        data: leadIds.map((leadId) => ({
          organizationId,
          leadId,
          previousOwnerId: fromUserId,
          newOwnerId: toUserId,
          changedById: actorId,
          assignmentMode: "REASSIGN_ON_DEACTIVATE",
          reason: "User deactivated; portfolio reassigned",
        })),
      });

      return { reassignedCount: updated.count };
    },
  );

  registry.registerHandler("deals", async ({ tx, organizationId, fromUserId, toUserId }) => {
    const deals = await tx.deal.findMany({
      where: {
        organizationId,
        ownerId: fromUserId,
        deletedAt: null,
        status: "OPEN",
      },
      orderBy: { id: "asc" },
      select: { id: true },
    });
    if (deals.length === 0) {
      return { reassignedCount: 0 };
    }

    const updated = await tx.deal.updateMany({
      where: {
        id: { in: deals.map((deal) => deal.id) },
        organizationId,
        ownerId: fromUserId,
        deletedAt: null,
        status: "OPEN",
      },
      data: {
        ownerId: toUserId,
        version: { increment: 1 },
      },
    });

    return { reassignedCount: updated.count };
  });

  registry.registerHandler("tasks", async ({ tx, organizationId, fromUserId, toUserId }) => {
    const tasks = await tx.task.findMany({
      where: {
        organizationId,
        assigneeId: fromUserId,
        deletedAt: null,
        status: { in: ["PENDING", "IN_PROGRESS"] },
      },
      orderBy: { id: "asc" },
      select: { id: true },
    });
    if (tasks.length === 0) {
      return { reassignedCount: 0 };
    }

    const updated = await tx.task.updateMany({
      where: {
        id: { in: tasks.map((task) => task.id) },
        organizationId,
        assigneeId: fromUserId,
        deletedAt: null,
        status: { in: ["PENDING", "IN_PROGRESS"] },
      },
      data: {
        assigneeId: toUserId,
        version: { increment: 1 },
      },
    });

    return { reassignedCount: updated.count };
  });
}

/**
 * Registers the Phase 2 Deal-table hook used by `PipelineStageService.deactivatePipelineStage`
 * to count active non-deleted Deals and migrate them atomically to a replacement stage.
 */
export function registerPhase2StageMigrationHook(registry: StageDealMigrationRegistry): void {
  registry.setHook({
    async countActiveDealsInStage(tx, organizationId, stageId) {
      return tx.deal.count({
        where: {
          organizationId,
          stageId,
          deletedAt: null,
        },
      });
    },

    async migrateDealsToStage(tx, organizationId, fromStageId, toStageId) {
      const deals = await tx.deal.findMany({
        where: {
          organizationId,
          stageId: fromStageId,
          deletedAt: null,
        },
        orderBy: [{ position: "asc" }, { id: "asc" }],
        select: { id: true, stageEnteredAt: true },
      });
      if (deals.length === 0) {
        return 0;
      }

      const maxTarget = await tx.deal.findFirst({
        where: {
          organizationId,
          stageId: toStageId,
          deletedAt: null,
          position: { not: null },
        },
        orderBy: { position: "desc" },
        select: { position: true },
      });

      let nextPosition = maxTarget?.position ?? new Prisma.Decimal(0);
      const now = new Date();
      const historyRows: Prisma.DealStageHistoryCreateManyInput[] = [];

      for (const deal of deals) {
        nextPosition = nextPosition.add(1000);
        const formattedPosition = new Prisma.Decimal(roundMoney(nextPosition, 8).toFixed(8));
        await tx.deal.update({
          where: { id: deal.id },
          data: {
            stageId: toStageId,
            position: formattedPosition,
            stageEnteredAt: now,
            version: { increment: 1 },
          },
        });

        const durationInPreviousStageSeconds = deal.stageEnteredAt
          ? Math.max(0, Math.floor((now.getTime() - deal.stageEnteredAt.getTime()) / 1000))
          : null;

        historyRows.push({
          organizationId,
          dealId: deal.id,
          fromStageId,
          toStageId,
          movedById: null,
          durationInPreviousStageSeconds,
          note: "Pipeline stage deactivated; deal migrated automatically",
          movedAt: now,
        });
      }

      await tx.dealStageHistory.createMany({ data: historyRows });
      return deals.length;
    },
  });
}
