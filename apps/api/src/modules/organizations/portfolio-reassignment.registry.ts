import type { Prisma } from "@bizpilot/database";

export interface PortfolioReassignmentContext {
  tx: Prisma.TransactionClient;
  organizationId: string;
  fromUserId: string;
  toUserId: string;
  actorId: string;
}

export interface PortfolioReassignmentOutcome {
  reassignedCount: number;
}

export type PortfolioReassignmentHandler = (
  ctx: PortfolioReassignmentContext,
) => Promise<PortfolioReassignmentOutcome>;

/**
 * Forward-compatible extension hook invoked inside `deactivateUser`'s `$transaction`.
 * Phase 2/4/5 modules register Lead, Deal, and Task portfolio reassignment handlers here.
 */
export class PortfolioReassignmentRegistry {
  private readonly handlers = new Map<string, PortfolioReassignmentHandler>();

  registerHandler(name: string, handler: PortfolioReassignmentHandler): void {
    this.handlers.set(name, handler);
  }

  listHandlerNames(): string[] {
    return Array.from(this.handlers.keys());
  }

  async reassignAll(ctx: PortfolioReassignmentContext): Promise<{
    totalReassigned: number;
    byDomain: Record<string, number>;
  }> {
    let totalReassigned = 0;
    const byDomain: Record<string, number> = {};

    for (const [name, handler] of this.handlers.entries()) {
      const outcome = await handler(ctx);
      byDomain[name] = outcome.reassignedCount;
      totalReassigned += outcome.reassignedCount;
    }

    return { totalReassigned, byDomain };
  }
}
