import {
  BadRequestError,
  NotFoundError,
  Permission,
  VersionConflictError,
  assertPermission,
  clampPageSize,
  convertToBaseCurrency,
  roundMoney,
  toDecimal,
} from "@bizpilot/shared";
import { Prisma, type BizPilotPrismaClient } from "@bizpilot/database";
import type { AuthContext } from "../../types/express.d.js";
import { mapUniqueViolation, type RequestMeta } from "../common/request-meta.js";
import type { AuditLogService } from "../audit-recycle/audit-log.service.js";
import type {
  CreateDealInput,
  DealDeleteResult,
  DealDto,
  DealListFilters,
  DealListResult,
  DealPagination,
  UpdateDealInput,
} from "./deal.interface.js";

type DealRecord = Prisma.DealGetPayload<Record<string, never>>;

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
    companyId: record.companyId,
    contactId: record.contactId,
    ownerId: record.ownerId,
    version: record.version,
    deletedAt: record.deletedAt,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

function auditJson(record: DealDto): Record<string, unknown> {
  return {
    ...record,
    expectedCloseDate: record.expectedCloseDate?.toISOString() ?? null,
    stageEnteredAt: record.stageEnteredAt?.toISOString() ?? null,
    deletedAt: record.deletedAt?.toISOString() ?? null,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
  };
}

export class DealService {
  constructor(
    private readonly prisma: BizPilotPrismaClient,
    private readonly auditLog: AuditLogService,
    private readonly maxPageSize: number,
  ) {}

  private async assertStage(tx: Prisma.TransactionClient, organizationId: string, stageId: string) {
    const stage = await tx.pipelineStage.findFirst({
      where: { id: stageId, organizationId, isActive: true },
      select: { id: true },
    });
    if (!stage)
      throw new NotFoundError("Active pipeline stage not found in organization", { stageId });
  }

  private async assertOwner(
    tx: Prisma.TransactionClient,
    organizationId: string,
    ownerId?: string | null,
  ) {
    if (!ownerId) return;
    const user = await tx.user.findFirst({
      where: { id: ownerId, organizationId, status: "ACTIVE" },
      select: { id: true },
    });
    if (!user) throw new NotFoundError("Deal owner not found in organization", { ownerId });
  }

