import type { BizPilotPrismaClient } from "@bizpilot/database";

export interface DataLoaderRegistryDeps {
  prisma: BizPilotPrismaClient;
  organizationId: string | null;
}

/**
 * Per-request DataLoader registry keyed with `{ orgId, id }`.
 * Entity loaders are populated in Phases 1–8 alongside their Prisma models.
 */
export interface AppDataLoaders {
  readonly organizationId: string | null;
  readonly prisma: BizPilotPrismaClient;
}

export function createDataLoaders(deps: DataLoaderRegistryDeps): AppDataLoaders {
  return {
    organizationId: deps.organizationId,
    prisma: deps.prisma,
  };
}
