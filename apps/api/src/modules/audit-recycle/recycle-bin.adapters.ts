import { ConflictError, NotFoundError } from "@bizpilot/shared";
import type { BizPilotPrismaClient, Prisma } from "@bizpilot/database";
import { mapUniqueViolation } from "../common/request-meta.js";
import type {
  RecycleBinAdapter,
  RecycleBinItemDto,
  RecycleBinPurgeResult,
  RecycleBinRestoreResult,
  RecycleBinRegistry,
} from "./recycle-bin.service.js";

type VersionedSoftDeletedRecord = {
  id: string;
  deletedAt: Date | null;
  deletedById: string | null;
  version: number;
};

interface AdapterDefinition<T extends VersionedSoftDeletedRecord> {
  entityType: RecycleBinAdapter["entityType"];
  countDeleted(prisma: BizPilotPrismaClient, organizationId: string): Promise<number>;
  findDeleted(
    prisma: BizPilotPrismaClient,
    organizationId: string,
    skip: number,
    take: number,
  ): Promise<T[]>;
  findDeletedById(
    tx: Prisma.TransactionClient,
    organizationId: string,
    id: string,
  ): Promise<T | null>;
  assertRestorable?: (
    tx: Prisma.TransactionClient,
    organizationId: string,
    record: T,
  ) => Promise<void>;
  restore(
    tx: Prisma.TransactionClient,
    organizationId: string,
    id: string,
    version: number,
  ): Promise<number>;
  purge(
    tx: Prisma.TransactionClient,
    organizationId: string,
    id: string,
    version: number,
  ): Promise<number>;
  displayName(record: T): string;
  toItem(record: T): Omit<RecycleBinItemDto, "entityType">;
}

function requireDeletedAt(entityType: string, deletedAt: Date | null): Date {
  if (!deletedAt) {
    throw new ConflictError(`${entityType} is no longer soft-deleted`);
  }
  return deletedAt;
}

function createAdapter<T extends VersionedSoftDeletedRecord>(
  definition: AdapterDefinition<T>,
): RecycleBinAdapter {
  return {
    entityType: definition.entityType,
    async listDeleted(prisma, organizationId, page, pageSize) {
      const [totalCount, records] = await Promise.all([
        definition.countDeleted(prisma, organizationId),
        definition.findDeleted(prisma, organizationId, (page - 1) * pageSize, pageSize),
      ]);
      return {
        items: records.map((record) => ({
          ...definition.toItem(record),
          entityType: definition.entityType,
        })),
        totalCount,
        page,
        pageSize,
        totalPages: totalCount === 0 ? 0 : Math.ceil(totalCount / pageSize),
      };
    },
    async restore(tx, organizationId, id, _actor): Promise<RecycleBinRestoreResult> {
      const record = await definition.findDeletedById(tx, organizationId, id);
      if (!record) {
        throw new NotFoundError(`Soft-deleted ${definition.entityType.toLowerCase()} not found`);
      }

      if (definition.assertRestorable) {
        await definition.assertRestorable(tx, organizationId, record);
      }

      let updatedCount: number;
      try {
        updatedCount = await definition.restore(tx, organizationId, id, record.version);
      } catch (error) {
        mapUniqueViolation(
          error,
          `Cannot restore ${definition.entityType.toLowerCase()} because an active record already uses one of its unique values`,
        );
      }
      if (updatedCount !== 1) {
        throw new ConflictError(`${definition.entityType} changed while it was being restored`);
      }

      const deletedAt = requireDeletedAt(definition.entityType, record.deletedAt);
      return {
        displayName: definition.displayName(record),
        beforeJson: {
          deletedAt: deletedAt.toISOString(),
          deletedById: record.deletedById,
          version: record.version,
        },
        afterJson: {
          deletedAt: null,
          deletedById: null,
          version: record.version + 1,
        },
      };
    },
    async purge(tx, organizationId, id, _actor): Promise<RecycleBinPurgeResult> {
      const record = await definition.findDeletedById(tx, organizationId, id);
      if (!record) {
        throw new NotFoundError(`Soft-deleted ${definition.entityType.toLowerCase()} not found`);
      }
      const deletedAt = requireDeletedAt(definition.entityType, record.deletedAt);
      const deletedCount = await definition.purge(tx, organizationId, id, record.version);
      if (deletedCount !== 1) {
        throw new ConflictError(`${definition.entityType} changed while it was being purged`);
      }
      return {
        displayName: definition.displayName(record),
        beforeJson: {
          displayName: definition.displayName(record),
          deletedAt: deletedAt.toISOString(),
          deletedById: record.deletedById,
          version: record.version,
        },
      };
    },
  };
}

