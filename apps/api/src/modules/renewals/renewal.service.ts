import {
  BadRequestError,
  NotFoundError,
  Permission,
  VersionConflictError,
  assertPermission,
  escapeHtml,
  orgPipelineRoom,
  roundMoney,
  toDecimal,
} from "@bizpilot/shared";
import { Prisma, type BizPilotPrismaClient, type Company } from "@bizpilot/database";
import type { Logger } from "pino";
import type { EmailOutboxService } from "../../infrastructure/email/outbox.service.js";
import type { RealtimeEventBus } from "../../realtime/event-bus.js";
import type { AuthContext } from "../../types/express.d.js";
import type { AuditLogService } from "../audit-recycle/audit-log.service.js";
import { getRepVisibilityWhere } from "../common/rep-visibility.js";
import type { RequestMeta } from "../common/request-meta.js";
import type { DealDto } from "../deals/deal.interface.js";
import type { NotificationDto } from "../notifications/notification.interface.js";
import type { NotificationService } from "../notifications/notification.service.js";
import type {
  CreateRenewalDealInput,
  UpcomingRenewalsFilter,
  UpdateCompanyLifecycleInput,
} from "./renewal.schema.js";

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export interface UpcomingRenewalDto {
  companyId: string;
  companyName: string;
  lifecycleStatus: Company["lifecycleStatus"];
  contractStartDate: Date | null;
  contractEndDate: Date;
  expectedRenewalAmount: string | null;
  renewalAlertTierSent: string | null;
  daysRemaining: number;
  ownerId: string | null;
  version: number;
}

export interface RenewalAlertSweepResult {
  evaluatedCount: number;
  alertedCount: number;
}

/**
 * Returns the calendar date string `YYYY-MM-DD` for `date` in the given IANA timezone.
 */
function formatDateInTimezone(date: Date, timeZone: string): string {
  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(date);
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

function parseUtcDateOnlyMs(dateOrIso: Date | string): number {
  const iso =
    typeof dateOrIso === "string" ? dateOrIso.slice(0, 10) : dateOrIso.toISOString().slice(0, 10);
  const [y, m, d] = iso.split("-").map(Number);
  return Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1);
}

export function computeDaysRemaining(contractEndDate: Date, now: Date, timeZone: string): number {
  const endMs = parseUtcDateOnlyMs(contractEndDate);
  const todayStr = formatDateInTimezone(now, timeZone);
  const todayMs = parseUtcDateOnlyMs(todayStr);
  return Math.round((endMs - todayMs) / MS_PER_DAY);
}

export function parseRenewalLeadDays(raw: unknown): number[] {
  if (!Array.isArray(raw)) {
    return [30, 14, 7];
  }
  const parsed = raw
    .map((item) => Number(item))
    .filter((n) => Number.isInteger(n) && n > 0 && n <= 365);
  const unique = Array.from(new Set(parsed)).sort((a, b) => a - b);
  return unique.length > 0 ? unique : [30, 14, 7];
}

