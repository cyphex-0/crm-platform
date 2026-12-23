import { orgDealRoom, orgPipelineRoom } from "@bizpilot/shared";
import type { BizPilotPrismaClient } from "@bizpilot/database";
import type { Logger } from "pino";
import type { RealtimeEventBus } from "../../realtime/event-bus.js";
import type { NotificationDto } from "../notifications/notification.interface.js";
import type { NotificationService } from "../notifications/notification.service.js";

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export interface StaleDealSweepResult {
  evaluatedCount: number;
  flaggedCount: number;
}

function isDealRiskAlertEnabled(prefs: unknown): boolean {
  if (!prefs || typeof prefs !== "object" || Array.isArray(prefs)) {
    return true;
  }
  const record = prefs as Record<string, unknown>;
  if (record.dealAtRisk === false || record.inApp === false) {
    return false;
  }
  const channels = record.channels;
  if (channels && typeof channels === "object" && !Array.isArray(channels)) {
    if ((channels as Record<string, unknown>).inApp === false) {
      return false;
    }
  }
  return true;
}

export class StaleDealRiskService {
  constructor(
    private readonly prisma: BizPilotPrismaClient,
    private readonly notificationService: NotificationService,
    private readonly eventBus: RealtimeEventBus,
    private readonly logger: Logger,
  ) {}

  async runSweep(now = new Date()): Promise<StaleDealSweepResult> {
    const openDeals = await this.prisma.deal.findMany({
      where: {
        deletedAt: null,
        status: "OPEN",
        riskAlertSentAt: null,
        stage: { isClosed: false },
      },
      include: {
        stage: {
          select: {
            id: true,
            name: true,
            staleDaysOverride: true,
          },
        },
        organization: {
          select: {
            id: true,
            status: true,
            settings: {
              select: {
                staleDealInactivityDays: true,
                staleDealStageDays: true,
              },
            },
          },
        },
      },
      orderBy: [{ updatedAt: "asc" }],
      take: 500,
    });

    let evaluatedCount = 0;
    let flaggedCount = 0;
    const notificationsToEmit: NotificationDto[] = [];
    const riskEvents: Array<{
      organizationId: string;
      dealId: string;
      atRiskReason: string;
    }> = [];

    const managersByOrg = new Map<
      string,
      Array<{ id: string; notificationPrefsJson: unknown }>
    >();

    for (const deal of openDeals) {
      if (deal.organization.status !== "ACTIVE" || !deal.organization.settings) {
        continue;
      }
      evaluatedCount += 1;

      const inactivityThresholdDays = deal.organization.settings.staleDealInactivityDays;
      const stageThresholdDays =
        deal.stage.staleDaysOverride ?? deal.organization.settings.staleDealStageDays;

      const lastTouch = deal.lastActivityAt ?? deal.stageEnteredAt ?? deal.createdAt;
      const stageEntered = deal.stageEnteredAt ?? deal.createdAt;

      const daysInactive = Math.floor((now.getTime() - lastTouch.getTime()) / MS_PER_DAY);
      const daysInStage = Math.floor((now.getTime() - stageEntered.getTime()) / MS_PER_DAY);

      let reason: string | null = null;
      if (daysInactive >= inactivityThresholdDays) {
        reason = `No activity for ${daysInactive} day(s) (threshold: ${inactivityThresholdDays} days)`;
      } else if (daysInStage >= stageThresholdDays) {
        reason = `In ${deal.stage.name} stage for ${daysInStage} day(s) (threshold: ${stageThresholdDays} days)`;
      }

      if (!reason) {
        continue;
      }

      let managers = managersByOrg.get(deal.organizationId);
      if (!managers) {
        managers = await this.prisma.user.findMany({
          where: {
            organizationId: deal.organizationId,
            status: "ACTIVE",
            role: { in: ["ADMIN", "MANAGER"] },
          },
          select: { id: true, notificationPrefsJson: true },
        });
        managersByOrg.set(deal.organizationId, managers);
      }

      const owner = deal.ownerId
        ? await this.prisma.user.findFirst({
            where: { id: deal.ownerId, organizationId: deal.organizationId, status: "ACTIVE" },
            select: { id: true, notificationPrefsJson: true },
          })
        : null;

      const recipients = new Map<string, boolean>();
      if (owner && isDealRiskAlertEnabled(owner.notificationPrefsJson)) {
        recipients.set(owner.id, true);
      }
      for (const mgr of managers) {
        if (isDealRiskAlertEnabled(mgr.notificationPrefsJson)) {
          recipients.set(mgr.id, true);
        }
      }

      const createdNotifications = await this.prisma.$transaction(async (tx) => {
        const stamped = await tx.deal.updateMany({
          where: {
            id: deal.id,
            organizationId: deal.organizationId,
            deletedAt: null,
            status: "OPEN",
            riskAlertSentAt: null,
          },
          data: {
            isAtRisk: true,
            atRiskReason: reason,
            atRiskSince: now,
            riskAlertSentAt: now,
          },
        });

        if (stamped.count !== 1) {
          return null;
        }

        const notifs: NotificationDto[] = [];
        for (const recipientId of recipients.keys()) {
          const n = await this.notificationService.create(tx, {
            organizationId: deal.organizationId,
            recipientId,
            actorId: null,
            type: "DEAL_AT_RISK",
            title: `Deal at risk: ${deal.title}`,
            body: reason,
            entityType: "DEAL",
            entityId: deal.id,
            actionUrl: `/deals/${deal.id}`,
            metadataJson: {
              daysInactive,
              daysInStage,
              stageName: deal.stage.name,
            },
          });
          notifs.push(n);
        }
        return notifs;
      });

      if (createdNotifications !== null) {
        flaggedCount += 1;
        notificationsToEmit.push(...createdNotifications);
        riskEvents.push({
          organizationId: deal.organizationId,
          dealId: deal.id,
          atRiskReason: reason,
        });
      }
    }

    for (const evt of riskEvents) {
      const payload = {
        dealId: evt.dealId,
        isAtRisk: true,
        atRiskReason: evt.atRiskReason,
      };
      this.eventBus.emitToRoom(orgPipelineRoom(evt.organizationId), "deal:risk_updated", {
        organizationId: evt.organizationId,
        actorId: null,
        version: 1,
        payload,
      });
      this.eventBus.emitToRoom(orgDealRoom(evt.organizationId, evt.dealId), "deal:risk_updated", {
        organizationId: evt.organizationId,
        actorId: null,
        version: 1,
        payload,
      });
    }

    if (notificationsToEmit.length > 0) {
      await this.notificationService.emitPostCommit(notificationsToEmit);
    }

    this.logger.debug({ evaluatedCount, flaggedCount }, "Stale deal risk sweep completed");
    return { evaluatedCount, flaggedCount };
  }
}
