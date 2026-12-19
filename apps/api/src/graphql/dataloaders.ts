import type { BizPilotPrismaClient, Organization, Prisma, User } from "@bizpilot/database";
import DataLoader from "dataloader";

type Company = Prisma.CompanyGetPayload<Record<string, never>>;
type Contact = Prisma.ContactGetPayload<Record<string, never>>;
type Deal = Prisma.DealGetPayload<Record<string, never>>;
type Lead = Prisma.LeadGetPayload<Record<string, never>>;
type LeadOwnershipHistory = Prisma.LeadOwnershipHistoryGetPayload<Record<string, never>>;

export interface TenantEntityKey {
  orgId: string;
  id: string;
}

export interface DataLoaderRegistryDeps {
  prisma: BizPilotPrismaClient;
  organizationId: string | null;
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
  readonly contactsByCompanyLoader: DataLoader<TenantEntityKey, Contact[], string>;
  readonly dealsByCompanyLoader: DataLoader<TenantEntityKey, Deal[], string>;
  readonly leadOwnershipHistoryByLeadLoader: DataLoader<
    TenantEntityKey,
    LeadOwnershipHistory[],
    string
  >;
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

  return {
    organizationId: deps.organizationId,
    prisma: deps.prisma,
    userLoader,
    organizationLoader,
    companyLoader,
    contactLoader,
    leadLoader,
    dealLoader,
    contactsByCompanyLoader,
    dealsByCompanyLoader,
    leadOwnershipHistoryByLeadLoader,
  };
}
