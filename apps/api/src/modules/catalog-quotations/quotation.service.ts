import { randomBytes, randomUUID } from "node:crypto";
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  Permission,
  assertPermission,
  calcLineAmounts,
  convertToBaseCurrency,
  hasPermission,
  orgPipelineRoom,
  rolePoliciesSchema,
  roundMoney,
  sumDecimals,
  toDecimal,
  type QuotationStatus,
} from "@bizpilot/shared";
import {
  Prisma,
  formatQuotationNumber,
  nextOrgSequence,
  type BizPilotPrismaClient,
  type CatalogItem,
  type Quotation,
  type QuotationLineItem,
} from "@bizpilot/database";
import { fileTypeFromBuffer } from "file-type";
import type { Logger } from "pino";
import type {
  PdfEngineService,
  QuotationPdfPayload,
} from "../../infrastructure/pdf/pdf-engine.service.js";
import type { StorageProvider } from "../../infrastructure/storage/storage.interface.js";
import type { RealtimeEventBus } from "../../realtime/event-bus.js";
import type { AuthContext } from "../../types/express.d.js";
import type { AuditLogService } from "../audit-recycle/audit-log.service.js";
import { getRepVisibilityWhere } from "../common/rep-visibility.js";
import { isPrismaUniqueViolation, type RequestMeta } from "../common/request-meta.js";
import type {
  CreateQuotationInput,
  QuotationLineItemInput,
  ReviseQuotationInput,
} from "./quotation.schema.js";

export interface QuotationLineItemDto {
  id: string;
  quotationId: string;
  catalogItemId: string | null;
  sortOrder: number;
  skuSnapshot: string | null;
  nameSnapshot: string;
  descriptionSnapshot: string | null;
  unitSnapshot: string;
  quantity: string;
  unitPrice: string;
  discountPercent: string;
  taxRate: string;
  lineSubtotal: string;
  lineDiscount: string;
  lineTax: string;
  lineTotal: string;
}