function isRenewalAlertEnabled(prefs: unknown): boolean {
  if (!prefs || typeof prefs !== "object" || Array.isArray(prefs)) {
    return true;
  }
  const record = prefs as Record<string, unknown>;
  if (record.contractRenewal === false || record.inApp === false) {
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

export class RenewalService {
  constructor(
    private readonly prisma: BizPilotPrismaClient,
    private readonly auditLog: AuditLogService,
    private readonly notificationService: NotificationService,
    private readonly outboxService: EmailOutboxService,
    private readonly eventBus: RealtimeEventBus,
    private readonly webPublicUrl: string,
    private readonly logger: Logger,
  ) {}

  async listUpcomingRenewals(
    actor: AuthContext,
    filter: UpcomingRenewalsFilter,
    now = new Date(),
  ): Promise<UpcomingRenewalDto[]> {
    assertPermission(actor.role, Permission.COMPANIES_READ);
    const visibilityWhere = await getRepVisibilityWhere(this.prisma, actor);

    const settings = await this.prisma.organizationSettings.findUnique({
      where: { organizationId: actor.organizationId },
      select: { timezone: true },
    });
    const timeZone = settings?.timezone ?? "UTC";

    const todayStr = formatDateInTimezone(now, timeZone);
    const todayMs = parseUtcDateOnlyMs(todayStr);
    const horizonDate = new Date(todayMs + filter.withinDays * MS_PER_DAY);
    const lowerBound = filter.includeOverdue ? undefined : new Date(todayMs);

    const companies = await this.prisma.company.findMany({
      where: {
        organizationId: actor.organizationId,
        deletedAt: null,
        lifecycleStatus: "ACTIVE_CUSTOMER",
        contractEndDate: {
          not: null,
          ...(lowerBound ? { gte: lowerBound } : {}),
          lte: horizonDate,
        },
        ...visibilityWhere,
      },
      orderBy: [{ contractEndDate: "asc" }, { name: "asc" }],
      take: Math.min(Math.max(filter.limit, 1), 100),
    });

    return companies.map((company) => ({
      companyId: company.id,
      companyName: company.name,
      lifecycleStatus: company.lifecycleStatus,
      contractStartDate: company.contractStartDate,
      contractEndDate: company.contractEndDate!,
      expectedRenewalAmount: company.expectedRenewalAmount?.toFixed(2) ?? null,
      renewalAlertTierSent: company.renewalAlertTierSent,
      daysRemaining: computeDaysRemaining(company.contractEndDate!, now, timeZone),
      ownerId: company.ownerId,
      version: company.version,
    }));
  }

  async updateCompanyLifecycle(
    actor: AuthContext,
    input: UpdateCompanyLifecycleInput,
    meta: RequestMeta = {},
  ): Promise<Company> {
    assertPermission(actor.role, Permission.RENEWALS_MANAGE);
    assertPermission(actor.role, Permission.COMPANIES_WRITE);

    return this.prisma.$transaction(async (tx) => {
      const visibilityWhere = await getRepVisibilityWhere(tx, actor);
      const current = await tx.company.findFirst({
        where: {
          id: input.companyId,
          organizationId: actor.organizationId,
          deletedAt: null,
          ...visibilityWhere,
        },
      });
      if (!current) {
        throw new NotFoundError("Company not found", { companyId: input.companyId });
      }
      if (current.version !== input.version) {
        throw new VersionConflictError(input.version, current.version);
      }

      if (
        input.contractStartDate &&
        input.contractEndDate &&
        input.contractEndDate.getTime() < input.contractStartDate.getTime()
      ) {
        throw new BadRequestError("Contract end date cannot be earlier than start date");
      }

      const endDateChanged =
        input.contractEndDate !== undefined &&
        (input.contractEndDate?.toISOString().slice(0, 10) ?? null) !==
          (current.contractEndDate?.toISOString().slice(0, 10) ?? null);
      const statusChanged = input.lifecycleStatus !== current.lifecycleStatus;
      const shouldResetAlertTier = endDateChanged || statusChanged;

      const updatedCount = await tx.company.updateMany({
        where: {
          id: current.id,
          organizationId: actor.organizationId,
          deletedAt: null,
          version: input.version,
        },
        data: {
          lifecycleStatus: input.lifecycleStatus,
          ...(input.contractStartDate !== undefined
            ? { contractStartDate: input.contractStartDate }
            : {}),
          ...(input.contractEndDate !== undefined
            ? { contractEndDate: input.contractEndDate }
            : {}),
          ...(input.expectedRenewalAmount !== undefined
            ? {
                expectedRenewalAmount:
                  input.expectedRenewalAmount === null
                    ? null
                    : new Prisma.Decimal(toDecimal(input.expectedRenewalAmount).toFixed(2)),
              }
            : {}),
          ...(shouldResetAlertTier ? { renewalAlertTierSent: null } : {}),
          version: { increment: 1 },
        },
      });
      if (updatedCount.count !== 1) {
        throw new VersionConflictError(input.version, current.version);
      }

      const updated = await tx.company.findUniqueOrThrow({ where: { id: current.id } });

      await this.auditLog.record(tx, {
        organizationId: actor.organizationId,
        actorId: actor.userId,
        actorRole: actor.role,
        action: "COMPANY_LIFECYCLE_UPDATED",
        entityType: "COMPANY",
        entityId: current.id,
        beforeJson: {
          lifecycleStatus: current.lifecycleStatus,
          contractStartDate: current.contractStartDate?.toISOString().slice(0, 10) ?? null,
          contractEndDate: current.contractEndDate?.toISOString().slice(0, 10) ?? null,
          expectedRenewalAmount: current.expectedRenewalAmount?.toFixed(2) ?? null,
          renewalAlertTierSent: current.renewalAlertTierSent,
        },
        afterJson: {
          lifecycleStatus: updated.lifecycleStatus,
          contractStartDate: updated.contractStartDate?.toISOString().slice(0, 10) ?? null,
          contractEndDate: updated.contractEndDate?.toISOString().slice(0, 10) ?? null,
          expectedRenewalAmount: updated.expectedRenewalAmount?.toFixed(2) ?? null,
          renewalAlertTierSent: updated.renewalAlertTierSent,
        },
        ...meta,
      });

      return updated;
    });
  }

  async createRenewalDeal(
    actor: AuthContext,
    input: CreateRenewalDealInput,
    meta: RequestMeta = {},
  ): Promise<DealDto> {
    assertPermission(actor.role, Permission.RENEWALS_MANAGE);
    assertPermission(actor.role, Permission.DEALS_WRITE);

    const createdDeal = await this.prisma.$transaction(async (tx) => {
      const visibilityWhere = await getRepVisibilityWhere(tx, actor);
      const company = await tx.company.findFirst({
        where: {
          id: input.companyId,
          organizationId: actor.organizationId,
          deletedAt: null,
          ...visibilityWhere,
        },
      });
      if (!company) {
        throw new NotFoundError("Company not found", { companyId: input.companyId });
      }

      if (input.sourceDealId) {
        const sourceDeal = await tx.deal.findFirst({
          where: { id: input.sourceDealId, organizationId: actor.organizationId, deletedAt: null },
          select: { id: true },
        });
        if (!sourceDeal) {
          throw new NotFoundError("Source deal not found", { sourceDealId: input.sourceDealId });
        }
      }

      let contactId = input.contactId ?? null;
      if (contactId) {
        const contact = await tx.contact.findFirst({
          where: { id: contactId, organizationId: actor.organizationId, deletedAt: null },
          select: { id: true },
        });
        if (!contact) {
          throw new NotFoundError("Contact not found", { contactId });
        }
      } else {
        const primaryContact = await tx.contact.findFirst({
          where: {
            organizationId: actor.organizationId,
            companyId: company.id,
            deletedAt: null,
          },
          orderBy: [{ isPrimary: "desc" }, { createdAt: "asc" }],
          select: { id: true },
        });
        contactId = primaryContact?.id ?? null;
      }

      const stage = input.stageId
        ? await tx.pipelineStage.findFirst({
            where: {
              id: input.stageId,
              organizationId: actor.organizationId,
              isActive: true,
              isClosed: false,
            },
          })
        : await tx.pipelineStage.findFirst({
            where: {
              organizationId: actor.organizationId,
              isActive: true,
              isClosed: false,
            },
            orderBy: [{ isInitialQualified: "desc" }, { order: "asc" }],
          });
      if (!stage) {
        throw new BadRequestError("No active open pipeline stage available for renewal deal");
      }

      const settings = await tx.organizationSettings.findUnique({
        where: { organizationId: actor.organizationId },
        select: { defaultCurrency: true },
      });
      if (!settings) {
        throw new NotFoundError("Organization settings not found");
      }

      const valueDecimal = toDecimal(input.value);
      if (valueDecimal.isNegative()) {
        throw new BadRequestError("Deal value cannot be negative");
      }

      const currency = (input.currency ?? settings.defaultCurrency).toUpperCase();
      let exchangeRate = new Prisma.Decimal(1);
      if (currency !== settings.defaultCurrency) {
        const rateRow = await tx.organizationCurrencyRate.findUnique({
          where: {
            organizationId_currencyCode: {
              organizationId: actor.organizationId,
              currencyCode: currency,
            },
          },
          select: { rateToBase: true },
        });
        if (!rateRow) {
          throw new BadRequestError(`No exchange rate configured for currency ${currency}`, {
            currency,
            baseCurrency: settings.defaultCurrency,
          });
        }
        exchangeRate = rateRow.rateToBase;
      }

      const baseAmount = roundMoney(valueDecimal.mul(exchangeRate.toString()), 2);

      const maxPos = await tx.deal.findFirst({
        where: {
          organizationId: actor.organizationId,
          stageId: stage.id,
          deletedAt: null,
          position: { not: null },
        },
        orderBy: { position: "desc" },
        select: { position: true },
      });
      const position = new Prisma.Decimal(
        roundMoney((maxPos?.position ?? new Prisma.Decimal(0)).add(1000), 8).toFixed(8),
      );
      const now = new Date();
      const ownerId = input.ownerId ?? company.ownerId ?? actor.userId;

      const deal = await tx.deal.create({
        data: {
          organizationId: actor.organizationId,
          title: input.title,
          value: new Prisma.Decimal(valueDecimal.toFixed(2)),
          amount: new Prisma.Decimal(valueDecimal.toFixed(2)),
          currency,
          exchangeRateToBase: exchangeRate,
          baseAmount: new Prisma.Decimal(baseAmount.toFixed(2)),
          status: "OPEN",
          expectedCloseDate: input.expectedCloseDate ?? company.contractEndDate ?? null,
          stageId: stage.id,
          position,
          stageEnteredAt: now,
          lastActivityAt: now,
          companyId: company.id,
          contactId,
          ownerId,
          sourceDealId: input.sourceDealId ?? null,
        },
      });

      await tx.dealStageHistory.create({
        data: {
          organizationId: actor.organizationId,
          dealId: deal.id,
          fromStageId: null,
          toStageId: stage.id,
          movedById: actor.userId,
          note: input.sourceDealId
            ? `Renewal/upsell deal created from deal ${input.sourceDealId}`
            : `Renewal/upsell deal created for ${company.name}`,
          movedAt: now,
        },
      });

      await tx.activity.create({
        data: {
          organizationId: actor.organizationId,
          type: "SYSTEM",
          subject: `Renewal deal created: ${deal.title}`.slice(0, 200),
          body:
            input.notes ??
            `Created renewal/upsell deal (${currency} ${valueDecimal.toFixed(2)}) linked to ${company.name}.`,
          occurredAt: now,
          actorId: actor.userId,
          authorId: actor.userId,
          companyId: company.id,
          contactId,
          dealId: deal.id,
        },
      });

      await this.auditLog.record(tx, {
        organizationId: actor.organizationId,
        actorId: actor.userId,
        actorRole: actor.role,
        action: "RENEWAL_DEAL_CREATED",
        entityType: "DEAL",
        entityId: deal.id,
        afterJson: {
          companyId: company.id,
          contactId,
          sourceDealId: input.sourceDealId ?? null,
          title: deal.title,
          value: valueDecimal.toFixed(2),
          currency,
          baseAmount: baseAmount.toFixed(2),
        },
        ...meta,
      });

      return {
        id: deal.id,
        organizationId: deal.organizationId,
        title: deal.title,
        value: deal.value.toString(),
        amount: deal.amount?.toString() ?? null,
        currency: deal.currency,
        exchangeRateToBase: deal.exchangeRateToBase?.toString() ?? null,
        baseAmount: deal.baseAmount?.toString() ?? null,
        status: deal.status,
        expectedCloseDate: deal.expectedCloseDate,
        stageId: deal.stageId,
        position: deal.position?.toString() ?? null,
        stageEnteredAt: deal.stageEnteredAt,
        closedAt: deal.closedAt,
        winLossReasonId: deal.winLossReasonId,
        winLossNote: deal.winLossNote,
        lastActivityAt: deal.lastActivityAt,
        isAtRisk: deal.isAtRisk,
        atRiskReason: deal.atRiskReason,
        companyId: deal.companyId,
        contactId: deal.contactId,
        ownerId: deal.ownerId,
        sourceDealId: deal.sourceDealId,
        version: deal.version,
        deletedAt: deal.deletedAt,
        createdAt: deal.createdAt,
        updatedAt: deal.updatedAt,
      } satisfies DealDto & { sourceDealId: string | null };
    });

    this.eventBus.emitToRoom(orgPipelineRoom(actor.organizationId), "deal:created", {
      organizationId: actor.organizationId,
      actorId: actor.userId,
      version: createdDeal.version,
      payload: {
        dealId: createdDeal.id,
        stageId: createdDeal.stageId,
        version: createdDeal.version,
      },
    });

    return createdDeal;
  }

  /**
   * Daily tiered contract renewal sweep. Evaluates `ACTIVE_CUSTOMER` companies against
   * `OrganizationSettings.renewalAlertLeadDaysJson` (e.g., `[30, 14, 7]`) and atomically
   * stamps `renewalAlertTierSent = String(tier)` so each tier fires at most once.
   */
  async runRenewalAlertsSweep(now = new Date()): Promise<RenewalAlertSweepResult> {
    const companies = await this.prisma.company.findMany({
      where: {
        deletedAt: null,
        lifecycleStatus: "ACTIVE_CUSTOMER",
        contractEndDate: { not: null },
        organization: { status: "ACTIVE" },
      },
      include: {
        organization: {
          select: {
            id: true,
            name: true,
            settings: {
              select: {
                timezone: true,
                renewalAlertLeadDaysJson: true,
                defaultCurrency: true,
              },
            },
          },
        },
        owner: {
          select: {
            id: true,
            email: true,
            fullName: true,
            status: true,
            notificationPrefsJson: true,
          },
        },
      },
    });

    let alertedCount = 0;
    const notificationsToEmit: NotificationDto[] = [];

    for (const company of companies) {
      const settings = company.organization.settings;
      if (!settings || !company.contractEndDate) {
        continue;
      }

      const tiers = parseRenewalLeadDays(settings.renewalAlertLeadDaysJson);
      const daysRemaining = computeDaysRemaining(company.contractEndDate, now, settings.timezone);

      // Find the tightest (smallest) matching lead-day tier for upcoming contracts.
      const matchedTier = tiers.find((tier) => daysRemaining >= 0 && daysRemaining <= tier);
      if (matchedTier === undefined) {
        continue;
      }

      const prevTierNum =
        company.renewalAlertTierSent && /^\d+$/.test(company.renewalAlertTierSent)
          ? Number(company.renewalAlertTierSent)
          : null;

      // Never re-send the same tier or regress to a looser tier.
      if (prevTierNum !== null && prevTierNum <= matchedTier) {
        continue;
      }

      const tierStr = String(matchedTier);
      const companyNotifications = await this.prisma.$transaction(async (tx) => {
        const claimed = await tx.company.updateMany({
          where: {
            id: company.id,
            organizationId: company.organizationId,
            deletedAt: null,
            lifecycleStatus: "ACTIVE_CUSTOMER",
            renewalAlertTierSent: company.renewalAlertTierSent,
          },
          data: { renewalAlertTierSent: tierStr },
        });
        if (claimed.count !== 1) {
          return [] as NotificationDto[];
        }

        const recipients =
          company.owner && company.owner.status === "ACTIVE"
            ? [company.owner]
            : await tx.user.findMany({
                where: {
                  organizationId: company.organizationId,
                  status: "ACTIVE",
                  role: { in: ["ADMIN", "MANAGER"] },
                },
                select: {
                  id: true,
                  email: true,
                  fullName: true,
                  status: true,
                  notificationPrefsJson: true,
                },
              });

        const endDateStr = company.contractEndDate!.toISOString().slice(0, 10);
        const amountLabel = company.expectedRenewalAmount
          ? ` (${settings.defaultCurrency} ${company.expectedRenewalAmount.toFixed(2)})`
          : "";
        const title = `Contract renewal in ${daysRemaining} day${daysRemaining === 1 ? "" : "s"}`;
        const body = `${company.name}'s contract ends on ${endDateStr}${amountLabel} (${matchedTier}-day alert tier).`;
        const actionUrl = `/companies/${company.id}`;

        const created: NotificationDto[] = [];
        for (const recipient of recipients) {
          if (isRenewalAlertEnabled(recipient.notificationPrefsJson)) {
            const notif = await this.notificationService.create(tx, {
              organizationId: company.organizationId,
              recipientId: recipient.id,
              actorId: null,
              type: "CONTRACT_RENEWAL",
              title,
              body,
              entityType: "COMPANY",
              entityId: company.id,
              actionUrl,
              metadataJson: {
                tierDays: matchedTier,
                daysRemaining,
                contractEndDate: endDateStr,
              },
            });
            created.push(notif);
          }

          const companyLink = `${this.webPublicUrl.replace(/\/+$/, "")}${actionUrl}`;
          await this.outboxService.enqueue(tx, {
            organizationId: company.organizationId,
            toEmail: recipient.email,
            subject: `[BizPilot] ${title}: ${company.name}`,
            textBody: `${body}\n\nOpen Company Profile: ${companyLink}`,
            htmlBody: `<p>${escapeHtml(body)}</p><p><a href="${escapeHtml(companyLink)}">Open ${escapeHtml(company.name)}</a></p>`,
            relatedEntityType: "COMPANY",
            relatedEntityId: company.id,
          });
        }
        return created;
      });

      if (companyNotifications.length > 0) {
        alertedCount += 1;
        notificationsToEmit.push(...companyNotifications);
      } else {
        this.logger.debug(
          { companyId: company.id, tier: matchedTier },
          "Renewal tier claimed or skipped without in-app notifications",
        );
      }
    }

    if (notificationsToEmit.length > 0) {
      await this.notificationService.emitPostCommit(notificationsToEmit);
    }

    return {
      evaluatedCount: companies.length,
      alertedCount,
    };
  }
}
