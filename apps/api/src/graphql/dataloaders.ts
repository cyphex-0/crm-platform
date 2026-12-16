import type { BizPilotPrismaClient, Organization, User } from "@bizpilot/database";
import DataLoader from "dataloader";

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

  return {
    organizationId: deps.organizationId,
    prisma: deps.prisma,
    userLoader,
    organizationLoader,
  };
}