const companySelect = {
  id: true,
  name: true,
  website: true,
  industry: true,
  phone: true,
  ownerId: true,
  deletedAt: true,
  deletedById: true,
  version: true,
} satisfies Prisma.CompanySelect;
type CompanyRecord = Prisma.CompanyGetPayload<{ select: typeof companySelect }>;

const contactSelect = {
  id: true,
  firstName: true,
  lastName: true,
  email: true,
  jobTitle: true,
  companyId: true,
  ownerId: true,
  deletedAt: true,
  deletedById: true,
  version: true,
} satisfies Prisma.ContactSelect;
type ContactRecord = Prisma.ContactGetPayload<{ select: typeof contactSelect }>;

const leadSelect = {
  id: true,
  firstName: true,
  lastName: true,
  companyName: true,
  email: true,
  status: true,
  source: true,
  score: true,
  ownerId: true,
  deletedAt: true,
  deletedById: true,
  version: true,
} satisfies Prisma.LeadSelect;
type LeadRecord = Prisma.LeadGetPayload<{ select: typeof leadSelect }>;

const dealSelect = {
  id: true,
  title: true,
  value: true,
  currency: true,
  status: true,
  stageId: true,
  companyId: true,
  contactId: true,
  ownerId: true,
  deletedAt: true,
  deletedById: true,
  version: true,
} satisfies Prisma.DealSelect;
type DealRecord = Prisma.DealGetPayload<{ select: typeof dealSelect }>;

const taskSelect = {
  id: true,
  title: true,
  type: true,
  priority: true,
  status: true,
  dueAt: true,
  assigneeId: true,
  deletedAt: true,
  deletedById: true,
  version: true,
} satisfies Prisma.TaskSelect;
type TaskRecord = Prisma.TaskGetPayload<{ select: typeof taskSelect }>;

const catalogItemSelect = {
  id: true,
  sku: true,
  name: true,
  category: true,
  unitPrice: true,
  currency: true,
  deletedAt: true,
  deletedById: true,
  version: true,
} satisfies Prisma.CatalogItemSelect;
type CatalogItemRecycleRecord = Prisma.CatalogItemGetPayload<{ select: typeof catalogItemSelect }>;

const quotationSelect = {
  id: true,
  quoteNumber: true,
  version: true,
  status: true,
  grandTotal: true,
  currency: true,
  dealId: true,
  deletedAt: true,
  deletedById: true,
} satisfies Prisma.QuotationSelect;
type QuotationRecycleRecord = Prisma.QuotationGetPayload<{ select: typeof quotationSelect }>;