  private async assertLinks(
    tx: Prisma.TransactionClient,
    organizationId: string,
    companyId?: string | null,
    contactId?: string | null,
  ) {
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
    tx: Prisma.TransactionClient,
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

  private async requireDeal(
    tx: Prisma.TransactionClient,
    organizationId: string,
    id: string,
  ): Promise<DealRecord> {
    const deal = await tx.deal.findFirst({ where: { id, organizationId, deletedAt: null } });
    if (!deal) throw new NotFoundError("Deal not found", { dealId: id });
    return deal;
  }

  async create(
    actor: AuthContext,
    input: CreateDealInput,
    meta: RequestMeta = {},
  ): Promise<DealDto> {
    assertPermission(actor.role, Permission.DEALS_WRITE);
    try {
      return await this.prisma.$transaction(async (tx) => {
        await this.assertStage(tx, actor.organizationId, input.stageId);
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

        const deal = await tx.deal.create({
          data: {
            organizationId: actor.organizationId,
            title: input.title,
            value,
            amount: value,
            exchangeRateToBase,
            baseAmount,
            currency,
            status: input.status ?? "OPEN",
            expectedCloseDate: input.expectedCloseDate ?? null,
            stageId: input.stageId,
            position,
            stageEnteredAt,
            companyId: input.companyId ?? null,
            contactId: input.contactId ?? null,
            ownerId: input.ownerId ?? null,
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
    } catch (error) {
      mapUniqueViolation(error, "A deal with conflicting unique details already exists");
    }
  }

  async getById(actor: AuthContext, id: string): Promise<DealDto> {
    assertPermission(actor.role, Permission.DEALS_READ);
    const deal = await this.prisma.deal.findFirst({
      where: { id, organizationId: actor.organizationId, deletedAt: null },
    });
    if (!deal) throw new NotFoundError("Deal not found", { dealId: id });
    return toDto(deal);
  }

  async list(
    actor: AuthContext,
    filters: DealListFilters = {},
    pagination: DealPagination = { page: 1, pageSize: 25 },
  ): Promise<DealListResult> {
    assertPermission(actor.role, Permission.DEALS_READ);
    const page = Math.max(1, Math.trunc(pagination.page));
    const pageSize = clampPageSize(pagination.pageSize, this.maxPageSize);
    const where: Prisma.DealWhereInput = {
      organizationId: actor.organizationId,
      deletedAt: null,
      ...(filters.status ? { status: filters.status } : {}),
      ...(filters.stageId ? { stageId: filters.stageId } : {}),
      ...(filters.companyId ? { companyId: filters.companyId } : {}),
      ...(filters.contactId ? { contactId: filters.contactId } : {}),
      ...(filters.ownerId ? { ownerId: filters.ownerId } : {}),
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

  async update(
    actor: AuthContext,
    id: string,
    input: UpdateDealInput,
    meta: RequestMeta = {},
  ): Promise<DealDto> {
    assertPermission(actor.role, Permission.DEALS_WRITE);
    if (input.stageId !== undefined) assertPermission(actor.role, Permission.DEALS_MOVE);
    try {
      return await this.prisma.$transaction(async (tx) => {
        const current = await this.requireDeal(tx, actor.organizationId, id);
        if (current.version !== input.version)
          throw new VersionConflictError(input.version, current.version);
        if (input.stageId !== undefined)
          await this.assertStage(tx, actor.organizationId, input.stageId);
        await this.assertOwner(tx, actor.organizationId, input.ownerId);
        await this.assertLinks(tx, actor.organizationId, input.companyId, input.contactId);

        const data: Prisma.DealUpdateManyMutationInput & {
          stageId?: string;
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
        if (input.status !== undefined) data.status = input.status;
        if (input.expectedCloseDate !== undefined) data.expectedCloseDate = input.expectedCloseDate;
        const stageChanged = input.stageId !== undefined && input.stageId !== current.stageId;
        const now = new Date();
        if (input.stageId !== undefined) {
          data.stageId = input.stageId;
          if (stageChanged) data.stageEnteredAt = now;
        }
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

        if (stageChanged && input.stageId) {
          const durationInPreviousStageSeconds = current.stageEnteredAt
            ? Math.max(0, Math.floor((now.getTime() - current.stageEnteredAt.getTime()) / 1000))
            : null;
          await tx.dealStageHistory.create({
            data: {
              organizationId: actor.organizationId,
              dealId: id,
              fromStageId: current.stageId,
              toStageId: input.stageId,
              movedById: actor.userId,
              durationInPreviousStageSeconds,
              movedAt: now,
            },
          });
        }

        const updated = await this.requireDeal(tx, actor.organizationId, id);
        const dto = toDto(updated);
        await this.auditLog.record(tx, {
          organizationId: actor.organizationId,
          actorId: actor.userId,
          actorRole: actor.role,
          action: "DEAL_UPDATED",
          entityType: "DEAL",
          entityId: id,
          beforeJson: auditJson(toDto(current)),
          afterJson: auditJson(dto),
          ...meta,
        });
        return dto;
      });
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
    return this.prisma.$transaction(async (tx) => {
      const current = await this.requireDeal(tx, actor.organizationId, id);
      if (current.version !== version) throw new VersionConflictError(version, current.version);
      const deletedAt = new Date();
      const result = await tx.deal.updateMany({
        where: { id, organizationId: actor.organizationId, deletedAt: null, version },
        data: { deletedAt, deletedById: actor.userId, version: { increment: 1 } },
      });
      if (result.count !== 1) throw new VersionConflictError(version, current.version);
      const deleted = { id, deletedAt, version: version + 1 };
      await this.auditLog.record(tx, {
        organizationId: actor.organizationId,
        actorId: actor.userId,
        actorRole: actor.role,
        action: "DEAL_SOFT_DELETED",
        entityType: "DEAL",
        entityId: id,
        beforeJson: auditJson(toDto(current)),
        afterJson: deleted,
        ...meta,
      });
      return deleted;
    });
  }
}
