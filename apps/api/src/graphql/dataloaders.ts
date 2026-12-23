import type {
  Activity,
  Attachment,
  BizPilotPrismaClient,
  DealStageHistory,
  Organization,
  PipelineStage,
  Prisma,
  QuotationLineItem,
  User,
  WinLossReason,
} from "@bizpilot/database";
import DataLoader from "dataloader";

type Company = Prisma.CompanyGetPayload<Record<string, never>>;
type Contact = Prisma.ContactGetPayload<Record<string, never>>;
type Deal = Prisma.DealGetPayload<Record<string, never>>;
type Lead = Prisma.LeadGetPayload<Record<string, never>>;
type LeadOwnershipHistory = Prisma.LeadOwnershipHistoryGetPayload<Record<string, never>>;

export interface TimelineCursorPage {
  items: Activity[];
  totalCount: number;
  hasNextPage: boolean;
  endCursor: string | null;
}

export interface TenantEntityKey {
  orgId: string;
  id: string;
}

export interface DataLoaderRegistryDeps {
  prisma: BizPilotPrismaClient;
  organizationId: string | null;
  timelinePageSize?: number;
}

/**
 * Per-request DataLoader registry keyed with `{ orgId, id }`.
 */
export interface AppDataLoaders {
  readonly organizationId: string | null;
  readonly prisma: BizPilotPrismaClient;
  readonly userLoader: DataLoader<TenantEntityKey, User | null, string>;
  readonly organizationLoader: DataLoader<string, Organization | null>;
  readonly companyLoader: DataLoader<TenantEntityKey, Company | null, string>;
  readonly contactLoader: DataLoader<TenantEntityKey, Contact | null, string>;
  readonly leadLoader: DataLoader<TenantEntityKey, Lead | null, string>;
  readonly dealLoader: DataLoader<TenantEntityKey, Deal | null, string>;
  readonly stageLoader: DataLoader<TenantEntityKey, PipelineStage | null, string>;
  readonly winLossReasonLoader: DataLoader<TenantEntityKey, WinLossReason | null, string>;
  readonly contactsByCompanyLoader: DataLoader<TenantEntityKey, Contact[], string>;
  readonly dealsByCompanyLoader: DataLoader<TenantEntityKey, Deal[], string>;
  readonly dealsByContactLoader: DataLoader<TenantEntityKey, Deal[], string>;
  readonly leadOwnershipHistoryByLeadLoader: DataLoader<
    TenantEntityKey,
    LeadOwnershipHistory[],
    string
  >;
  readonly attachmentsByEntityLoader: DataLoader<TenantEntityKey, Attachment[], string>;
  readonly dealStageHistoryByDealLoader: DataLoader<TenantEntityKey, DealStageHistory[], string>;
  readonly quotationLineItemsByQuotationLoader: DataLoader<
    TenantEntityKey,
    QuotationLineItem[],
    string
  >;
  readonly openTasksCountLoader: DataLoader<TenantEntityKey, number, string>;
  readonly firstTimelinePageByEntityLoader: DataLoader<TenantEntityKey, TimelineCursorPage, string>;
}

function createEntityLoader<T extends { id: string }>(
  deps: DataLoaderRegistryDeps,
  fetch: (organizationId: string, ids: string[]) => Promise<T[]>,
): DataLoader<TenantEntityKey, T | null, string> {
  return new DataLoader<TenantEntityKey, T | null, string>(
    async (keys) => {
      const organizationId = deps.organizationId;
      if (!organizationId) return keys.map(() => null);
      const ids = Array.from(
        new Set(keys.filter((key) => key.orgId === organizationId).map((key) => key.id)),
      );
      const rows = ids.length > 0 ? await fetch(organizationId, ids) : [];
      const found = new Map(rows.map((row) => [row.id, row]));
      return keys.map((key) => (key.orgId === organizationId ? (found.get(key.id) ?? null) : null));
    },
    { cacheKeyFn: (key) => `${key.orgId}:${key.id}` },
  );
}

