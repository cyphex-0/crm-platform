import type { Prisma } from "@bizpilot/database";

export interface StageDealMigrationHook {
  countActiveDealsInStage(
    tx: Prisma.TransactionClient,
    organizationId: string,
    stageId: string,
  ): Promise<number>;
  migrateDealsToStage(
    tx: Prisma.TransactionClient,
    organizationId: string,
    fromStageId: string,
    toStageId: string,
  ): Promise<number>;
}

const NOOP_STAGE_DEAL_HOOK: StageDealMigrationHook = {
  async countActiveDealsInStage() {
    return 0;
  },
  async migrateDealsToStage() {
    return 0;
  },
};

/**
 * Forward-compatible extension hook for validating and migrating non-deleted Deals
 * when a `PipelineStage` is deactivated. Phase 2+ registers the Deal-table implementation.
 */
export class StageDealMigrationRegistry {
  private hook: StageDealMigrationHook = NOOP_STAGE_DEAL_HOOK;

  setHook(hook: StageDealMigrationHook): void {
    this.hook = hook;
  }

  getHook(): StageDealMigrationHook {
    return this.hook;
  }
}
