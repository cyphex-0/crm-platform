import {
  BadRequestError,
  NotFoundError,
  Permission,
  assertPermission,
  convertToBaseCurrency,
  orgPipelineRoom,
  roundMoney,
  sumDecimals,
  toDecimal,
} from "@bizpilot/shared";
import {
  Prisma,
  type BizPilotPrismaClient,
  type QuotaPeriodType,
  type QuotaScope,
  type SalesQuota,
} from "@bizpilot/database";
import type { RealtimeEventBus } from "../../realtime/event-bus.js";
import type { AuthContext } from "../../types/express.d.js";
import type { AuditLogService } from "../audit-recycle/audit-log.service.js";
import type { RequestMeta } from "../common/request-meta.js";
import type { QuotaProgressDto, SalesQuotaDto, UpsertSalesQuotaInput } from "./quota.interface.js";

function toDto(record: SalesQuota): SalesQuotaDto {
  return {
    id: record.id,
    organizationId: record.organizationId,
    userId: record.userId,
    scope: record.scope,
    periodType: record.periodType,
    periodStart: record.periodStart,
    periodEnd: record.periodEnd,
    targetAmount: record.targetAmount.toString(),
    currency: record.currency,
    createdById: record.createdById,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

function toUtcDateRangeInTimezone(
  periodStart: Date,
  periodEnd: Date,
  timeZone: string,
): { startUtc: Date; endUtc: Date } {
  const startYear = periodStart.getUTCFullYear();
  const startMonth = periodStart.getUTCMonth();
  const startDay = periodStart.getUTCDate();

  const endYear = periodEnd.getUTCFullYear();
  const endMonth = periodEnd.getUTCMonth();
  const endDay = periodEnd.getUTCDate();

  try {
    const computeOffset = (y: number, m: number, d: number) => {
      const noon = new Date(Date.UTC(y, m, d, 12, 0, 0));
      const tzStr = noon.toLocaleString("en-US", { timeZone });
      const utcStr = noon.toLocaleString("en-US", { timeZone: "UTC" });
      return new Date(tzStr).getTime() - new Date(utcStr).getTime();
    };
    const startOffset = computeOffset(startYear, startMonth, startDay);
    const endOffset = computeOffset(endYear, endMonth, endDay);
    return {
      startUtc: new Date(Date.UTC(startYear, startMonth, startDay, 0, 0, 0, 0) - startOffset),
      endUtc: new Date(Date.UTC(endYear, endMonth, endDay, 23, 59, 59, 999) - endOffset),
    };
  } catch {
    return {
      startUtc: new Date(Date.UTC(startYear, startMonth, startDay, 0, 0, 0, 0)),
      endUtc: new Date(Date.UTC(endYear, endMonth, endDay, 23, 59, 59, 999)),
    };
  }
}

export class QuotaService {
  constructor(
    private readonly prisma: BizPilotPrismaClient,
    private readonly auditLog: AuditLogService,
    private readonly eventBus?: RealtimeEventBus,
  ) {}

  async listQuotas(
    actor: AuthContext,
    filter: { periodType?: QuotaPeriodType; scope?: QuotaScope; userId?: string } = {},
  ): Promise<SalesQuotaDto[]> {
    assertPermission(actor.role, Permission.QUOTAS_READ);
    const rows = await this.prisma.salesQuota.findMany({
      where: {
        organizationId: actor.organizationId,
        ...(filter.periodType ? { periodType: filter.periodType } : {}),
        ...(filter.scope ? { scope: filter.scope } : {}),
        ...(filter.userId ? { userId: filter.userId } : {}),
      },
      orderBy: [{ periodStart: "desc" }, { scope: "asc" }, { createdAt: "asc" }],
    });
    return rows.map(toDto);
  }

  async upsertQuota(
    actor: AuthContext,
    input: UpsertSalesQuotaInput,
    meta: RequestMeta = {},
  ): Promise<SalesQuotaDto> {
    assertPermission(actor.role, Permission.QUOTAS_MANAGE);
    const targetDec = toDecimal(input.targetAmount);
    if (targetDec.lessThanOrEqualTo(0)) {
      throw new BadRequestError("Quota targetAmount must be greater than 0");
    }

    const periodStart = new Date(
      Date.UTC(
        input.periodStart.getUTCFullYear(),
        input.periodStart.getUTCMonth(),
        input.periodStart.getUTCDate(),
      ),
    );
    const periodEnd = new Date(
      Date.UTC(
        input.periodEnd.getUTCFullYear(),
        input.periodEnd.getUTCMonth(),
        input.periodEnd.getUTCDate(),
      ),
    );

    const runUpsertTx = () =>
      this.prisma.$transaction(async (tx) => {
        const settings = await tx.organizationSettings.findUnique({
          where: { organizationId: actor.organizationId },
          select: { defaultCurrency: true },
        });
        if (!settings) {
          throw new NotFoundError("Organization settings not found");
        }

        if (input.scope === "INDIVIDUAL" && input.userId) {
          const user = await tx.user.findFirst({
            where: { id: input.userId, organizationId: actor.organizationId, status: "ACTIVE" },
            select: { id: true },
          });
          if (!user) {
            throw new NotFoundError("Target user not found in organization", {
              userId: input.userId,
            });
          }
        }

        const currency = (input.currency ?? settings.defaultCurrency).toUpperCase();
        const targetAmount = new Prisma.Decimal(roundMoney(targetDec).toFixed(2));
        const userId = input.scope === "TEAM" ? null : (input.userId ?? null);

        const existing = await tx.salesQuota.findFirst({
          where: {
            organizationId: actor.organizationId,
            scope: input.scope,
            userId,
            periodType: input.periodType,
            periodStart,
          },
        });

        const record = existing
          ? await tx.salesQuota.update({
              where: { id: existing.id },
              data: {
                periodEnd,
                targetAmount,
                currency,
              },
            })
          : await tx.salesQuota.create({
              data: {
                organizationId: actor.organizationId,
                userId,
                scope: input.scope,
                periodType: input.periodType,
                periodStart,
                periodEnd,
                targetAmount,
                currency,
                createdById: actor.userId,
              },
            });

        await this.auditLog.record(tx, {
          organizationId: actor.organizationId,
          actorId: actor.userId,
          actorRole: actor.role,
          action: existing ? "SALES_QUOTA_UPDATED" : "SALES_QUOTA_CREATED",
          entityType: "SALES_QUOTA",
          entityId: record.id,
          beforeJson: existing ? (toDto(existing) as unknown as Record<string, unknown>) : null,
          afterJson: toDto(record) as unknown as Record<string, unknown>,
          ...meta,
        });

        return toDto(record);
      });

    let saved: SalesQuotaDto;
    try {
      saved = await runUpsertTx();
    } catch (error) {
      const isUniqueConflict =
        error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
      if (!isUniqueConflict) {
        throw error;
      }
      // Retry once outside the aborted transaction so concurrent TEAM/INDIVIDUAL upserts update cleanly.
      saved = await runUpsertTx();
    }

    this.eventBus?.emitToRoom(orgPipelineRoom(actor.organizationId), "quota:updated", {
      organizationId: actor.organizationId,
      actorId: actor.userId,
      version: 1,
      payload: {
        organizationId: actor.organizationId,
        userId: saved.userId,
        periodStart: saved.periodStart.toISOString(),
      },
    });

    return saved;
  }

  async deleteQuota(actor: AuthContext, id: string, meta: RequestMeta = {}): Promise<boolean> {
    assertPermission(actor.role, Permission.QUOTAS_MANAGE);
    const deleted = await this.prisma.$transaction(async (tx) => {
      const existing = await tx.salesQuota.findFirst({
        where: { id, organizationId: actor.organizationId },
      });
      if (!existing) {
        throw new NotFoundError("Sales quota not found", { quotaId: id });
      }
      await tx.salesQuota.delete({ where: { id: existing.id } });
      await this.auditLog.record(tx, {
        organizationId: actor.organizationId,
        actorId: actor.userId,
        actorRole: actor.role,
        action: "SALES_QUOTA_DELETED",
        entityType: "SALES_QUOTA",
        entityId: existing.id,
        beforeJson: toDto(existing) as unknown as Record<string, unknown>,
        ...meta,
      });
      return existing;
    });

    this.eventBus?.emitToRoom(orgPipelineRoom(actor.organizationId), "quota:updated", {
      organizationId: actor.organizationId,
      actorId: actor.userId,
      version: 1,
      payload: {
        organizationId: actor.organizationId,
        userId: deleted.userId,
        periodStart: deleted.periodStart.toISOString(),
      },
    });

    return true;
  }

  private async computeProgressForQuotas(
    organizationId: string,
    quotas: SalesQuota[],
  ): Promise<QuotaProgressDto[]> {
    if (quotas.length === 0) return [];

    const [settings, currencyRates] = await Promise.all([
      this.prisma.organizationSettings.findUnique({
        where: { organizationId },
        select: { defaultCurrency: true, timezone: true },
      }),
      this.prisma.organizationCurrencyRate.findMany({
        where: { organizationId },
        select: { currencyCode: true, rateToBase: true },
      }),
    ]);

    const defaultCurrency = settings?.defaultCurrency ?? "USD";
    const timeZone = settings?.timezone ?? "UTC";
    const rateMap = new Map(
      currencyRates.map((r) => [r.currencyCode.toUpperCase(), r.rateToBase.toString()]),
    );
    const now = new Date();

    return Promise.all(
      quotas.map(async (quota) => {
        const { startUtc, endUtc } = toUtcDateRangeInTimezone(
          quota.periodStart,
          quota.periodEnd,
          timeZone,
        );

        const wonDeals = await this.prisma.deal.findMany({
          where: {
            organizationId,
            deletedAt: null,
            status: "WON",
            closedAt: { gte: startUtc, lte: endUtc },
            ...(quota.scope === "INDIVIDUAL" && quota.userId ? { ownerId: quota.userId } : {}),
          },
          select: {
            baseAmount: true,
            value: true,
            amount: true,
            currency: true,
          },
        });

        const dealBaseAmounts = wonDeals.map((d) => {
          if (d.baseAmount !== null) return d.baseAmount.toString();
          const native = (d.amount ?? d.value).toString();
          const dealCurrency = d.currency.toUpperCase();
          if (dealCurrency === defaultCurrency.toUpperCase()) return native;
          const rate = rateMap.get(dealCurrency);
          if (!rate) {
            throw new BadRequestError(
              `Missing exchange rate for currency ${dealCurrency} to base currency ${defaultCurrency}`,
              { currency: dealCurrency, baseCurrency: defaultCurrency },
            );
          }
          return convertToBaseCurrency(native, rate).toFixed(2);
        });

        const achieved = sumDecimals(dealBaseAmounts);
        const quotaCurrency = quota.currency.toUpperCase();
        const targetBase = (() => {
          if (quotaCurrency === defaultCurrency.toUpperCase()) {
            return roundMoney(quota.targetAmount.toString());
          }
          const rate = rateMap.get(quotaCurrency);
          if (!rate) {
            throw new BadRequestError(
              `Missing exchange rate for currency ${quotaCurrency} to base currency ${defaultCurrency}`,
              { currency: quotaCurrency, baseCurrency: defaultCurrency },
            );
          }
          return convertToBaseCurrency(quota.targetAmount.toString(), rate);
        })();

        const remainingGap = targetBase.greaterThan(achieved)
          ? roundMoney(targetBase.sub(achieved))
          : roundMoney(0);

        const attainmentPercent = targetBase.greaterThan(0)
          ? roundMoney(achieved.div(targetBase).mul(100))
          : roundMoney(0);

        const totalMs = Math.max(1, endUtc.getTime() - startUtc.getTime());
        const elapsedMs = Math.min(totalMs, Math.max(0, now.getTime() - startUtc.getTime()));
        const expectedPacePercent = roundMoney(toDecimal(elapsedMs).div(totalMs).mul(100));

        return {
          quota: toDto(quota),
          achievedAmountBase: achieved.toFixed(2),
          targetAmountBase: targetBase.toFixed(2),
          remainingGapBase: remainingGap.toFixed(2),
          attainmentPercent: attainmentPercent.toFixed(2),
          expectedPacePercent: expectedPacePercent.toFixed(2),
          wonDealsCount: wonDeals.length,
        };
      }),
    );
  }

  async myQuotaProgress(
    actor: AuthContext,
    periodType?: QuotaPeriodType,
  ): Promise<QuotaProgressDto[]> {
    assertPermission(actor.role, Permission.QUOTAS_READ);
    const quotas = await this.prisma.salesQuota.findMany({
      where: {
        organizationId: actor.organizationId,
        scope: "INDIVIDUAL",
        userId: actor.userId,
        ...(periodType ? { periodType } : {}),
      },
      orderBy: [{ periodStart: "desc" }],
    });
    return this.computeProgressForQuotas(actor.organizationId, quotas);
  }

  async quotaLeaderboard(
    actor: AuthContext,
    periodType?: QuotaPeriodType,
    periodStart?: Date,
  ): Promise<QuotaProgressDto[]> {
    assertPermission(actor.role, Permission.QUOTAS_READ);
    const quotas = await this.prisma.salesQuota.findMany({
      where: {
        organizationId: actor.organizationId,
        ...(periodType ? { periodType } : {}),
        ...(periodStart
          ? {
              periodStart: new Date(
                Date.UTC(
                  periodStart.getUTCFullYear(),
                  periodStart.getUTCMonth(),
                  periodStart.getUTCDate(),
                ),
              ),
            }
          : {}),
      },
      orderBy: [{ periodStart: "desc" }, { scope: "asc" }],
    });

    const progress = await this.computeProgressForQuotas(actor.organizationId, quotas);
    return progress.sort((a, b) => {
      const attainmentDiff = toDecimal(b.attainmentPercent).cmp(toDecimal(a.attainmentPercent));
      if (attainmentDiff !== 0) return attainmentDiff;
      return toDecimal(b.achievedAmountBase).cmp(toDecimal(a.achievedAmountBase));
    });
  }
}