export function registerPhase2RecycleBinAdapters(registry: RecycleBinRegistry): void {
  const adapters: RecycleBinAdapter[] = [
    createAdapter<LeadRecord>({
      entityType: "LEAD",
      countDeleted: (prisma, organizationId) =>
        prisma.lead.count({ where: { organizationId, deletedAt: { not: null } } }),
      findDeleted: (prisma, organizationId, skip, take) =>
        prisma.lead.findMany({
          where: { organizationId, deletedAt: { not: null } },
          select: leadSelect,
          orderBy: [{ deletedAt: "desc" }, { id: "asc" }],
          skip,
          take,
        }),
      findDeletedById: (tx, organizationId, id) =>
        tx.lead.findFirst({
          where: { id, organizationId, deletedAt: { not: null } },
          select: leadSelect,
        }),
      restore: async (tx, organizationId, id, version) =>
        (
          await tx.lead.updateMany({
            where: { id, organizationId, deletedAt: { not: null }, version },
            data: { deletedAt: null, deletedById: null, version: { increment: 1 } },
          })
        ).count,
      purge: async (tx, organizationId, id, version) =>
        (
          await tx.lead.deleteMany({
            where: { id, organizationId, deletedAt: { not: null }, version },
          })
        ).count,
      displayName: (record) => `${record.firstName} ${record.lastName}`.trim(),
      toItem: (record) => ({
        id: record.id,
        displayName: `${record.firstName} ${record.lastName}`.trim(),
        subtitle: record.companyName ?? record.email,
        deletedAt: requireDeletedAt("Lead", record.deletedAt),
        deletedById: record.deletedById,
        metadataJson: {
          status: record.status,
          source: record.source,
          score: record.score,
          ownerId: record.ownerId,
        },
      }),
    }),
    createAdapter<ContactRecord>({
      entityType: "CONTACT",
      countDeleted: (prisma, organizationId) =>
        prisma.contact.count({ where: { organizationId, deletedAt: { not: null } } }),
      findDeleted: (prisma, organizationId, skip, take) =>
        prisma.contact.findMany({
          where: { organizationId, deletedAt: { not: null } },
          select: contactSelect,
          orderBy: [{ deletedAt: "desc" }, { id: "asc" }],
          skip,
          take,
        }),
      findDeletedById: (tx, organizationId, id) =>
        tx.contact.findFirst({
          where: { id, organizationId, deletedAt: { not: null } },
          select: contactSelect,
        }),
      assertRestorable: async (tx, organizationId, record) => {
        if (!record.companyId) return;
        const company = await tx.company.findFirst({
          where: { id: record.companyId, organizationId, deletedAt: null },
          select: { id: true },
        });
        if (!company) {
          throw new ConflictError(
            "Cannot restore contact while its parent company is deleted or missing",
            { companyId: record.companyId },
          );
        }
      },
      restore: async (tx, organizationId, id, version) =>
        (
          await tx.contact.updateMany({
            where: { id, organizationId, deletedAt: { not: null }, version },
            data: { deletedAt: null, deletedById: null, version: { increment: 1 } },
          })
        ).count,
      purge: async (tx, organizationId, id, version) =>
        (
          await tx.contact.deleteMany({
            where: { id, organizationId, deletedAt: { not: null }, version },
          })
        ).count,
      displayName: (record) => `${record.firstName} ${record.lastName}`.trim(),
      toItem: (record) => ({
        id: record.id,
        displayName: `${record.firstName} ${record.lastName}`.trim(),
        subtitle: record.email ?? record.jobTitle,
        deletedAt: requireDeletedAt("Contact", record.deletedAt),
        deletedById: record.deletedById,
        metadataJson: {
          companyId: record.companyId,
          ownerId: record.ownerId,
        },
      }),
    }),
    createAdapter<CompanyRecord>({
      entityType: "COMPANY",
      countDeleted: (prisma, organizationId) =>
        prisma.company.count({ where: { organizationId, deletedAt: { not: null } } }),
      findDeleted: (prisma, organizationId, skip, take) =>
        prisma.company.findMany({
          where: { organizationId, deletedAt: { not: null } },
          select: companySelect,
          orderBy: [{ deletedAt: "desc" }, { id: "asc" }],
          skip,
          take,
        }),
      findDeletedById: (tx, organizationId, id) =>
        tx.company.findFirst({
          where: { id, organizationId, deletedAt: { not: null } },
          select: companySelect,
        }),
      restore: async (tx, organizationId, id, version) =>
        (
          await tx.company.updateMany({
            where: { id, organizationId, deletedAt: { not: null }, version },
            data: { deletedAt: null, deletedById: null, version: { increment: 1 } },
          })
        ).count,
      purge: async (tx, organizationId, id, version) =>
        (
          await tx.company.deleteMany({
            where: { id, organizationId, deletedAt: { not: null }, version },
          })
        ).count,
      displayName: (record) => record.name,
      toItem: (record) => ({
        id: record.id,
        displayName: record.name,
        subtitle: record.website ?? record.industry,
        deletedAt: requireDeletedAt("Company", record.deletedAt),
        deletedById: record.deletedById,
        metadataJson: {
          industry: record.industry,
          phone: record.phone,
          ownerId: record.ownerId,
        },
      }),
    }),
    createAdapter<DealRecord>({
      entityType: "DEAL",
      countDeleted: (prisma, organizationId) =>
        prisma.deal.count({ where: { organizationId, deletedAt: { not: null } } }),
      findDeleted: (prisma, organizationId, skip, take) =>
        prisma.deal.findMany({
          where: { organizationId, deletedAt: { not: null } },
          select: dealSelect,
          orderBy: [{ deletedAt: "desc" }, { id: "asc" }],
          skip,
          take,
        }),
      findDeletedById: (tx, organizationId, id) =>
        tx.deal.findFirst({
          where: { id, organizationId, deletedAt: { not: null } },
          select: dealSelect,
        }),
      assertRestorable: async (tx, organizationId, record) => {
        const stage = await tx.pipelineStage.findFirst({
          where: { id: record.stageId, organizationId, isActive: true },
          select: { id: true },
        });
        if (!stage) {
          throw new ConflictError(
            "Cannot restore deal because its pipeline stage is inactive or missing",
            { stageId: record.stageId },
          );
        }
        if (record.companyId) {
          const company = await tx.company.findFirst({
            where: { id: record.companyId, organizationId, deletedAt: null },
            select: { id: true },
          });
          if (!company) {
            throw new ConflictError(
              "Cannot restore deal while its parent company is deleted or missing",
              { companyId: record.companyId },
            );
          }
        }
        if (record.contactId) {
          const contact = await tx.contact.findFirst({
            where: { id: record.contactId, organizationId, deletedAt: null },
            select: { id: true },
          });
          if (!contact) {
            throw new ConflictError(
              "Cannot restore deal while its linked contact is deleted or missing",
              { contactId: record.contactId },
            );
          }
        }
      },
      restore: async (tx, organizationId, id, version) =>
        (
          await tx.deal.updateMany({
            where: { id, organizationId, deletedAt: { not: null }, version },
            data: { deletedAt: null, deletedById: null, version: { increment: 1 } },
          })
        ).count,
      purge: async (tx, organizationId, id, version) =>
        (
          await tx.deal.deleteMany({
            where: { id, organizationId, deletedAt: { not: null }, version },
          })
        ).count,
      displayName: (record) => record.title,
      toItem: (record) => ({
        id: record.id,
        displayName: record.title,
        subtitle: `${record.status} | ${record.value.toString()} ${record.currency}`,
        deletedAt: requireDeletedAt("Deal", record.deletedAt),
        deletedById: record.deletedById,
        metadataJson: {
          status: record.status,
          value: record.value.toString(),
          currency: record.currency,
          stageId: record.stageId,
          companyId: record.companyId,
          contactId: record.contactId,
          ownerId: record.ownerId,
        },
      }),
    }),
    createAdapter<TaskRecord>({
      entityType: "TASK",
      countDeleted: (prisma, organizationId) =>
        prisma.task.count({ where: { organizationId, deletedAt: { not: null } } }),
      findDeleted: (prisma, organizationId, skip, take) =>
        prisma.task.findMany({
          where: { organizationId, deletedAt: { not: null } },
          select: taskSelect,
          orderBy: [{ deletedAt: "desc" }, { id: "asc" }],
          skip,
          take,
        }),
      findDeletedById: (tx, organizationId, id) =>
        tx.task.findFirst({
          where: { id, organizationId, deletedAt: { not: null } },
          select: taskSelect,
        }),
      restore: async (tx, organizationId, id, version) =>
        (
          await tx.task.updateMany({
            where: { id, organizationId, deletedAt: { not: null }, version },
            data: { deletedAt: null, deletedById: null, version: { increment: 1 } },
          })
        ).count,
      purge: async (tx, organizationId, id, version) =>
        (
          await tx.task.deleteMany({
            where: { id, organizationId, deletedAt: { not: null }, version },
          })
        ).count,
      displayName: (record) => record.title,
      toItem: (record) => ({
        id: record.id,
        displayName: record.title,
        subtitle: `${record.type} | ${record.priority} | ${record.status}`,
        deletedAt: requireDeletedAt("Task", record.deletedAt),
        deletedById: record.deletedById,
        metadataJson: {
          type: record.type,
          priority: record.priority,
          status: record.status,
          dueAt: record.dueAt.toISOString(),
          assigneeId: record.assigneeId,
        },
      }),
    }),
    createAdapter<CatalogItemRecycleRecord>({
      entityType: "CATALOG_ITEM",
      countDeleted: (prisma, organizationId) =>
        prisma.catalogItem.count({ where: { organizationId, deletedAt: { not: null } } }),
      findDeleted: (prisma, organizationId, skip, take) =>
        prisma.catalogItem.findMany({
          where: { organizationId, deletedAt: { not: null } },
          select: catalogItemSelect,
          orderBy: [{ deletedAt: "desc" }, { id: "asc" }],
          skip,
          take,
        }),
      findDeletedById: (tx, organizationId, id) =>
        tx.catalogItem.findFirst({
          where: { id, organizationId, deletedAt: { not: null } },
          select: catalogItemSelect,
        }),
      restore: async (tx, organizationId, id, version) =>
        (
          await tx.catalogItem.updateMany({
            where: { id, organizationId, deletedAt: { not: null }, version },
            data: { deletedAt: null, deletedById: null, version: { increment: 1 } },
          })
        ).count,
      purge: async (tx, organizationId, id, version) =>
        (
          await tx.catalogItem.deleteMany({
            where: { id, organizationId, deletedAt: { not: null }, version },
          })
        ).count,
      displayName: (record) => `${record.sku} — ${record.name}`,
      toItem: (record) => ({
        id: record.id,
        displayName: `${record.sku} — ${record.name}`,
        subtitle: `${record.currency} ${record.unitPrice.toFixed(2)}`,
        deletedAt: requireDeletedAt("CatalogItem", record.deletedAt),
        deletedById: record.deletedById,
        metadataJson: {
          sku: record.sku,
          category: record.category,
          unitPrice: record.unitPrice.toFixed(2),
          currency: record.currency,
        },
      }),
    }),
    createAdapter<QuotationRecycleRecord>({
      entityType: "QUOTATION",
      countDeleted: (prisma, organizationId) =>
        prisma.quotation.count({ where: { organizationId, deletedAt: { not: null } } }),
      findDeleted: (prisma, organizationId, skip, take) =>
        prisma.quotation.findMany({
          where: { organizationId, deletedAt: { not: null } },
          select: quotationSelect,
          orderBy: [{ deletedAt: "desc" }, { id: "asc" }],
          skip,
          take,
        }),
      findDeletedById: (tx, organizationId, id) =>
        tx.quotation.findFirst({
          where: { id, organizationId, deletedAt: { not: null } },
          select: quotationSelect,
        }),
      assertRestorable: async (tx, organizationId, record) => {
        const deal = await tx.deal.findFirst({
          where: { id: record.dealId, organizationId, deletedAt: null },
          select: { id: true },
        });
        if (!deal) {
          throw new ConflictError(
            "Cannot restore quotation while its parent deal is deleted or missing",
            { dealId: record.dealId },
          );
        }
      },
      restore: async (tx, organizationId, id, version) =>
        (
          await tx.quotation.updateMany({
            where: { id, organizationId, deletedAt: { not: null }, version },
            data: { deletedAt: null, deletedById: null },
          })
        ).count,
      purge: async (tx, organizationId, id, version) =>
        (
          await tx.quotation.deleteMany({
            where: { id, organizationId, deletedAt: { not: null }, version },
          })
        ).count,
      displayName: (record) => `${record.quoteNumber} (v${record.version})`,
      toItem: (record) => ({
        id: record.id,
        displayName: `${record.quoteNumber} (v${record.version})`,
        subtitle: `${record.status} | ${record.currency} ${record.grandTotal.toFixed(2)}`,
        deletedAt: requireDeletedAt("Quotation", record.deletedAt),
        deletedById: record.deletedById,
        metadataJson: {
          quoteNumber: record.quoteNumber,
          version: record.version,
          status: record.status,
          dealId: record.dealId,
          grandTotal: record.grandTotal.toFixed(2),
          currency: record.currency,
        },
      }),
    }),
    {
      entityType: "EMAIL_TEMPLATE",
      async listDeleted(prisma, organizationId, page, pageSize) {
        const where = { organizationId, deletedAt: { not: null } };
        const [totalCount, records] = await Promise.all([
          prisma.emailTemplate.count({ where }),
          prisma.emailTemplate.findMany({
            where,
            orderBy: [{ deletedAt: "desc" }, { id: "asc" }],
            skip: (page - 1) * pageSize,
            take: pageSize,
          }),
        ]);
        return {
          items: records.map((record) => ({
            id: record.id,
            entityType: "EMAIL_TEMPLATE",
            displayName: record.name,
            subtitle: `${record.category}${record.isShared ? " | Shared" : " | Private"}`,
            deletedAt: requireDeletedAt("EmailTemplate", record.deletedAt),
            deletedById: record.deletedById,
            metadataJson: {
              category: record.category,
              isShared: record.isShared,
              createdById: record.createdById,
            },
          })),
          totalCount,
          page,
          pageSize,
          totalPages: totalCount === 0 ? 0 : Math.ceil(totalCount / pageSize),
        };
      },
      async restore(tx, organizationId, id) {
        const record = await tx.emailTemplate.findFirst({
          where: { id, organizationId, deletedAt: { not: null } },
        });
        if (!record) {
          throw new NotFoundError("Soft-deleted email template not found");
        }
        const updated = await tx.emailTemplate.updateMany({
          where: { id, organizationId, deletedAt: { not: null } },
          data: { deletedAt: null, deletedById: null },
        });
        if (updated.count !== 1) {
          throw new ConflictError("Email template changed while it was being restored");
        }
        const deletedAt = requireDeletedAt("EmailTemplate", record.deletedAt);
        return {
          displayName: record.name,
          beforeJson: {
            deletedAt: deletedAt.toISOString(),
            deletedById: record.deletedById,
          },
          afterJson: {
            deletedAt: null,
            deletedById: null,
          },
        };
      },
      async purge(tx, organizationId, id) {
        const record = await tx.emailTemplate.findFirst({
          where: { id, organizationId, deletedAt: { not: null } },
        });
        if (!record) {
          throw new NotFoundError("Soft-deleted email template not found");
        }
        const deletedAt = requireDeletedAt("EmailTemplate", record.deletedAt);
        const deleted = await tx.emailTemplate.deleteMany({
          where: { id, organizationId, deletedAt: { not: null } },
        });
        if (deleted.count !== 1) {
          throw new ConflictError("Email template changed while it was being purged");
        }
        return {
          displayName: record.name,
          beforeJson: {
            displayName: record.name,
            deletedAt: deletedAt.toISOString(),
            deletedById: record.deletedById,
          },
        };
      },
    },
  ];

  for (const adapter of adapters) {
    if (!registry.get(adapter.entityType)) {
      registry.register(adapter);
    }
  }
}
