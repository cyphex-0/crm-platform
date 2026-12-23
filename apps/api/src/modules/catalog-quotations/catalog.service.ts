import {
  NotFoundError,
  Permission,
  VersionConflictError,
  assertPermission,
  clampPageSize,
  roundMoney,
  toDecimal,
} from "@bizpilot/shared";
import { Prisma, type BizPilotPrismaClient, type CatalogItem } from "@bizpilot/database";
import type { AuthContext } from "../../types/express.d.js";
import type { AuditLogService } from "../audit-recycle/audit-log.service.js";
import { mapUniqueViolation, type RequestMeta } from "../common/request-meta.js";
import type {
  CreateCatalogItemInput,
  ListCatalogItemsFilter,
  UpdateCatalogItemInput,
} from "./catalog.schema.js";

export interface CatalogItemDto {
  id: string;
  organizationId: string;
  sku: string;
  name: string;
  description: string | null;
  category: string | null;
  unit: string;
  unitPrice: string;
  currency: string;
  defaultTaxRate: string;
  maxDiscountPercent: string;
  isActive: boolean;
  version: number;
  deletedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface CatalogItemPage {
  items: CatalogItemDto[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

function toDto(record: CatalogItem): CatalogItemDto {
  return {
    id: record.id,
    organizationId: record.organizationId,
    sku: record.sku,
    name: record.name,
    description: record.description,
    category: record.category,
    unit: record.unit,
    unitPrice: record.unitPrice.toFixed(2),
    currency: record.currency,
    defaultTaxRate: record.defaultTaxRate.toFixed(2),
    maxDiscountPercent: record.maxDiscountPercent.toFixed(2),
    isActive: record.isActive,
    version: record.version,
    deletedAt: record.deletedAt,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

export class CatalogService {
  constructor(
    private readonly prisma: BizPilotPrismaClient,
    private readonly auditLog: AuditLogService,
    private readonly maxPageSize: number,
  ) {}

  async list(actor: AuthContext, filter: ListCatalogItemsFilter): Promise<CatalogItemPage> {
    assertPermission(actor.role, Permission.CATALOG_READ);
    const page = Math.max(1, filter.page ?? 1);
    const pageSize = clampPageSize(filter.pageSize, this.maxPageSize);

    const where: Prisma.CatalogItemWhereInput = {
      organizationId: actor.organizationId,
      deletedAt: null,
      ...(filter.isActive !== undefined ? { isActive: filter.isActive } : {}),
      ...(filter.category?.trim() ? { category: filter.category.trim() } : {}),
    };

    if (filter.search?.trim()) {
      const search = filter.search.trim();
      where.OR = [
        { sku: { contains: search, mode: "insensitive" } },
        { name: { contains: search, mode: "insensitive" } },
        { category: { contains: search, mode: "insensitive" } },
      ];
    }

    const [totalCount, rows] = await Promise.all([
      this.prisma.catalogItem.count({ where }),
      this.prisma.catalogItem.findMany({
        where,
        orderBy: [{ isActive: "desc" }, { name: "asc" }, { id: "asc" }],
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

  async getById(actor: AuthContext, id: string): Promise<CatalogItemDto> {
    assertPermission(actor.role, Permission.CATALOG_READ);
    const item = await this.prisma.catalogItem.findFirst({
      where: { id, organizationId: actor.organizationId, deletedAt: null },
    });
    if (!item) {
      throw new NotFoundError("Catalog item not found", { id });
    }
    return toDto(item);
  }

  async create(
    actor: AuthContext,
    input: CreateCatalogItemInput,
    meta: RequestMeta = {},
  ): Promise<CatalogItemDto> {
    assertPermission(actor.role, Permission.CATALOG_MANAGE);

    try {
      return await this.prisma.$transaction(async (tx) => {
        const settings = await tx.organizationSettings.findUnique({
          where: { organizationId: actor.organizationId },
          select: { defaultCurrency: true, defaultTaxRate: true },
        });
        if (!settings) {
          throw new NotFoundError("Organization settings not found");
        }

        const currency = input.currency ?? settings.defaultCurrency;
        const defaultTaxRate =
          input.defaultTaxRate !== undefined
            ? roundMoney(input.defaultTaxRate, 2).toFixed(2)
            : settings.defaultTaxRate.toFixed(2);
        const maxDiscountPercent = roundMoney(input.maxDiscountPercent ?? "0", 2).toFixed(2);
        const unitPrice = roundMoney(toDecimal(input.unitPrice), 2).toFixed(2);

        const created = await tx.catalogItem.create({
          data: {
            organizationId: actor.organizationId,
            sku: input.sku,
            name: input.name,
            description: input.description ?? null,
            category: input.category ?? null,
            unit: input.unit,
            unitPrice: new Prisma.Decimal(unitPrice),
            currency,
            defaultTaxRate: new Prisma.Decimal(defaultTaxRate),
            maxDiscountPercent: new Prisma.Decimal(maxDiscountPercent),
            isActive: input.isActive ?? true,
          },
        });

        await this.auditLog.record(tx, {
          organizationId: actor.organizationId,
          actorId: actor.userId,
          actorRole: actor.role,
          action: "CATALOG_ITEM_CREATED",
          entityType: "CATALOG_ITEM",
          entityId: created.id,
          afterJson: toDto(created) as unknown as Record<string, unknown>,
          ...meta,
        });

        return toDto(created);
      });
    } catch (error) {
      mapUniqueViolation(error, `A catalog item with SKU "${input.sku}" already exists`);
    }
  }

  async update(
    actor: AuthContext,
    id: string,
    input: UpdateCatalogItemInput,
    meta: RequestMeta = {},
  ): Promise<CatalogItemDto> {
    assertPermission(actor.role, Permission.CATALOG_MANAGE);

    try {
      return await this.prisma.$transaction(async (tx) => {
        const existing = await tx.catalogItem.findFirst({
          where: { id, organizationId: actor.organizationId, deletedAt: null },
        });
        if (!existing) {
          throw new NotFoundError("Catalog item not found", { id });
        }
        if (existing.version !== input.version) {
          throw new VersionConflictError(input.version, existing.version);
        }

        const data: Prisma.CatalogItemUpdateInput = {
          version: { increment: 1 },
        };
        if (input.sku !== undefined) data.sku = input.sku;
        if (input.name !== undefined) data.name = input.name;
        if (input.description !== undefined) data.description = input.description;
        if (input.category !== undefined) data.category = input.category;
        if (input.unit !== undefined) data.unit = input.unit;
        if (input.unitPrice !== undefined) {
          data.unitPrice = new Prisma.Decimal(roundMoney(input.unitPrice, 2).toFixed(2));
        }
        if (input.currency !== undefined) data.currency = input.currency;
        if (input.defaultTaxRate !== undefined) {
          data.defaultTaxRate = new Prisma.Decimal(roundMoney(input.defaultTaxRate, 2).toFixed(2));
        }
        if (input.maxDiscountPercent !== undefined) {
          data.maxDiscountPercent = new Prisma.Decimal(
            roundMoney(input.maxDiscountPercent, 2).toFixed(2),
          );
        }
        if (input.isActive !== undefined) data.isActive = input.isActive;

        const updatedCount = await tx.catalogItem.updateMany({
          where: {
            id,
            organizationId: actor.organizationId,
            deletedAt: null,
            version: input.version,
          },
          data,
        });
        if (updatedCount.count !== 1) {
          throw new VersionConflictError(input.version, existing.version);
        }

        const updated = await tx.catalogItem.findFirstOrThrow({
          where: { id, organizationId: actor.organizationId },
        });

        await this.auditLog.record(tx, {
          organizationId: actor.organizationId,
          actorId: actor.userId,
          actorRole: actor.role,
          action: "CATALOG_ITEM_UPDATED",
          entityType: "CATALOG_ITEM",
          entityId: updated.id,
          beforeJson: toDto(existing) as unknown as Record<string, unknown>,
          afterJson: toDto(updated) as unknown as Record<string, unknown>,
          ...meta,
        });

        return toDto(updated);
      });
    } catch (error) {
      mapUniqueViolation(error, "A catalog item with this SKU already exists");
    }
  }

  async softDelete(
    actor: AuthContext,
    id: string,
    version: number,
    meta: RequestMeta = {},
  ): Promise<{ id: string; deletedAt: Date }> {
    assertPermission(actor.role, Permission.CATALOG_MANAGE);

    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.catalogItem.findFirst({
        where: { id, organizationId: actor.organizationId, deletedAt: null },
      });
      if (!existing) {
        throw new NotFoundError("Catalog item not found", { id });
      }
      if (existing.version !== version) {
        throw new VersionConflictError(version, existing.version);
      }

      const deletedAt = new Date();
      const updated = await tx.catalogItem.updateMany({
        where: { id, organizationId: actor.organizationId, deletedAt: null, version },
        data: { deletedAt, deletedById: actor.userId, version: { increment: 1 } },
      });
      if (updated.count !== 1) {
        throw new VersionConflictError(version, existing.version);
      }

      await this.auditLog.record(tx, {
        organizationId: actor.organizationId,
        actorId: actor.userId,
        actorRole: actor.role,
        action: "CATALOG_ITEM_DELETED",
        entityType: "CATALOG_ITEM",
        entityId: id,
        beforeJson: { sku: existing.sku, name: existing.name },
        afterJson: { deletedAt: deletedAt.toISOString(), deletedById: actor.userId },
        ...meta,
      });

      return { id, deletedAt };
    });
  }
}
