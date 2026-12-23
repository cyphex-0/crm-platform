import {
  BadRequestError,
  NotFoundError,
  Permission,
  VersionConflictError,
  assertPermission,
  calcWeightedValue,
  clampPageSize,
  convertToBaseCurrency,
  orgDealRoom,
  orgPipelineRoom,
  roundMoney,
  toDecimal,
} from "@bizpilot/shared";
import {
  Prisma,
  type BizPilotPrismaClient,
  type DealStageHistory,
  type PipelineStage,
} from "@bizpilot/database";
import type { RealtimeEventBus } from "../../realtime/event-bus.js";
import type { AuthContext } from "../../types/express.d.js";
import type { AuditLogService } from "../audit-recycle/audit-log.service.js";
import { getRepVisibilityWhere } from "../common/rep-visibility.js";
import { mapUniqueViolation, type DbExecutor, type RequestMeta } from "../common/request-meta.js";
import type { NotificationDto } from "../notifications/notification.interface.js";
import type { NotificationService } from "../notifications/notification.service.js";
import type {
  CreateDealInput,
  DealDeleteResult,
  DealDto,
  DealListFilters,
  DealListResult,
  DealPagination,
  DealStageHistoryDto,
  MoveDealStageInput,
  MoveDealStageResult,
  PipelineBoardFilters,
  PipelineBoardResult,
  PipelineStageSummaryDto,
  StageDealsPage,
  UpdateDealInput,
} from "./deal.interface.js";

type DealRecord = Prisma.DealGetPayload<Record<string, never>>;

const MIN_POSITION_GAP = toDecimal("0.0001");
const POSITION_STEP = toDecimal("1000");