export interface QuotationDto {
  id: string;
  organizationId: string;
  quoteGroupId: string;
  quoteNumber: string;
  version: number;
  publicShareToken: string | null;
  dealId: string;
  contactId: string | null;
  companyId: string | null;
  createdById: string;
  status: QuotationStatus;
  currency: string;
  exchangeRateToBase: string;
  subtotal: string;
  discountTotal: string;
  taxTotal: string;
  grandTotal: string;
  grandTotalBase: string;
  validUntil: Date | null;
  paymentTerms: string | null;
  notes: string | null;
  syncDealAmount: boolean;
  deletedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

interface DiscountOverrideRecord {
  lineIndex: number;
  name: string;
  catalogItemId: string | null;
  requestedPercent: string;
  catalogCapPercent: string | null;
  roleCapPercent: string | null;
}

interface ComputedLineItem {
  catalogItemId: string | null;
  sortOrder: number;
  skuSnapshot: string | null;
  nameSnapshot: string;
  descriptionSnapshot: string | null;
  unitSnapshot: string;
  quantity: Prisma.Decimal;
  unitPrice: Prisma.Decimal;
  discountPercent: Prisma.Decimal;
  taxRate: Prisma.Decimal;
  lineSubtotal: Prisma.Decimal;
  lineDiscount: Prisma.Decimal;
  lineTax: Prisma.Decimal;
  lineTotal: Prisma.Decimal;
}

function toDto(record: Quotation): QuotationDto {
  return {
    id: record.id,
    organizationId: record.organizationId,
    quoteGroupId: record.quoteGroupId,
    quoteNumber: record.quoteNumber,
    version: record.version,
    publicShareToken: record.publicShareToken,
    dealId: record.dealId,
    contactId: record.contactId,
    companyId: record.companyId,
    createdById: record.createdById,
    status: record.status,
    currency: record.currency,
    exchangeRateToBase: record.exchangeRateToBase.toFixed(6),
    subtotal: record.subtotal.toFixed(2),
    discountTotal: record.discountTotal.toFixed(2),
    taxTotal: record.taxTotal.toFixed(2),
    grandTotal: record.grandTotal.toFixed(2),
    grandTotalBase: record.grandTotalBase.toFixed(2),
    validUntil: record.validUntil,
    paymentTerms: record.paymentTerms,
    notes: record.notes,
    syncDealAmount: record.syncDealAmount,
    deletedAt: record.deletedAt,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

export function toLineItemDto(record: QuotationLineItem): QuotationLineItemDto {
  return {
    id: record.id,
    quotationId: record.quotationId,
    catalogItemId: record.catalogItemId,
    sortOrder: record.sortOrder,
    skuSnapshot: record.skuSnapshot,
    nameSnapshot: record.nameSnapshot,
    descriptionSnapshot: record.descriptionSnapshot,
    unitSnapshot: record.unitSnapshot,
    quantity: record.quantity.toFixed(3),
    unitPrice: record.unitPrice.toFixed(2),
    discountPercent: record.discountPercent.toFixed(2),
    taxRate: record.taxRate.toFixed(2),
    lineSubtotal: record.lineSubtotal.toFixed(2),
    lineDiscount: record.lineDiscount.toFixed(2),
    lineTax: record.lineTax.toFixed(2),
    lineTotal: record.lineTotal.toFixed(2),
  };
}

const ALLOWED_STATUS_TRANSITIONS: Readonly<Record<QuotationStatus, readonly QuotationStatus[]>> = {
  DRAFT: ["DRAFT", "SENT", "REJECTED", "EXPIRED"],
  SENT: ["SENT", "VIEWED", "ACCEPTED", "REJECTED", "EXPIRED"],
  VIEWED: ["VIEWED", "ACCEPTED", "REJECTED", "EXPIRED"],
  ACCEPTED: ["ACCEPTED"],
  REJECTED: ["REJECTED", "DRAFT"],
  EXPIRED: ["EXPIRED", "DRAFT"],
};

export class QuotationService {
  constructor(
    private readonly prisma: BizPilotPrismaClient,
    private readonly auditLog: AuditLogService,
    private readonly storage: StorageProvider,
    private readonly pdfEngine: PdfEngineService,
    private readonly eventBus: RealtimeEventBus,
    private readonly logger: Logger,
  ) {}

  private async resolveExchangeRate(
    tx: Prisma.TransactionClient,
    organizationId: string,
    currency: string,
    defaultCurrency: string,
  ): Promise<string> {
    if (currency === defaultCurrency) {
      return "1.000000";
    }
    const rate = await tx.organizationCurrencyRate.findUnique({
      where: {
        organizationId_currencyCode: {
          organizationId,
          currencyCode: currency,
        },
      },
      select: { rateToBase: true },
    });
    if (!rate) {
      throw new BadRequestError(
        `No exchange rate configured for currency "${currency}" to base currency "${defaultCurrency}"`,
        { currency, defaultCurrency },
      );
    }
    return rate.rateToBase.toFixed(6);
  }

  private async computeLineItemsAndValidateDiscounts(
    tx: Prisma.TransactionClient,
    actor: AuthContext,
    rawLines: QuotationLineItemInput[],
    defaultTaxRate: string,
    rolePoliciesRaw: unknown,
  ): Promise<{
    computed: ComputedLineItem[];
    subtotal: Prisma.Decimal;
    discountTotal: Prisma.Decimal;
    taxTotal: Prisma.Decimal;
    grandTotal: Prisma.Decimal;
    overrides: DiscountOverrideRecord[];
  }> {
    const parsedPolicies = rolePoliciesSchema.parse(rolePoliciesRaw);
    const canOverride = hasPermission(actor.role, Permission.QUOTATIONS_OVERRIDE_DISCOUNT);
    const roleCap =
      actor.role === "REP"
        ? toDecimal(parsedPolicies.repMaxDiscountPercent)
        : actor.role === "MANAGER"
          ? toDecimal(parsedPolicies.managerMaxDiscountPercent)
          : toDecimal("100");

    const catalogIds = Array.from(
      new Set(rawLines.map((line) => line.catalogItemId).filter((id): id is string => Boolean(id))),
    );
    const catalogItems =
      catalogIds.length > 0
        ? await tx.catalogItem.findMany({
            where: {
              organizationId: actor.organizationId,
              deletedAt: null,
              isActive: true,
              id: { in: catalogIds },
            },
          })
        : [];
    const catalogMap = new Map<string, CatalogItem>(catalogItems.map((item) => [item.id, item]));

    for (const id of catalogIds) {
      if (!catalogMap.has(id)) {
        throw new NotFoundError("Catalog item not found or inactive", { catalogItemId: id });
      }
    }

    const computed: ComputedLineItem[] = [];
    const overrides: DiscountOverrideRecord[] = [];

    for (let i = 0; i < rawLines.length; i += 1) {
      const line = rawLines[i]!;
      const catalogItem = line.catalogItemId ? catalogMap.get(line.catalogItemId) : undefined;

      const name = line.name?.trim() || catalogItem?.name;
      const unit = line.unit?.trim() || catalogItem?.unit;
      const unitPriceStr = line.unitPrice ?? catalogItem?.unitPrice.toFixed(2);
      if (!name || !unit || unitPriceStr === undefined) {
        throw new BadRequestError(
          `Line item ${i + 1} requires name, unit, and unitPrice (or a valid catalogItemId)`,
        );
      }

      const taxRateStr = line.taxRate ?? catalogItem?.defaultTaxRate.toFixed(2) ?? defaultTaxRate;
      const discountPercentStr = line.discountPercent ?? "0.00";
      const requestedDiscount = toDecimal(discountPercentStr);

      const catalogCap = catalogItem ? toDecimal(catalogItem.maxDiscountPercent.toFixed(2)) : null;
      const exceedsCatalogCap = catalogCap !== null && requestedDiscount.greaterThan(catalogCap);
      const exceedsRoleCap = requestedDiscount.greaterThan(roleCap);

      if (actor.role === "REP") {
        if (exceedsCatalogCap) {
          throw new ForbiddenError(
            `Discount ${requestedDiscount.toFixed(2)}% on "${name}" exceeds catalog limit of ${catalogCap!.toFixed(2)}%`,
            {
              lineIndex: i,
              catalogItemId: catalogItem?.id,
              maxDiscountPercent: catalogCap!.toFixed(2),
            },
          );
        }
        if (exceedsRoleCap) {
          throw new ForbiddenError(
            `Discount ${requestedDiscount.toFixed(2)}% on "${name}" exceeds REP limit of ${roleCap.toFixed(2)}%`,
            { lineIndex: i, roleMaxDiscountPercent: roleCap.toFixed(2) },
          );
        }
      } else if (actor.role === "MANAGER") {
        if (exceedsRoleCap) {
          throw new ForbiddenError(
            `Discount ${requestedDiscount.toFixed(2)}% on "${name}" exceeds MANAGER limit of ${roleCap.toFixed(2)}%`,
            { lineIndex: i, roleMaxDiscountPercent: roleCap.toFixed(2) },
          );
        }
        if (exceedsCatalogCap && canOverride) {
          overrides.push({
            lineIndex: i,
            name,
            catalogItemId: catalogItem?.id ?? null,
            requestedPercent: requestedDiscount.toFixed(2),
            catalogCapPercent: catalogCap!.toFixed(2),
            roleCapPercent: roleCap.toFixed(2),
          });
        }
      } else if (
        actor.role === "ADMIN" &&
        (exceedsCatalogCap ||
          requestedDiscount.greaterThan(toDecimal(parsedPolicies.managerMaxDiscountPercent)))
      ) {
        overrides.push({
          lineIndex: i,
          name,
          catalogItemId: catalogItem?.id ?? null,
          requestedPercent: requestedDiscount.toFixed(2),
          catalogCapPercent: catalogCap ? catalogCap.toFixed(2) : null,
          roleCapPercent: toDecimal(parsedPolicies.managerMaxDiscountPercent).toFixed(2),
        });
      }

      const amounts = calcLineAmounts({
        quantity: line.quantity,
        unitPrice: unitPriceStr,
        discountPercent: discountPercentStr,
        taxRate: taxRateStr,
      });

      computed.push({
        catalogItemId: catalogItem?.id ?? null,
        sortOrder: i,
        skuSnapshot: line.sku ?? catalogItem?.sku ?? null,
        nameSnapshot: name,
        descriptionSnapshot: line.description ?? catalogItem?.description ?? null,
        unitSnapshot: unit,
        quantity: new Prisma.Decimal(toDecimal(line.quantity).toDecimalPlaces(3).toFixed(3)),
        unitPrice: new Prisma.Decimal(roundMoney(unitPriceStr, 2).toFixed(2)),
        discountPercent: new Prisma.Decimal(roundMoney(discountPercentStr, 2).toFixed(2)),
        taxRate: new Prisma.Decimal(roundMoney(taxRateStr, 2).toFixed(2)),
        lineSubtotal: new Prisma.Decimal(amounts.lineSubtotal.toFixed(2)),
        lineDiscount: new Prisma.Decimal(amounts.lineDiscount.toFixed(2)),
        lineTax: new Prisma.Decimal(amounts.lineTax.toFixed(2)),
        lineTotal: new Prisma.Decimal(amounts.lineTotal.toFixed(2)),
      });
    }

    const subtotal = new Prisma.Decimal(
      sumDecimals(computed.map((l) => l.lineSubtotal.toFixed(2))).toFixed(2),
    );
    const discountTotal = new Prisma.Decimal(
      sumDecimals(computed.map((l) => l.lineDiscount.toFixed(2))).toFixed(2),
    );
    const taxTotal = new Prisma.Decimal(
      sumDecimals(computed.map((l) => l.lineTax.toFixed(2))).toFixed(2),
    );
    const grandTotal = new Prisma.Decimal(
      sumDecimals(computed.map((l) => l.lineTotal.toFixed(2))).toFixed(2),
    );

    return { computed, subtotal, discountTotal, taxTotal, grandTotal, overrides };
  }

  async listByDeal(actor: AuthContext, dealId: string): Promise<QuotationDto[]> {
    assertPermission(actor.role, Permission.QUOTATIONS_READ);
    const visibility = await getRepVisibilityWhere(this.prisma, actor);

    const deal = await this.prisma.deal.findFirst({
      where: {
        id: dealId,
        organizationId: actor.organizationId,
        deletedAt: null,
        ...(visibility.ownerId ? { ownerId: visibility.ownerId } : {}),
      },
      select: { id: true },
    });
    if (!deal) {
      throw new NotFoundError("Deal not found", { dealId });
    }

    const rows = await this.prisma.quotation.findMany({
      where: {
        organizationId: actor.organizationId,
        dealId,
        deletedAt: null,
      },
      orderBy: [{ createdAt: "desc" }, { version: "desc" }],
    });
    return rows.map(toDto);
  }

  async getById(actor: AuthContext, id: string): Promise<QuotationDto> {
    assertPermission(actor.role, Permission.QUOTATIONS_READ);
    const visibility = await getRepVisibilityWhere(this.prisma, actor);

    const quotation = await this.prisma.quotation.findFirst({
      where: {
        id,
        organizationId: actor.organizationId,
        deletedAt: null,
        ...(visibility.ownerId ? { deal: { ownerId: visibility.ownerId } } : {}),
      },
    });
    if (!quotation) {
      throw new NotFoundError("Quotation not found", { id });
    }
    return toDto(quotation);
  }

  async create(
    actor: AuthContext,
    input: CreateQuotationInput,
    meta: RequestMeta = {},
  ): Promise<QuotationDto> {
    assertPermission(actor.role, Permission.QUOTATIONS_WRITE);

    const txResult = await this.prisma.$transaction(
      async (tx) => {
        const visibility = await getRepVisibilityWhere(tx, actor);
        const deal = await tx.deal.findFirst({
          where: {
            id: input.dealId,
            organizationId: actor.organizationId,
            deletedAt: null,
            ...(visibility.ownerId ? { ownerId: visibility.ownerId } : {}),
          },
        });
        if (!deal) {
          throw new NotFoundError("Deal not found", { dealId: input.dealId });
        }

        const companyId = input.companyId === undefined ? deal.companyId : input.companyId;
        const contactId = input.contactId === undefined ? deal.contactId : input.contactId;

        if (companyId) {
          const company = await tx.company.findFirst({
            where: { id: companyId, organizationId: actor.organizationId, deletedAt: null },
            select: { id: true },
          });
          if (!company) throw new NotFoundError("Company not found", { companyId });
        }
        if (contactId) {
          const contact = await tx.contact.findFirst({
            where: { id: contactId, organizationId: actor.organizationId, deletedAt: null },
            select: { id: true },
          });
          if (!contact) throw new NotFoundError("Contact not found", { contactId });
        }

        const settings = await tx.organizationSettings.findUnique({
          where: { organizationId: actor.organizationId },
        });
        if (!settings) {
          throw new NotFoundError("Organization settings not found");
        }

        const currency = input.currency ?? deal.currency ?? settings.defaultCurrency;
        const exchangeRateToBase = await this.resolveExchangeRate(
          tx,
          actor.organizationId,
          currency,
          settings.defaultCurrency,
        );

        const lineResult = await this.computeLineItemsAndValidateDiscounts(
          tx,
          actor,
          input.lineItems,
          settings.defaultTaxRate.toFixed(2),
          settings.rolePoliciesJson,
        );

        const grandTotalBase = new Prisma.Decimal(
          convertToBaseCurrency(lineResult.grandTotal.toFixed(2), exchangeRateToBase).toFixed(2),
        );

        // Atomic sequential numbering inside the transaction: QT-YYYY-NNNN
        const currentYear = new Date().getUTCFullYear();
        const sequenceValue = await nextOrgSequence(
          tx,
          actor.organizationId,
          "QUOTATION",
          currentYear,
        );
        const quoteNumber = formatQuotationNumber(currentYear, sequenceValue);
        const quoteGroupId = randomUUID();

        const created = await tx.quotation.create({
          data: {
            organizationId: actor.organizationId,
            quoteGroupId,
            quoteNumber,
            version: 1,
            dealId: deal.id,
            companyId,
            contactId,
            createdById: actor.userId,
            status: "DRAFT",
            currency,
            exchangeRateToBase: new Prisma.Decimal(exchangeRateToBase),
            subtotal: lineResult.subtotal,
            discountTotal: lineResult.discountTotal,
            taxTotal: lineResult.taxTotal,
            grandTotal: lineResult.grandTotal,
            grandTotalBase,
            validUntil: input.validUntil ? new Date(`${input.validUntil}T00:00:00.000Z`) : null,
            paymentTerms: input.paymentTerms ?? null,
            notes: input.notes ?? null,
            syncDealAmount: input.syncDealAmount ?? false,
            lineItems: {
              create: lineResult.computed,
            },
          },
        });

        let syncedDealVersion: number | null = null;
        if (input.syncDealAmount) {
          const updatedDeal = await tx.deal.update({
            where: { id: deal.id },
            data: {
              value: lineResult.grandTotal,
              amount: lineResult.grandTotal,
              currency,
              exchangeRateToBase: new Prisma.Decimal(exchangeRateToBase),
              baseAmount: grandTotalBase,
              version: { increment: 1 },
            },
            select: { version: true, status: true },
          });
          syncedDealVersion = updatedDeal.version;
        }

        await tx.activity.create({
          data: {
            organizationId: actor.organizationId,
            type: "QUOTATION_EVENT",
            subject: `Quotation ${quoteNumber} (v1) created`,
            body: `Total: ${currency} ${lineResult.grandTotal.toFixed(2)}`,
            actorId: actor.userId,
            authorId: actor.userId,
            dealId: deal.id,
            companyId,
            contactId,
            metadataJson: {
              quotationId: created.id,
              quoteNumber,
              version: 1,
              grandTotal: lineResult.grandTotal.toFixed(2),
              currency,
            } as Prisma.InputJsonValue,
          },
        });

        if (lineResult.overrides.length > 0) {
          await this.auditLog.record(tx, {
            organizationId: actor.organizationId,
            actorId: actor.userId,
            actorRole: actor.role,
            action: "QUOTATION_DISCOUNT_OVERRIDDEN",
            entityType: "QUOTATION",
            entityId: created.id,
            afterJson: {
              quoteNumber,
              version: 1,
              overrideReason: input.overrideReason ?? null,
              overrides: lineResult.overrides,
            },
            ...meta,
          });
        }

        await this.auditLog.record(tx, {
          organizationId: actor.organizationId,
          actorId: actor.userId,
          actorRole: actor.role,
          action: "QUOTATION_CREATED",
          entityType: "QUOTATION",
          entityId: created.id,
          afterJson: toDto(created) as unknown as Record<string, unknown>,
          ...meta,
        });

        return {
          quotation: toDto(created),
          dealId: deal.id,
          dealStageId: deal.stageId,
          dealOwnerId: deal.ownerId,
          dealStatus: deal.status,
          syncedDealVersion,
        };
      },
      { maxWait: 15_000, timeout: 15_000 },
    );

    if (txResult.syncedDealVersion !== null) {
      this.eventBus.emitToRoom(orgPipelineRoom(actor.organizationId), "deal:updated", {
        organizationId: actor.organizationId,
        actorId: actor.userId,
        version: txResult.syncedDealVersion,
        payload: {
          dealId: txResult.dealId,
          stageId: txResult.dealStageId,
          version: txResult.syncedDealVersion,
        },
      });
      if (txResult.dealStatus === "WON") {
        this.eventBus.emitToRoom(orgPipelineRoom(actor.organizationId), "quota:updated", {
          organizationId: actor.organizationId,
          actorId: actor.userId,
          version: txResult.syncedDealVersion,
          payload: {
            organizationId: actor.organizationId,
            userId: txResult.dealOwnerId,
            periodStart: new Date().toISOString().slice(0, 10),
          },
        });
      }
    }

    return txResult.quotation;
  }

  async revise(
    actor: AuthContext,
    input: ReviseQuotationInput,
    meta: RequestMeta = {},
    retried = false,
  ): Promise<QuotationDto> {
    assertPermission(actor.role, Permission.QUOTATIONS_WRITE);

    try {
      const txResult = await this.prisma.$transaction(
        async (tx) => {
          const visibility = await getRepVisibilityWhere(tx, actor);
          const source = await tx.quotation.findFirst({
            where: {
              id: input.sourceQuotationId,
              organizationId: actor.organizationId,
              deletedAt: null,
              ...(visibility.ownerId ? { deal: { ownerId: visibility.ownerId } } : {}),
            },
          });
          if (!source) {
            throw new NotFoundError("Source quotation not found", {
              sourceQuotationId: input.sourceQuotationId,
            });
          }

          // Serialize version increment within the quoteGroupId
          await tx.$queryRaw`
            SELECT "id" FROM "Quotation"
            WHERE "organizationId" = ${actor.organizationId}::uuid
              AND "quoteGroupId" = ${source.quoteGroupId}::uuid
            FOR UPDATE
          `;

          const latest = await tx.quotation.findFirstOrThrow({
            where: {
              organizationId: actor.organizationId,
              quoteGroupId: source.quoteGroupId,
            },
            orderBy: { version: "desc" },
            select: { version: true },
          });
          const nextVersion = latest.version + 1;

          const settings = await tx.organizationSettings.findUnique({
            where: { organizationId: actor.organizationId },
          });
          if (!settings) {
            throw new NotFoundError("Organization settings not found");
          }

          const currency = input.currency ?? source.currency;
          const exchangeRateToBase = await this.resolveExchangeRate(
            tx,
            actor.organizationId,
            currency,
            settings.defaultCurrency,
          );

          const lineResult = await this.computeLineItemsAndValidateDiscounts(
            tx,
            actor,
            input.lineItems,
            settings.defaultTaxRate.toFixed(2),
            settings.rolePoliciesJson,
          );

          const grandTotalBase = new Prisma.Decimal(
            convertToBaseCurrency(lineResult.grandTotal.toFixed(2), exchangeRateToBase).toFixed(2),
          );

          const created = await tx.quotation.create({
            data: {
              organizationId: actor.organizationId,
              quoteGroupId: source.quoteGroupId,
              quoteNumber: source.quoteNumber,
              version: nextVersion,
              dealId: source.dealId,
              companyId: source.companyId,
              contactId: source.contactId,
              createdById: actor.userId,
              status: "DRAFT",
              currency,
              exchangeRateToBase: new Prisma.Decimal(exchangeRateToBase),
              subtotal: lineResult.subtotal,
              discountTotal: lineResult.discountTotal,
              taxTotal: lineResult.taxTotal,
              grandTotal: lineResult.grandTotal,
              grandTotalBase,
              validUntil:
                input.validUntil !== undefined
                  ? input.validUntil
                    ? new Date(`${input.validUntil}T00:00:00.000Z`)
                    : null
                  : source.validUntil,
              paymentTerms:
                input.paymentTerms !== undefined ? input.paymentTerms : source.paymentTerms,
              notes: input.notes !== undefined ? input.notes : source.notes,
              syncDealAmount: input.syncDealAmount ?? false,
              lineItems: {
                create: lineResult.computed,
              },
            },
          });

          let syncedDealVersion: number | null = null;
          let syncedDealStatus: string | null = null;
          let syncedDealStageId = "";
          let syncedDealOwnerId: string | null = null;
          if (input.syncDealAmount) {
            const updatedDeal = await tx.deal.update({
              where: { id: source.dealId },
              data: {
                value: lineResult.grandTotal,
                amount: lineResult.grandTotal,
                currency,
                exchangeRateToBase: new Prisma.Decimal(exchangeRateToBase),
                baseAmount: grandTotalBase,
                version: { increment: 1 },
              },
              select: { version: true, status: true, stageId: true, ownerId: true },
            });
            syncedDealVersion = updatedDeal.version;
            syncedDealStatus = updatedDeal.status;
            syncedDealStageId = updatedDeal.stageId;
            syncedDealOwnerId = updatedDeal.ownerId;
          }

          await tx.activity.create({
            data: {
              organizationId: actor.organizationId,
              type: "QUOTATION_EVENT",
              subject: `Quotation ${source.quoteNumber} revised (v${nextVersion})`,
              body: `Total: ${currency} ${lineResult.grandTotal.toFixed(2)}`,
              actorId: actor.userId,
              authorId: actor.userId,
              dealId: source.dealId,
              companyId: source.companyId,
              contactId: source.contactId,
              metadataJson: {
                quotationId: created.id,
                sourceQuotationId: source.id,
                quoteNumber: source.quoteNumber,
                version: nextVersion,
                grandTotal: lineResult.grandTotal.toFixed(2),
                currency,
              } as Prisma.InputJsonValue,
            },
          });

          if (lineResult.overrides.length > 0) {
            await this.auditLog.record(tx, {
              organizationId: actor.organizationId,
              actorId: actor.userId,
              actorRole: actor.role,
              action: "QUOTATION_DISCOUNT_OVERRIDDEN",
              entityType: "QUOTATION",
              entityId: created.id,
              afterJson: {
                quoteNumber: source.quoteNumber,
                version: nextVersion,
                overrideReason: input.overrideReason ?? null,
                overrides: lineResult.overrides,
              },
              ...meta,
            });
          }

          await this.auditLog.record(tx, {
            organizationId: actor.organizationId,
            actorId: actor.userId,
            actorRole: actor.role,
            action: "QUOTATION_REVISED",
            entityType: "QUOTATION",
            entityId: created.id,
            beforeJson: { sourceQuotationId: source.id, version: source.version },
            afterJson: toDto(created) as unknown as Record<string, unknown>,
            ...meta,
          });

          return {
            quotation: toDto(created),
            dealId: source.dealId,
            syncedDealVersion,
            syncedDealStatus,
            syncedDealStageId,
            syncedDealOwnerId,
          };
        },
        { maxWait: 15_000, timeout: 15_000 },
      );

      if (txResult.syncedDealVersion !== null) {
        this.eventBus.emitToRoom(orgPipelineRoom(actor.organizationId), "deal:updated", {
          organizationId: actor.organizationId,
          actorId: actor.userId,
          version: txResult.syncedDealVersion,
          payload: {
            dealId: txResult.dealId,
            stageId: txResult.syncedDealStageId,
            version: txResult.syncedDealVersion,
          },
        });
        if (txResult.syncedDealStatus === "WON") {
          this.eventBus.emitToRoom(orgPipelineRoom(actor.organizationId), "quota:updated", {
            organizationId: actor.organizationId,
            actorId: actor.userId,
            version: txResult.syncedDealVersion,
            payload: {
              organizationId: actor.organizationId,
              userId: txResult.syncedDealOwnerId,
              periodStart: new Date().toISOString().slice(0, 10),
            },
          });
        }
      }

      return txResult.quotation;
    } catch (error) {
      if (isPrismaUniqueViolation(error) && !retried) {
        return this.revise(actor, input, meta, true);
      }
      throw error;
    }
  }

  async updateStatus(
    actor: AuthContext,
    id: string,
    status: QuotationStatus,
    meta: RequestMeta = {},
  ): Promise<QuotationDto> {
    assertPermission(actor.role, Permission.QUOTATIONS_WRITE);

    return this.prisma.$transaction(async (tx) => {
      const visibility = await getRepVisibilityWhere(tx, actor);
      const existing = await tx.quotation.findFirst({
        where: {
          id,
          organizationId: actor.organizationId,
          deletedAt: null,
          ...(visibility.ownerId ? { deal: { ownerId: visibility.ownerId } } : {}),
        },
      });
      if (!existing) {
        throw new NotFoundError("Quotation not found", { id });
      }

      const allowed = ALLOWED_STATUS_TRANSITIONS[existing.status];
      if (!allowed.includes(status)) {
        throw new ConflictError(
          `Cannot transition quotation from ${existing.status} to ${status}`,
          { from: existing.status, to: status },
        );
      }

      const updated = await tx.quotation.update({
        where: { id: existing.id },
        data: { status },
      });

      if (existing.status !== status) {
        await tx.activity.create({
          data: {
            organizationId: actor.organizationId,
            type: "QUOTATION_EVENT",
            subject: `Quotation ${existing.quoteNumber} (v${existing.version}) marked ${status}`,
            actorId: actor.userId,
            authorId: actor.userId,
            dealId: existing.dealId,
            companyId: existing.companyId,
            contactId: existing.contactId,
            metadataJson: {
              quotationId: existing.id,
              fromStatus: existing.status,
              toStatus: status,
            } as Prisma.InputJsonValue,
          },
        });
      }

      await this.auditLog.record(tx, {
        organizationId: actor.organizationId,
        actorId: actor.userId,
        actorRole: actor.role,
        action: "QUOTATION_STATUS_UPDATED",
        entityType: "QUOTATION",
        entityId: updated.id,
        beforeJson: { status: existing.status },
        afterJson: { status: updated.status },
        ...meta,
      });

      return toDto(updated);
    });
  }

  async generateShareToken(
    actor: AuthContext,
    id: string,
    meta: RequestMeta = {},
  ): Promise<QuotationDto> {
    assertPermission(actor.role, Permission.QUOTATIONS_WRITE);

    return this.prisma.$transaction(async (tx) => {
      const visibility = await getRepVisibilityWhere(tx, actor);
      const existing = await tx.quotation.findFirst({
        where: {
          id,
          organizationId: actor.organizationId,
          deletedAt: null,
          ...(visibility.ownerId ? { deal: { ownerId: visibility.ownerId } } : {}),
        },
      });
      if (!existing) {
        throw new NotFoundError("Quotation not found", { id });
      }

      const token = randomBytes(32).toString("base64url");
      const updated = await tx.quotation.update({
        where: { id: existing.id },
        data: { publicShareToken: token },
      });

      await this.auditLog.record(tx, {
        organizationId: actor.organizationId,
        actorId: actor.userId,
        actorRole: actor.role,
        action: "QUOTATION_SHARE_TOKEN_GENERATED",
        entityType: "QUOTATION",
        entityId: updated.id,
        afterJson: { quoteNumber: updated.quoteNumber, version: updated.version },
        ...meta,
      });

      return toDto(updated);
    });
  }

  async softDelete(
    actor: AuthContext,
    id: string,
    meta: RequestMeta = {},
  ): Promise<{ id: string; deletedAt: Date }> {
    assertPermission(actor.role, Permission.QUOTATIONS_DELETE);

    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.quotation.findFirst({
        where: { id, organizationId: actor.organizationId, deletedAt: null },
      });
      if (!existing) {
        throw new NotFoundError("Quotation not found", { id });
      }

      const deletedAt = new Date();
      await tx.quotation.update({
        where: { id: existing.id },
        data: { deletedAt, deletedById: actor.userId },
      });

      await this.auditLog.record(tx, {
        organizationId: actor.organizationId,
        actorId: actor.userId,
        actorRole: actor.role,
        action: "QUOTATION_DELETED",
        entityType: "QUOTATION",
        entityId: existing.id,
        beforeJson: { quoteNumber: existing.quoteNumber, version: existing.version },
        afterJson: { deletedAt: deletedAt.toISOString(), deletedById: actor.userId },
        ...meta,
      });

      return { id: existing.id, deletedAt };
    });
  }

  private async loadLogoDataUrl(logoStorageKey: string | null): Promise<string | null> {
    if (!logoStorageKey) return null;
    try {
      const buf = await this.storage.getObjectBuffer(logoStorageKey);
      const detected = await fileTypeFromBuffer(buf);
      if (detected?.mime === "image/png" || detected?.mime === "image/jpeg") {
        return `data:${detected.mime};base64,${buf.toString("base64")}`;
      }
      this.logger.warn(
        { mime: detected?.mime ?? "unknown", logoStorageKey },
        "Skipping organization logo embedding in PDF because pdfmake only supports PNG/JPEG",
      );
      return null;
    } catch (err) {
      this.logger.warn({ err, logoStorageKey }, "Failed to read organization logo for PDF");
      return null;
    }
  }

  private async renderPdfForQuotation(
    quotation: Quotation & {
      organization: { name: string; logoStorageKey: string | null };
      deal: { title: string };
      company: { name: string } | null;
      contact: { firstName: string; lastName: string; email: string | null } | null;
      createdBy: { fullName: string };
      lineItems: QuotationLineItem[];
    },
  ): Promise<{ buffer: Buffer; filename: string }> {
    const logoDataUrl = await this.loadLogoDataUrl(quotation.organization.logoStorageKey);
    const payload: QuotationPdfPayload = {
      organizationName: quotation.organization.name,
      logoDataUrl,
      quoteNumber: quotation.quoteNumber,
      version: quotation.version,
      status: quotation.status,
      issuedAt: quotation.createdAt.toISOString().slice(0, 10),
      validUntil: quotation.validUntil ? quotation.validUntil.toISOString().slice(0, 10) : null,
      currency: quotation.currency,
      dealTitle: quotation.deal.title,
      companyName: quotation.company?.name ?? null,
      contactName: quotation.contact
        ? `${quotation.contact.firstName} ${quotation.contact.lastName}`.trim()
        : null,
      contactEmail: quotation.contact?.email ?? null,
      createdByName: quotation.createdBy.fullName,
      subtotal: quotation.subtotal.toFixed(2),
      discountTotal: quotation.discountTotal.toFixed(2),
      taxTotal: quotation.taxTotal.toFixed(2),
      grandTotal: quotation.grandTotal.toFixed(2),
      paymentTerms: quotation.paymentTerms,
      notes: quotation.notes,
      lineItems: quotation.lineItems.map((item) => ({
        sku: item.skuSnapshot,
        name: item.nameSnapshot,
        description: item.descriptionSnapshot,
        unit: item.unitSnapshot,
        quantity: item.quantity.toFixed(3),
        unitPrice: item.unitPrice.toFixed(2),
        discountPercent: item.discountPercent.toFixed(2),
        taxRate: item.taxRate.toFixed(2),
        lineSubtotal: item.lineSubtotal.toFixed(2),
        lineDiscount: item.lineDiscount.toFixed(2),
        lineTax: item.lineTax.toFixed(2),
        lineTotal: item.lineTotal.toFixed(2),
      })),
    };

    const buffer = await this.pdfEngine.renderQuotationPdf(payload);
    const filename = `${quotation.quoteNumber}-v${quotation.version}.pdf`;
    return { buffer, filename };
  }

  async generateAuthenticatedPdf(
    actor: AuthContext,
    id: string,
  ): Promise<{ buffer: Buffer; filename: string }> {
    assertPermission(actor.role, Permission.QUOTATIONS_READ);
    const visibility = await getRepVisibilityWhere(this.prisma, actor);

    const quotation = await this.prisma.quotation.findFirst({
      where: {
        id,
        organizationId: actor.organizationId,
        deletedAt: null,
        ...(visibility.ownerId ? { deal: { ownerId: visibility.ownerId } } : {}),
      },
      include: {
        organization: { select: { name: true, logoStorageKey: true } },
        deal: { select: { title: true } },
        company: { select: { name: true } },
        contact: { select: { firstName: true, lastName: true, email: true } },
        createdBy: { select: { fullName: true } },
        lineItems: { orderBy: { sortOrder: "asc" } },
      },
    });
    if (!quotation) {
      throw new NotFoundError("Quotation not found", { id });
    }

    return this.renderPdfForQuotation(quotation);
  }

  async generatePublicPdf(shareToken: string): Promise<{ buffer: Buffer; filename: string }> {
    const quotation = await this.prisma.quotation.findFirst({
      where: { publicShareToken: shareToken, deletedAt: null },
      include: {
        organization: { select: { name: true, logoStorageKey: true } },
        deal: { select: { title: true } },
        company: { select: { name: true } },
        contact: { select: { firstName: true, lastName: true, email: true } },
        createdBy: { select: { fullName: true } },
        lineItems: { orderBy: { sortOrder: "asc" } },
      },
    });
    if (!quotation) {
      throw new NotFoundError("Quotation share link not found");
    }

    if (quotation.status === "SENT") {
      await this.prisma.quotation.updateMany({
        where: { id: quotation.id, status: "SENT", deletedAt: null },
        data: { status: "VIEWED" },
      });
      quotation.status = "VIEWED";
    }

    return this.renderPdfForQuotation(quotation);
  }
}