function createCompanyCollectionLoader<T extends { companyId: string | null }>(
  deps: DataLoaderRegistryDeps,
  fetch: (organizationId: string, companyIds: string[]) => Promise<T[]>,
): DataLoader<TenantEntityKey, T[], string> {
  return new DataLoader<TenantEntityKey, T[], string>(
    async (keys) => {
      const organizationId = deps.organizationId;
      if (!organizationId) return keys.map(() => []);
      const companyIds = Array.from(
        new Set(keys.filter((key) => key.orgId === organizationId).map((key) => key.id)),
      );
      const rows = companyIds.length > 0 ? await fetch(organizationId, companyIds) : [];
      const grouped = new Map<string, T[]>();
      for (const row of rows) {
        if (!row.companyId) continue;
        const group = grouped.get(row.companyId) ?? [];
        group.push(row);
        grouped.set(row.companyId, group);
      }
      return keys.map((key) => (key.orgId === organizationId ? (grouped.get(key.id) ?? []) : []));
    },
    { cacheKeyFn: (key) => `${key.orgId}:${key.id}` },
  );
}

export function createDataLoaders(deps: DataLoaderRegistryDeps): AppDataLoaders {
  const userLoader = new DataLoader<TenantEntityKey, User | null, string>(
    async (keys) => {
      const groupedByOrg = new Map<string, string[]>();
      for (const key of keys) {
        if (deps.organizationId && key.orgId !== deps.organizationId) {
          continue;
        }
        const list = groupedByOrg.get(key.orgId) ?? [];
        list.push(key.id);
        groupedByOrg.set(key.orgId, list);
      }

      const foundByCompositeKey = new Map<string, User>();
      for (const [orgId, ids] of groupedByOrg.entries()) {
        const uniqueIds = Array.from(new Set(ids));
        const rows = await deps.prisma.user.findMany({
          where: {
            organizationId: orgId,
            id: { in: uniqueIds },
          },
        });
        for (const row of rows) {
          foundByCompositeKey.set(`${orgId}:${row.id}`, row);
        }
      }

      return keys.map((key) => {
        if (deps.organizationId && key.orgId !== deps.organizationId) {
          return null;
        }
        return foundByCompositeKey.get(`${key.orgId}:${key.id}`) ?? null;
      });
    },
    {
      cacheKeyFn: (key) => `${key.orgId}:${key.id}`,
    },
  );

  const organizationLoader = new DataLoader<string, Organization | null>(async (orgIds) => {
    const allowedIds = Array.from(
      new Set(orgIds.filter((id) => !deps.organizationId || id === deps.organizationId)),
    );
    if (allowedIds.length === 0) {
      return orgIds.map(() => null);
    }
    const orgs = await deps.prisma.organization.findMany({
      where: { id: { in: allowedIds } },
    });
    const byId = new Map(orgs.map((o) => [o.id, o]));
    return orgIds.map((id) => {
      if (deps.organizationId && id !== deps.organizationId) {
        return null;
      }
      return byId.get(id) ?? null;
    });
  });

  const companyLoader = createEntityLoader<Company>(deps, (organizationId, ids) =>
    deps.prisma.company.findMany({
      where: { organizationId, id: { in: ids }, deletedAt: null },
    }),
  );
  const contactLoader = createEntityLoader<Contact>(deps, (organizationId, ids) =>
    deps.prisma.contact.findMany({
      where: { organizationId, id: { in: ids }, deletedAt: null },
    }),
  );
  const leadLoader = createEntityLoader<Lead>(deps, (organizationId, ids) =>
    deps.prisma.lead.findMany({
      where: { organizationId, id: { in: ids }, deletedAt: null },
    }),
  );
  const dealLoader = createEntityLoader<Deal>(deps, (organizationId, ids) =>
    deps.prisma.deal.findMany({
      where: { organizationId, id: { in: ids }, deletedAt: null },
    }),
  );
  const stageLoader = createEntityLoader<PipelineStage>(deps, (organizationId, ids) =>
    deps.prisma.pipelineStage.findMany({
      where: { organizationId, id: { in: ids } },
    }),
  );
  const winLossReasonLoader = createEntityLoader<WinLossReason>(deps, (organizationId, ids) =>
    deps.prisma.winLossReason.findMany({
      where: { organizationId, id: { in: ids } },
    }),
  );
  const contactsByCompanyLoader = createCompanyCollectionLoader<Contact>(
    deps,
    (organizationId, companyIds) =>
      deps.prisma.contact.findMany({
        where: { organizationId, companyId: { in: companyIds }, deletedAt: null },
        orderBy: [{ lastName: "asc" }, { firstName: "asc" }, { id: "asc" }],
      }),
  );
  const dealsByCompanyLoader = createCompanyCollectionLoader<Deal>(
    deps,
    (organizationId, companyIds) =>
      deps.prisma.deal.findMany({
        where: { organizationId, companyId: { in: companyIds }, deletedAt: null },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      }),
  );
  const dealsByContactLoader = new DataLoader<TenantEntityKey, Deal[], string>(
    async (keys) => {
      const organizationId = deps.organizationId;
      if (!organizationId) return keys.map(() => []);
      const contactIds = Array.from(
        new Set(keys.filter((key) => key.orgId === organizationId).map((key) => key.id)),
      );
      const rows =
        contactIds.length > 0
          ? await deps.prisma.deal.findMany({
              where: { organizationId, contactId: { in: contactIds }, deletedAt: null },
              orderBy: [{ createdAt: "desc" }, { id: "desc" }],
            })
          : [];
      const grouped = new Map<string, Deal[]>();
      for (const row of rows) {
        if (!row.contactId) continue;
        const group = grouped.get(row.contactId) ?? [];
        group.push(row);
        grouped.set(row.contactId, group);
      }
      return keys.map((key) => (key.orgId === organizationId ? (grouped.get(key.id) ?? []) : []));
    },
    { cacheKeyFn: (key) => `${key.orgId}:${key.id}` },
  );
  const leadOwnershipHistoryByLeadLoader = new DataLoader<
    TenantEntityKey,
    LeadOwnershipHistory[],
    string
  >(
    async (keys) => {
      const organizationId = deps.organizationId;
      if (!organizationId) return keys.map(() => []);
      const leadIds = Array.from(
        new Set(keys.filter((key) => key.orgId === organizationId).map((key) => key.id)),
      );
      const rows =
        leadIds.length > 0
          ? await deps.prisma.leadOwnershipHistory.findMany({
              where: { organizationId, leadId: { in: leadIds } },
              orderBy: [{ createdAt: "desc" }, { id: "asc" }],
            })
          : [];
      const grouped = new Map<string, LeadOwnershipHistory[]>();
      for (const row of rows) {
        const group = grouped.get(row.leadId) ?? [];
        group.push(row);
        grouped.set(row.leadId, group);
      }
      return keys.map((key) => (key.orgId === organizationId ? (grouped.get(key.id) ?? []) : []));
    },
    { cacheKeyFn: (key) => `${key.orgId}:${key.id}` },
  );

  const attachmentsByEntityLoader = new DataLoader<TenantEntityKey, Attachment[], string>(
    async (keys) => {
      const organizationId = deps.organizationId;
      if (!organizationId) return keys.map(() => []);
      const ids = Array.from(
        new Set(keys.filter((key) => key.orgId === organizationId).map((key) => key.id)),
      );
      const idSet = new Set(ids);
      const rows =
        ids.length > 0
          ? await deps.prisma.attachment.findMany({
              where: {
                organizationId,
                deletedAt: null,
                OR: [
                  { companyId: { in: ids } },
                  { contactId: { in: ids } },
                  { dealId: { in: ids } },
                  { leadId: { in: ids } },
                  { activityId: { in: ids } },
                ],
              },
              orderBy: [{ createdAt: "desc" }, { id: "desc" }],
            })
          : [];
      const grouped = new Map<string, Attachment[]>();
      const pushToGroup = (entityId: string | null, row: Attachment) => {
        if (!entityId || !idSet.has(entityId)) return;
        const group = grouped.get(entityId) ?? [];
        group.push(row);
        grouped.set(entityId, group);
      };
      for (const row of rows) {
        pushToGroup(row.companyId, row);
        pushToGroup(row.contactId, row);
        pushToGroup(row.dealId, row);
        pushToGroup(row.leadId, row);
        pushToGroup(row.activityId, row);
      }
      return keys.map((key) => (key.orgId === organizationId ? (grouped.get(key.id) ?? []) : []));
    },
    { cacheKeyFn: (key) => `${key.orgId}:${key.id}` },
  );

  const openTasksCountLoader = new DataLoader<TenantEntityKey, number, string>(
    async (keys) => {
      const organizationId = deps.organizationId;
      if (!organizationId) return keys.map(() => 0);
      const ids = Array.from(
        new Set(keys.filter((key) => key.orgId === organizationId).map((key) => key.id)),
      );
      const idSet = new Set(ids);
      const rows =
        ids.length > 0
          ? await deps.prisma.task.findMany({
              where: {
                organizationId,
                deletedAt: null,
                status: { in: ["PENDING", "IN_PROGRESS"] },
                OR: [
                  { companyId: { in: ids } },
                  { contactId: { in: ids } },
                  { dealId: { in: ids } },
                  { leadId: { in: ids } },
                ],
              },
              select: {
                companyId: true,
                contactId: true,
                dealId: true,
                leadId: true,
              },
            })
          : [];
      const counts = new Map<string, number>();
      const increment = (entityId: string | null) => {
        if (!entityId || !idSet.has(entityId)) return;
        counts.set(entityId, (counts.get(entityId) ?? 0) + 1);
      };
      for (const row of rows) {
        increment(row.companyId);
        increment(row.contactId);
        increment(row.dealId);
        increment(row.leadId);
      }
      return keys.map((key) => (key.orgId === organizationId ? (counts.get(key.id) ?? 0) : 0));
    },
    { cacheKeyFn: (key) => `${key.orgId}:${key.id}` },
  );

  const timelineLimit = Math.max(1, deps.timelinePageSize ?? 25);
  type BoundedTimelineRow = Activity & {
    entityId: string;
    totalCount: number;
  };
  const firstTimelinePageByEntityLoader = new DataLoader<
    TenantEntityKey,
    TimelineCursorPage,
    string
  >(
    async (keys) => {
      const organizationId = deps.organizationId;
      if (!organizationId) {
        return keys.map(() => ({ items: [], totalCount: 0, hasNextPage: false, endCursor: null }));
      }
      const ids = Array.from(
        new Set(keys.filter((key) => key.orgId === organizationId).map((key) => key.id)),
      );
      const rows =
        ids.length > 0
          ? await deps.prisma.$queryRaw<BoundedTimelineRow[]>`
              SELECT
                sub."id",
                sub."organizationId",
                sub."type",
                sub."subject",
                sub."outcome",
                sub."body",
                sub."metadataJson",
                sub."occurredAt",
                sub."editedAt",
                sub."dueAt",
                sub."completedAt",
                sub."actorId",
                sub."authorId",
                sub."leadId",
                sub."contactId",
                sub."companyId",
                sub."dealId",
                sub."deletedById",
                sub."deletedAt",
                sub."createdAt",
                sub."updatedAt",
                sub."entityId",
                sub."totalCount"
              FROM (
                SELECT
                  a.*,
                  k.entity_id AS "entityId",
                  COUNT(*) OVER (PARTITION BY k.entity_id)::int AS "totalCount",
                  ROW_NUMBER() OVER (
                    PARTITION BY k.entity_id
                    ORDER BY a."occurredAt" DESC, a."id" DESC
                  ) AS rn
                FROM UNNEST(${ids}::uuid[]) AS k(entity_id)
                JOIN "Activity" a
                  ON a."organizationId" = ${organizationId}::uuid
                 AND a."deletedAt" IS NULL
                 AND (
                   a."companyId" = k.entity_id
                   OR a."contactId" = k.entity_id
                   OR a."dealId" = k.entity_id
                   OR a."leadId" = k.entity_id
                 )
              ) sub
              WHERE sub.rn <= ${timelineLimit + 1}
              ORDER BY sub."occurredAt" DESC, sub."id" DESC
            `
          : [];

      const grouped = new Map<string, { items: Activity[]; totalCount: number }>();
      for (const row of rows) {
        const { entityId, totalCount, ...activity } = row;
        const entry = grouped.get(entityId) ?? { items: [], totalCount };
        entry.items.push(activity);
        grouped.set(entityId, entry);
      }

      return keys.map((key) => {
        if (key.orgId !== organizationId) {
          return { items: [], totalCount: 0, hasNextPage: false, endCursor: null };
        }
        const entry = grouped.get(key.id);
        if (!entry) {
          return { items: [], totalCount: 0, hasNextPage: false, endCursor: null };
        }
        const items = entry.items.slice(0, timelineLimit);
        const hasNextPage = entry.items.length > timelineLimit;
        const last = items[items.length - 1];
        const endCursor =
          hasNextPage && last
            ? Buffer.from(
                JSON.stringify({ occurredAt: last.occurredAt.toISOString(), id: last.id }),
              ).toString("base64url")
            : null;
        return {
          items,
          totalCount: entry.totalCount,
          hasNextPage,
          endCursor,
        };
      });
    },
    { cacheKeyFn: (key) => `${key.orgId}:${key.id}` },
  );

  return {
    organizationId: deps.organizationId,
    prisma: deps.prisma,
    userLoader,
    organizationLoader,
    companyLoader,
    contactLoader,
    leadLoader,
    dealLoader,
    stageLoader,
    winLossReasonLoader,
    contactsByCompanyLoader,
    dealsByCompanyLoader,
    dealsByContactLoader,
    leadOwnershipHistoryByLeadLoader,
    attachmentsByEntityLoader,
    dealStageHistoryByDealLoader: new DataLoader<TenantEntityKey, DealStageHistory[], string>(
      async (keys) => {
        const organizationId = deps.organizationId;
        if (!organizationId) return keys.map(() => []);
        const dealIds = Array.from(
          new Set(keys.filter((key) => key.orgId === organizationId).map((key) => key.id)),
        );
        const rows =
          dealIds.length > 0
            ? await deps.prisma.dealStageHistory.findMany({
                where: { organizationId, dealId: { in: dealIds } },
                orderBy: [{ movedAt: "desc" }, { id: "desc" }],
              })
            : [];
        const grouped = new Map<string, DealStageHistory[]>();
        for (const row of rows) {
          const list = grouped.get(row.dealId) ?? [];
          list.push(row);
          grouped.set(row.dealId, list);
        }
        return keys.map((key) => (key.orgId === organizationId ? (grouped.get(key.id) ?? []) : []));
      },
      { cacheKeyFn: (key) => `${key.orgId}:${key.id}` },
    ),
    openTasksCountLoader,
    firstTimelinePageByEntityLoader,
    quotationLineItemsByQuotationLoader: new DataLoader<
      TenantEntityKey,
      QuotationLineItem[],
      string
    >(
      async (keys) => {
        const organizationId = deps.organizationId;
        if (!organizationId) return keys.map(() => []);
        const quotationIds = Array.from(
          new Set(keys.filter((key) => key.orgId === organizationId).map((key) => key.id)),
        );
        const rows =
          quotationIds.length > 0
            ? await deps.prisma.quotationLineItem.findMany({
                where: {
                  quotationId: { in: quotationIds },
                  quotation: { organizationId },
                },
                orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
              })
            : [];
        const grouped = new Map<string, QuotationLineItem[]>();
        for (const row of rows) {
          const list = grouped.get(row.quotationId) ?? [];
          list.push(row);
          grouped.set(row.quotationId, list);
        }
        return keys.map((key) => (key.orgId === organizationId ? (grouped.get(key.id) ?? []) : []));
      },
      { cacheKeyFn: (key) => `${key.orgId}:${key.id}` },
    ),
  };
}