function toDto(record: DealRecord): DealDto {
  return {
    id: record.id,
    organizationId: record.organizationId,
    title: record.title,
    value: record.value.toString(),
    amount: record.amount?.toString() ?? record.value.toString(),
    currency: record.currency,
    exchangeRateToBase: record.exchangeRateToBase?.toString() ?? null,
    baseAmount: record.baseAmount?.toString() ?? null,
    status: record.status,
    expectedCloseDate: record.expectedCloseDate,
    stageId: record.stageId,
    position: record.position?.toString() ?? null,
    stageEnteredAt: record.stageEnteredAt,
    closedAt: record.closedAt,
    winLossReasonId: record.winLossReasonId,
    winLossNote: record.winLossNote,
    lastActivityAt: record.lastActivityAt,
    isAtRisk: record.isAtRisk,
    atRiskReason: record.atRiskReason,
    companyId: record.companyId,
    contactId: record.contactId,
    ownerId: record.ownerId,
    version: record.version,
    deletedAt: record.deletedAt,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

function toStageDto(stage: PipelineStage): PipelineStageSummaryDto {
  return {
    id: stage.id,
    organizationId: stage.organizationId,
    name: stage.name,
    slug: stage.slug,
    order: stage.order,
    winProbability: stage.winProbability.toString(),
    color: stage.color,
    isInitialQualified: stage.isInitialQualified,
    isClosed: stage.isClosed,
    isWon: stage.isWon,
    staleDaysOverride: stage.staleDaysOverride,
    isActive: stage.isActive,
  };
}

function toHistoryDto(record: DealStageHistory): DealStageHistoryDto {
  return {
    id: record.id,
    organizationId: record.organizationId,
    dealId: record.dealId,
    fromStageId: record.fromStageId,
    toStageId: record.toStageId,
    movedById: record.movedById,
    durationInPreviousStageSeconds: record.durationInPreviousStageSeconds,
    note: record.note,
    movedAt: record.movedAt,
  };
}

function auditJson(record: DealDto): Record<string, unknown> {
  return {
    ...record,
    expectedCloseDate: record.expectedCloseDate?.toISOString() ?? null,
    stageEnteredAt: record.stageEnteredAt?.toISOString() ?? null,
    closedAt: record.closedAt?.toISOString() ?? null,
    lastActivityAt: record.lastActivityAt?.toISOString() ?? null,
    deletedAt: record.deletedAt?.toISOString() ?? null,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
  };
}

function encodeDealCursor(deal: Pick<DealRecord, "position" | "createdAt" | "id">): string {
  const pos = (deal.position ?? new Prisma.Decimal(0)).toString();
  return `${pos}|${deal.createdAt.toISOString()}|${deal.id}`;
}

function decodeDealCursor(cursor: string): {
  position: Prisma.Decimal;
  createdAt: Date;
  id: string;
} | null {
  const parts = cursor.split("|");
  if (parts.length !== 3 || !parts[0] || !parts[1] || !parts[2]) {
    return null;
  }
  try {
    const position = new Prisma.Decimal(parts[0]);
    const createdAt = new Date(parts[1]);
    if (Number.isNaN(createdAt.getTime())) {
      return null;
    }
    return { position, createdAt, id: parts[2] };
  } catch {
    return null;
  }
}

export class DealService {
  constructor(
    private readonly prisma: BizPilotPrismaClient,
    private readonly auditLog: AuditLogService,
    private readonly maxPageSize: number,
    private readonly eventBus?: RealtimeEventBus,
    private readonly notificationService?: NotificationService,
  ) {}

  private async assertStage(
    tx: DbExecutor,
    organizationId: string,
    stageId: string,
  ): Promise<PipelineStage> {
    const stage = await tx.pipelineStage.findFirst({
      where: { id: stageId, organizationId, isActive: true },
    });
    if (!stage) {
      throw new NotFoundError("Active pipeline stage not found in organization", { stageId });
    }
    return stage;
  }

  private async assertOwner(
    tx: DbExecutor,
    organizationId: string,
    ownerId?: string | null,
  ): Promise<void> {
    if (!ownerId) return;
    const user = await tx.user.findFirst({
      where: { id: ownerId, organizationId, status: "ACTIVE" },
      select: { id: true },
    });
    if (!user) throw new NotFoundError("Deal owner not found in organization", { ownerId });
  }

  private async assertLinks(
    tx: DbExecutor,
    organizationId: string,
    companyId?: string | null,
    contactId?: string | null,
  ): Promise<void> {
    if (companyId) {
      const company = await tx.company.findFirst({
        where: { id: companyId, organizationId, deletedAt: null },
        select: { id: true },
      });
      if (!company) throw new NotFoundError("Company not found in organization", { companyId });
    }
    if (contactId) {
      const contact = await tx.contact.findFirst({
        where: { id: contactId, organizationId, deletedAt: null },
        select: { id: true },
      });
      if (!contact) throw new NotFoundError("Contact not found in organization", { contactId });
    }
  }

  private async resolveCurrencyConversion(
    tx: DbExecutor,
    organizationId: string,
    value: ReturnType<typeof toDecimal>,
    requestedCurrency?: string,
  ): Promise<{
    currency: string;
    exchangeRateToBase: Prisma.Decimal;
    baseAmount: Prisma.Decimal;
  }> {
    const settings = await tx.organizationSettings.findUnique({
      where: { organizationId },
      select: { defaultCurrency: true },
    });
    if (!settings) {
      throw new NotFoundError("Organization settings not found");
    }

    const currency = (requestedCurrency ?? settings.defaultCurrency).toUpperCase();
    const exchangeRate =
      currency === settings.defaultCurrency
        ? new Prisma.Decimal(1)
        : (
            await tx.organizationCurrencyRate.findUnique({
              where: {
                organizationId_currencyCode: {
                  organizationId,
                  currencyCode: currency,
                },
              },
              select: { rateToBase: true },
            })
          )?.rateToBase;

    if (!exchangeRate) {
      throw new BadRequestError("No exchange rate is configured for the deal currency", {
        currency,
      });
    }

    const baseAmount = convertToBaseCurrency(value.toString(), exchangeRate.toString());
    return {
      currency,
      exchangeRateToBase: exchangeRate,
      baseAmount: new Prisma.Decimal(baseAmount.toFixed(2)),
    };
  }

  private async requireDeal(tx: DbExecutor, actor: AuthContext, id: string): Promise<DealRecord> {
    const visibilityWhere = await getRepVisibilityWhere(tx, actor);
    const deal = await tx.deal.findFirst({
      where: { id, organizationId: actor.organizationId, deletedAt: null, ...visibilityWhere },
    });
    if (!deal) throw new NotFoundError("Deal not found", { dealId: id });
    return deal;
  }

  private async rebalanceStagePositions(
    tx: Prisma.TransactionClient,
    organizationId: string,
    stageId: string,
    excludeDealId: string,
  ): Promise<Map<string, Prisma.Decimal>> {
    const deals = await tx.deal.findMany({
      where: {
        organizationId,
        stageId,
        deletedAt: null,
        id: { not: excludeDealId },
      },
      orderBy: [{ position: "asc" }, { createdAt: "asc" }, { id: "asc" }],
      select: { id: true },
    });

    const updatedPositions = new Map<string, Prisma.Decimal>();
    for (let index = 0; index < deals.length; index += 1) {
      const item = deals[index];
      if (!item) continue;
      const nextPos = new Prisma.Decimal(roundMoney(POSITION_STEP.mul(index + 1), 8).toFixed(8));
      await tx.deal.update({
        where: { id: item.id },
        data: { position: nextPos },
      });
      updatedPositions.set(item.id, nextPos);
    }

    return updatedPositions;
  }

  private async computeTargetPosition(
    tx: Prisma.TransactionClient,
    organizationId: string,
    toStageId: string,
    movingDealId: string,
    beforeDealId?: string | null,
    afterDealId?: string | null,
  ): Promise<Prisma.Decimal> {
    const [beforeDeal, afterDeal] = await Promise.all([
      beforeDealId && beforeDealId !== movingDealId
        ? tx.deal.findFirst({
            where: {
              id: beforeDealId,
              organizationId,
              stageId: toStageId,
              deletedAt: null,
            },
            select: { id: true, position: true },
          })
        : Promise.resolve(null),
      afterDealId && afterDealId !== movingDealId
        ? tx.deal.findFirst({
            where: {
              id: afterDealId,
              organizationId,
              stageId: toStageId,
              deletedAt: null,
            },
            select: { id: true, position: true },
          })
        : Promise.resolve(null),
    ]);

    if (beforeDeal && afterDeal && beforeDeal.position && afterDeal.position) {
      let posAfter = toDecimal(afterDeal.position.toString());
      let posBefore = toDecimal(beforeDeal.position.toString());
      if (posBefore.sub(posAfter).abs().lt(MIN_POSITION_GAP)) {
        const rebalanced = await this.rebalanceStagePositions(
          tx,
          organizationId,
          toStageId,
          movingDealId,
        );
        const newAfter = rebalanced.get(afterDeal.id);
        const newBefore = rebalanced.get(beforeDeal.id);
        if (newAfter && newBefore) {
          posAfter = toDecimal(newAfter.toString());
          posBefore = toDecimal(newBefore.toString());
        }
      }
      const midpoint = roundMoney(posAfter.add(posBefore).div(2), 8);
      return new Prisma.Decimal(midpoint.toFixed(8));
    }

    if (afterDeal && afterDeal.position) {
      const posAfter = toDecimal(afterDeal.position.toString());
      return new Prisma.Decimal(roundMoney(posAfter.add(POSITION_STEP), 8).toFixed(8));
    }

    if (beforeDeal && beforeDeal.position) {
      let posBefore = toDecimal(beforeDeal.position.toString());
      if (posBefore.lte(MIN_POSITION_GAP.mul(2))) {
        const rebalanced = await this.rebalanceStagePositions(
          tx,
          organizationId,
          toStageId,
          movingDealId,
        );
        const newBefore = rebalanced.get(beforeDeal.id);
        if (newBefore) {
          posBefore = toDecimal(newBefore.toString());
        }
      }
      const half = roundMoney(posBefore.div(2), 8);
      return new Prisma.Decimal(half.toFixed(8));
    }

    const maxPosition = await tx.deal.findFirst({
      where: {
        organizationId,
        stageId: toStageId,
        deletedAt: null,
        id: { not: movingDealId },
        position: { not: null },
      },
      orderBy: { position: "desc" },
      select: { position: true },
    });

    const next = roundMoney(
      toDecimal((maxPosition?.position ?? new Prisma.Decimal(0)).toString()).add(POSITION_STEP),
      8,
    );
    return new Prisma.Decimal(next.toFixed(8));
  }

  async create(
    actor: AuthContext,
    input: CreateDealInput,
    meta: RequestMeta = {},
  ): Promise<DealDto> {
    assertPermission(actor.role, Permission.DEALS_WRITE);
    try {
      const created = await this.prisma.$transaction(async (tx) => {
        const stage = await this.assertStage(tx, actor.organizationId, input.stageId);
        await this.assertOwner(tx, actor.organizationId, input.ownerId);
        await this.assertLinks(tx, actor.organizationId, input.companyId, input.contactId);
        const value = toDecimal(input.value);
        if (value.isNegative()) throw new BadRequestError("Deal value cannot be negative");

        const { currency, exchangeRateToBase, baseAmount } = await this.resolveCurrencyConversion(
          tx,
          actor.organizationId,
          value,
          input.currency,
        );

        const maxPosition = await tx.deal.findFirst({
          where: {
            organizationId: actor.organizationId,
            stageId: input.stageId,
            deletedAt: null,
            position: { not: null },
          },
          orderBy: { position: "desc" },
          select: { position: true },
        });
        const position = new Prisma.Decimal(
          roundMoney((maxPosition?.position ?? new Prisma.Decimal(0)).add(1000), 8).toFixed(8),
        );
        const stageEnteredAt = new Date();
        const derivedStatus = stage.isClosed
          ? stage.isWon
            ? "WON"
            : "LOST"
          : (input.status ?? "OPEN");

        const deal = await tx.deal.create({
          data: {
            organizationId: actor.organizationId,
            title: input.title,
            value,
            amount: value,
            exchangeRateToBase,
            baseAmount,
            currency,
            status: derivedStatus,
            expectedCloseDate: input.expectedCloseDate ?? null,
            stageId: input.stageId,
            position,
            stageEnteredAt,
            closedAt: stage.isClosed ? stageEnteredAt : null,
            companyId: input.companyId ?? null,
            contactId: input.contactId ?? null,
            ownerId: input.ownerId ?? actor.userId,
          },
        });

        await tx.dealStageHistory.create({
          data: {
            organizationId: actor.organizationId,
            dealId: deal.id,
            fromStageId: null,
            toStageId: input.stageId,
            movedById: actor.userId,
            movedAt: stageEnteredAt,
          },
        });

        const dto = toDto(deal);
        await this.auditLog.record(tx, {
          organizationId: actor.organizationId,
          actorId: actor.userId,
          actorRole: actor.role,
          action: "DEAL_CREATED",
          entityType: "DEAL",
          entityId: deal.id,
          afterJson: auditJson(dto),
          ...meta,
        });
        return dto;
      });

      this.eventBus?.emitToRoom(orgPipelineRoom(actor.organizationId), "deal:created", {
        organizationId: actor.organizationId,
        actorId: actor.userId,
        version: created.version,
        payload: {
          dealId: created.id,
          stageId: created.stageId,
          version: created.version,
        },
      });

      return created;
    } catch (error) {
      mapUniqueViolation(error, "A deal with conflicting unique details already exists");
    }
  }

  async getById(actor: AuthContext, id: string): Promise<DealDto> {
    assertPermission(actor.role, Permission.DEALS_READ);
    const deal = await this.requireDeal(this.prisma, actor, id);
    return toDto(deal);
  }

  async getStageHistory(actor: AuthContext, dealId: string): Promise<DealStageHistoryDto[]> {
    assertPermission(actor.role, Permission.DEALS_READ);
    await this.requireDeal(this.prisma, actor, dealId);
    const rows = await this.prisma.dealStageHistory.findMany({
      where: { organizationId: actor.organizationId, dealId },
      orderBy: [{ movedAt: "desc" }, { id: "desc" }],
    });
    return rows.map(toHistoryDto);
  }

  async list(
    actor: AuthContext,
    filters: DealListFilters = {},
    pagination: DealPagination = { page: 1, pageSize: 25 },
  ): Promise<DealListResult> {
    assertPermission(actor.role, Permission.DEALS_READ);
    const visibilityWhere = await getRepVisibilityWhere(this.prisma, actor);
    const page = Math.max(1, Math.trunc(pagination.page));
    const pageSize = clampPageSize(pagination.pageSize, this.maxPageSize);
    const where: Prisma.DealWhereInput = {
      organizationId: actor.organizationId,
      deletedAt: null,
      ...visibilityWhere,
      ...(filters.status ? { status: filters.status } : {}),
      ...(filters.stageId ? { stageId: filters.stageId } : {}),
      ...(filters.companyId ? { companyId: filters.companyId } : {}),
      ...(filters.contactId ? { contactId: filters.contactId } : {}),
      ...(filters.ownerId ? { ownerId: filters.ownerId } : {}),
      ...(typeof filters.isAtRisk === "boolean" ? { isAtRisk: filters.isAtRisk } : {}),
      ...(filters.search ? { title: { contains: filters.search, mode: "insensitive" } } : {}),
    };
    const [totalCount, records] = await Promise.all([
      this.prisma.deal.count({ where }),
      this.prisma.deal.findMany({
        where,
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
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

  async pipelineBoard(
    actor: AuthContext,
    filters: PipelineBoardFilters = {},
  ): Promise<PipelineBoardResult> {
    assertPermission(actor.role, Permission.DEALS_READ);
    const visibilityWhere = await getRepVisibilityWhere(this.prisma, actor);
    const limitPerStage = clampPageSize(filters.limitPerStage ?? 25, this.maxPageSize);

    const [settings, stages] = await Promise.all([
      this.prisma.organizationSettings.findUnique({
        where: { organizationId: actor.organizationId },
        select: { defaultCurrency: true },
      }),
      this.prisma.pipelineStage.findMany({
        where: { organizationId: actor.organizationId, isActive: true },
        orderBy: { order: "asc" },
      }),
    ]);

    const dealWhereBase: Prisma.DealWhereInput = {
      organizationId: actor.organizationId,
      deletedAt: null,
      ...visibilityWhere,
      ...(filters.ownerId ? { ownerId: filters.ownerId } : {}),
      ...(typeof filters.isAtRisk === "boolean" ? { isAtRisk: filters.isAtRisk } : {}),
      ...(filters.status ? { status: filters.status } : {}),
      ...(filters.search ? { title: { contains: filters.search, mode: "insensitive" } } : {}),
    };

    const groupedTotals = await this.prisma.deal.groupBy({
      by: ["stageId"],
      where: dealWhereBase,
      _count: { _all: true },
      _sum: { baseAmount: true, value: true },
    });

    const totalsByStage = new Map(
      groupedTotals.map((row) => [
        row.stageId,
        {
          count: row._count._all,
          totalBase: toDecimal((row._sum.baseAmount ?? row._sum.value ?? 0).toString()),
        },
      ]),
    );

    const stageSlices = await Promise.all(
      stages.map(async (stage) => {
        const rows = await this.prisma.deal.findMany({
          where: { ...dealWhereBase, stageId: stage.id },
          orderBy: [{ position: "asc" }, { createdAt: "asc" }, { id: "asc" }],
          take: limitPerStage + 1,
        });

        const hasNextPage = rows.length > limitPerStage;
        const items = hasNextPage ? rows.slice(0, limitPerStage) : rows;
        const last = items.at(-1);
        const aggregate = totalsByStage.get(stage.id);
        const dealCount = aggregate?.count ?? 0;
        const totalAmountBase = roundMoney(aggregate?.totalBase ?? 0);
        const weightedAmountBase = calcWeightedValue(
          totalAmountBase,
          stage.winProbability.toString(),
        );

        return {
          stage: toStageDto(stage),
          dealCount,
          totalAmountBase: totalAmountBase.toFixed(2),
          weightedAmountBase: weightedAmountBase.toFixed(2),
          deals: {
            items: items.map(toDto),
            totalCount: dealCount,
            hasNextPage,
            endCursor: hasNextPage && last ? encodeDealCursor(last) : null,
          },
        };
      }),
    );

    return {
      defaultCurrency: settings?.defaultCurrency ?? "USD",
      stages: stageSlices,
    };
  }

  async stageDeals(
    actor: AuthContext,
    stageId: string,
    filters: PipelineBoardFilters = {},
    cursor?: string | null,
    limit = 25,
  ): Promise<StageDealsPage> {
    assertPermission(actor.role, Permission.DEALS_READ);
    await this.assertStage(this.prisma, actor.organizationId, stageId);
    const visibilityWhere = await getRepVisibilityWhere(this.prisma, actor);
    const pageSize = clampPageSize(limit, this.maxPageSize);

    const baseWhere: Prisma.DealWhereInput = {
      organizationId: actor.organizationId,
      stageId,
      deletedAt: null,
      ...visibilityWhere,
      ...(filters.ownerId ? { ownerId: filters.ownerId } : {}),
      ...(typeof filters.isAtRisk === "boolean" ? { isAtRisk: filters.isAtRisk } : {}),
      ...(filters.status ? { status: filters.status } : {}),
      ...(filters.search ? { title: { contains: filters.search, mode: "insensitive" } } : {}),
    };

    const decoded = cursor ? decodeDealCursor(cursor) : null;
    const cursorWhere: Prisma.DealWhereInput = decoded
      ? {
          OR: [
            { position: { gt: decoded.position } },
            { position: decoded.position, createdAt: { gt: decoded.createdAt } },
            { position: decoded.position, createdAt: decoded.createdAt, id: { gt: decoded.id } },
          ],
        }
      : {};

    const [totalCount, rows] = await Promise.all([
      this.prisma.deal.count({ where: baseWhere }),
      this.prisma.deal.findMany({
        where: { ...baseWhere, ...cursorWhere },
        orderBy: [{ position: "asc" }, { createdAt: "asc" }, { id: "asc" }],
        take: pageSize + 1,
      }),
    ]);

    const hasNextPage = rows.length > pageSize;
    const items = hasNextPage ? rows.slice(0, pageSize) : rows;
    const last = items.at(-1);

    return {
      items: items.map(toDto),
      totalCount,
      hasNextPage,
      endCursor: hasNextPage && last ? encodeDealCursor(last) : null,
    };
  }

  async moveDealStage(
    actor: AuthContext,
    input: MoveDealStageInput,
    meta: RequestMeta = {},
  ): Promise<MoveDealStageResult> {
    assertPermission(actor.role, Permission.DEALS_MOVE);

    const txResult = await this.prisma.$transaction(async (tx) => {
      const locked = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT "id"
        FROM "Deal"
        WHERE "id" = ${input.dealId}::uuid
          AND "organizationId" = ${actor.organizationId}::uuid
          AND "deletedAt" IS NULL
        FOR UPDATE
      `;
      if (locked.length === 0) {
        throw new NotFoundError("Deal not found", { dealId: input.dealId });
      }

      const current = await this.requireDeal(tx, actor, input.dealId);
      if (current.version !== input.expectedVersion) {
        throw new VersionConflictError(input.expectedVersion, current.version);
      }

      const [fromStage, toStage] = await Promise.all([
        tx.pipelineStage.findFirst({
          where: { id: current.stageId, organizationId: actor.organizationId },
        }),
        this.assertStage(tx, actor.organizationId, input.toStageId),
      ]);

      const stageChanged = current.stageId !== toStage.id;
      const isReopening = Boolean(fromStage?.isClosed && !toStage.isClosed);

      if (isReopening) {
        assertPermission(actor.role, Permission.DEALS_REOPEN);
      }

      if (toStage.isClosed && (stageChanged || input.winLossReasonId !== undefined)) {
        if (!input.winLossReasonId) {
          throw new BadRequestError("Win/Loss reason is required when moving to a closed stage", {
            toStageId: toStage.id,
          });
        }
        const expectedReasonType = toStage.isWon ? "WON" : "LOST";
        const reason = await tx.winLossReason.findFirst({
          where: {
            id: input.winLossReasonId,
            organizationId: actor.organizationId,
            isActive: true,
          },
        });
        if (!reason) {
          throw new NotFoundError("Active Win/Loss reason not found in organization", {
            winLossReasonId: input.winLossReasonId,
          });
        }
        if (reason.type !== expectedReasonType) {
          throw new BadRequestError(
            `Win/Loss reason type must be ${expectedReasonType} for stage ${toStage.name}`,
            { winLossReasonId: input.winLossReasonId, expectedReasonType, actualType: reason.type },
          );
        }
      }

      const nextPosition = await this.computeTargetPosition(
        tx,
        actor.organizationId,
        toStage.id,
        current.id,
        input.beforeDealId,
        input.afterDealId,
      );

      const now = new Date();
      const nextStatus = toStage.isClosed ? (toStage.isWon ? "WON" : "LOST") : "OPEN";

      const updateCount = await tx.deal.updateMany({
        where: {
          id: current.id,
          organizationId: actor.organizationId,
          deletedAt: null,
          version: input.expectedVersion,
        },
        data: {
          stageId: toStage.id,
          position: nextPosition,
          status: nextStatus,
          version: { increment: 1 },
          lastActivityAt: now,
          ...(stageChanged
            ? {
                stageEnteredAt: now,
                isAtRisk: false,
                atRiskReason: null,
                atRiskSince: null,
                riskAlertSentAt: null,
              }
            : {}),
          ...(toStage.isClosed
            ? stageChanged || input.winLossReasonId !== undefined
              ? {
                  closedAt: stageChanged ? now : (current.closedAt ?? now),
                  winLossReasonId: input.winLossReasonId!,
                  winLossNote:
                    input.winLossNote !== undefined ? input.winLossNote : current.winLossNote,
                }
              : {}
            : {
                closedAt: null,
                winLossReasonId: null,
                winLossNote: null,
              }),
        },
      });
      if (updateCount.count !== 1) {
        throw new VersionConflictError(input.expectedVersion, current.version);
      }

      let stageHistoryDto: DealStageHistoryDto | null = null;
      const createdNotifications: NotificationDto[] = [];

      if (stageChanged) {
        const durationInPreviousStageSeconds = current.stageEnteredAt
          ? Math.max(0, Math.floor((now.getTime() - current.stageEnteredAt.getTime()) / 1000))
          : null;

        const historyRecord = await tx.dealStageHistory.create({
          data: {
            organizationId: actor.organizationId,
            dealId: current.id,
            fromStageId: current.stageId,
            toStageId: toStage.id,
            movedById: actor.userId,
            durationInPreviousStageSeconds,
            note: input.winLossNote ?? null,
            movedAt: now,
          },
        });
        stageHistoryDto = toHistoryDto(historyRecord);

        await tx.activity.create({
          data: {
            organizationId: actor.organizationId,
            type: "STAGE_CHANGE",
            subject: `Stage moved from ${fromStage?.name ?? "Unknown"} to ${toStage.name}`,
            body: input.winLossNote ?? null,
            occurredAt: now,
            actorId: actor.userId,
            authorId: actor.userId,
            dealId: current.id,
            companyId: current.companyId,
            contactId: current.contactId,
          },
        });

        if (toStage.isWon && current.companyId) {
          await tx.company.updateMany({
            where: {
              id: current.companyId,
              organizationId: actor.organizationId,
              lifecycleStatus: "PROSPECT",
              deletedAt: null,
            },
            data: {
              lifecycleStatus: "ACTIVE_CUSTOMER",
              lastActivityAt: now,
            },
          });
        }

        if (toStage.isWon && this.notificationService) {
          const managersAndAdmins = await tx.user.findMany({
            where: {
              organizationId: actor.organizationId,
              status: "ACTIVE",
              role: { in: ["ADMIN", "MANAGER"] },
            },
            select: { id: true },
          });

          const recipientIds = new Set<string>();
          recipientIds.add(current.ownerId ?? actor.userId);
          for (const member of managersAndAdmins) {
            recipientIds.add(member.id);
          }

          for (const recipientId of recipientIds) {
            const notification = await this.notificationService.create(tx, {
              organizationId: actor.organizationId,
              recipientId,
              actorId: actor.userId,
              type: "DEAL_WON",
              title: `Deal Won: ${current.title}`,
              body: `${current.title} moved to ${toStage.name}.`,
              entityType: "DEAL",
              entityId: current.id,
              actionUrl: `/deals/${current.id}`,
            });
            createdNotifications.push(notification);
          }
        }
      }

      const updated = await this.requireDeal(tx, actor, current.id);
      const updatedDto = toDto(updated);

      if (stageChanged) {
        await this.auditLog.record(tx, {
          organizationId: actor.organizationId,
          actorId: actor.userId,
          actorRole: actor.role,
          action: isReopening ? "DEAL_STAGE_ROLLED_BACK" : "DEAL_STAGE_MOVED",
          entityType: "DEAL",
          entityId: current.id,
          beforeJson: auditJson(toDto(current)),
          afterJson: auditJson(updatedDto),
          ...meta,
        });
      }

      return {
        deal: updatedDto,
        stageHistory: stageHistoryDto,
        fromStageId: current.stageId,
        previousStatus: current.status,
        clearedRisk: stageChanged && (current.isAtRisk || current.riskAlertSentAt !== null),
        createdNotifications,
      };
    });

    this.eventBus?.emitToRoom(orgPipelineRoom(actor.organizationId), "deal:moved", {
      organizationId: actor.organizationId,
      actorId: actor.userId,
      version: txResult.deal.version,
      payload: {
        dealId: txResult.deal.id,
        fromStageId: txResult.fromStageId,
        toStageId: txResult.deal.stageId,
        position: txResult.deal.position ?? "0",
        version: txResult.deal.version,
      },
    });

    if (txResult.clearedRisk) {
      const riskPayload = {
        dealId: txResult.deal.id,
        isAtRisk: false,
        atRiskReason: null,
      };
      this.eventBus?.emitToRoom(orgPipelineRoom(actor.organizationId), "deal:risk_updated", {
        organizationId: actor.organizationId,
        actorId: actor.userId,
        version: txResult.deal.version,
        payload: riskPayload,
      });
      this.eventBus?.emitToRoom(
        orgDealRoom(actor.organizationId, txResult.deal.id),
        "deal:risk_updated",
        {
          organizationId: actor.organizationId,
          actorId: actor.userId,
          version: txResult.deal.version,
          payload: riskPayload,
        },
      );
    }

    if (txResult.deal.status === "WON" || txResult.previousStatus === "WON") {
      this.eventBus?.emitToRoom(orgPipelineRoom(actor.organizationId), "quota:updated", {
        organizationId: actor.organizationId,
        actorId: actor.userId,
        version: txResult.deal.version,
        payload: {
          organizationId: actor.organizationId,
          userId: txResult.deal.ownerId,
          periodStart: (txResult.deal.closedAt ?? new Date()).toISOString(),
        },
      });
    }

    if (this.notificationService && txResult.createdNotifications.length > 0) {
      await this.notificationService.emitPostCommit(txResult.createdNotifications);
    }

    return {
      deal: txResult.deal,
      stageHistory: txResult.stageHistory,
    };
  }

  async update(
    actor: AuthContext,
    id: string,
    input: UpdateDealInput,
    meta: RequestMeta = {},
  ): Promise<DealDto> {
    assertPermission(actor.role, Permission.DEALS_WRITE);
    try {
      const txResult = await this.prisma.$transaction(async (tx) => {
        const current = await this.requireDeal(tx, actor, id);
        if (current.version !== input.version) {
          throw new VersionConflictError(input.version, current.version);
        }
        if (input.stageId !== undefined && input.stageId !== current.stageId) {
          throw new BadRequestError("Use moveDealStage to change a deal's pipeline stage", {
            dealId: id,
            currentStageId: current.stageId,
            requestedStageId: input.stageId,
          });
        }
        if (input.status !== undefined && input.status !== current.status) {
          throw new BadRequestError("Use moveDealStage to change a deal's status", {
            dealId: id,
            currentStatus: current.status,
            requestedStatus: input.status,
          });
        }
        await this.assertOwner(tx, actor.organizationId, input.ownerId);
        await this.assertLinks(tx, actor.organizationId, input.companyId, input.contactId);

        const data: Prisma.DealUpdateManyMutationInput & {
          companyId?: string | null;
          contactId?: string | null;
          ownerId?: string | null;
        } = { version: { increment: 1 } };

        if (input.title !== undefined) data.title = input.title;
        if (input.value !== undefined || input.currency !== undefined) {
          const nextValue =
            input.value !== undefined
              ? toDecimal(input.value)
              : toDecimal(current.value.toString());
          if (nextValue.isNegative()) throw new BadRequestError("Deal value cannot be negative");
          const converted = await this.resolveCurrencyConversion(
            tx,
            actor.organizationId,
            nextValue,
            input.currency ?? current.currency,
          );
          data.value = nextValue;
          data.amount = nextValue;
          data.currency = converted.currency;
          data.exchangeRateToBase = converted.exchangeRateToBase;
          data.baseAmount = converted.baseAmount;
        }
        if (input.expectedCloseDate !== undefined) data.expectedCloseDate = input.expectedCloseDate;
        if (input.companyId !== undefined) data.companyId = input.companyId;
        if (input.contactId !== undefined) data.contactId = input.contactId;
        if (input.ownerId !== undefined) data.ownerId = input.ownerId;

        const result = await tx.deal.updateMany({
          where: {
            id,
            organizationId: actor.organizationId,
            deletedAt: null,
            version: input.version,
          },
          data,
        });
        if (result.count !== 1) throw new VersionConflictError(input.version, current.version);

        const updated = await this.requireDeal(tx, actor, id);
        const dto = toDto(updated);
        const valueChanged =
          (input.value !== undefined && dto.value !== current.value.toString()) ||
          (input.currency !== undefined && dto.currency !== current.currency);
        await this.auditLog.record(tx, {
          organizationId: actor.organizationId,
          actorId: actor.userId,
          actorRole: actor.role,
          action: valueChanged ? "DEAL_VALUE_UPDATED" : "DEAL_UPDATED",
          entityType: "DEAL",
          entityId: id,
          beforeJson: auditJson(toDto(current)),
          afterJson: auditJson(dto),
          ...meta,
        });
        return { dto, previousStatus: current.status };
      });

      const updatedDto = txResult.dto;
      this.eventBus?.emitToRoom(orgPipelineRoom(actor.organizationId), "deal:updated", {
        organizationId: actor.organizationId,
        actorId: actor.userId,
        version: updatedDto.version,
        payload: {
          dealId: updatedDto.id,
          stageId: updatedDto.stageId,
          version: updatedDto.version,
        },
      });

      if (txResult.previousStatus === "WON" || updatedDto.status === "WON") {
        this.eventBus?.emitToRoom(orgPipelineRoom(actor.organizationId), "quota:updated", {
          organizationId: actor.organizationId,
          actorId: actor.userId,
          version: updatedDto.version,
          payload: {
            organizationId: actor.organizationId,
            userId: updatedDto.ownerId,
            periodStart: (updatedDto.closedAt ?? new Date()).toISOString(),
          },
        });
      }

      return updatedDto;
    } catch (error) {
      mapUniqueViolation(error, "A deal with conflicting unique details already exists");
    }
  }

  async softDelete(
    actor: AuthContext,
    id: string,
    version: number,
    meta: RequestMeta = {},
  ): Promise<DealDeleteResult> {
    assertPermission(actor.role, Permission.DEALS_DELETE);
    const deleted = await this.prisma.$transaction(async (tx) => {
      const current = await this.requireDeal(tx, actor, id);
      if (current.version !== version) throw new VersionConflictError(version, current.version);
      const deletedAt = new Date();
      const result = await tx.deal.updateMany({
        where: { id, organizationId: actor.organizationId, deletedAt: null, version },
        data: { deletedAt, deletedById: actor.userId, version: { increment: 1 } },
      });
      if (result.count !== 1) throw new VersionConflictError(version, current.version);
      const out = {
        id,
        deletedAt,
        version: version + 1,
        wasWon: current.status === "WON",
        ownerId: current.ownerId,
      };
      await this.auditLog.record(tx, {
        organizationId: actor.organizationId,
        actorId: actor.userId,
        actorRole: actor.role,
        action: "DEAL_SOFT_DELETED",
        entityType: "DEAL",
        entityId: id,
        beforeJson: auditJson(toDto(current)),
        afterJson: { id, deletedAt: deletedAt.toISOString(), version: version + 1 },
        ...meta,
      });
      return out;
    });

    this.eventBus?.emitToRoom(orgPipelineRoom(actor.organizationId), "deal:deleted", {
      organizationId: actor.organizationId,
      actorId: actor.userId,
      version: deleted.version,
      payload: { dealId: deleted.id },
    });

    if (deleted.wasWon) {
      this.eventBus?.emitToRoom(orgPipelineRoom(actor.organizationId), "quota:updated", {
        organizationId: actor.organizationId,
        actorId: actor.userId,
        version: deleted.version,
        payload: {
          organizationId: actor.organizationId,
          userId: deleted.ownerId,
          periodStart: new Date().toISOString(),
        },
      });
    }

    return { id: deleted.id, deletedAt: deleted.deletedAt, version: deleted.version };
  }
}
