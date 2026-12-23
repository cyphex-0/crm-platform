import type { BizPilotPrismaClient } from "@bizpilot/database";
import type { Logger } from "pino";
import type {
  StaleDealRiskService,
  StaleDealSweepResult,
} from "../modules/scoring-risk/stale-deal-risk.service.js";

/**
 * Advisory-locked daily stale deal risk sweep. Skips idle `jobExecutionLog` writes when
 * zero deals are flagged to preserve Neon Free compute quota.
 */
export async function runStaleDealsSweep(deps: {
  prisma: BizPilotPrismaClient;
  staleDealRiskService: StaleDealRiskService;
  logger: Logger;
  now?: Date;
}): Promise<StaleDealSweepResult> {
  const startedAt = new Date();
  try {
    const result = await deps.staleDealRiskService.runSweep(deps.now);
    if (result.flaggedCount > 0) {
      const finishedAt = new Date();
      await deps.prisma.jobExecutionLog.create({
        data: {
          jobName: "stale-deals",
          status: "SUCCEEDED",
          startedAt,
          finishedAt,
          durationMs: finishedAt.getTime() - startedAt.getTime(),
          processedCount: result.flaggedCount,
          metadataJson: {
            evaluatedCount: result.evaluatedCount,
            flaggedCount: result.flaggedCount,
          },
        },
      });
    }
    return result;
  } catch (error) {
    const finishedAt = new Date();
    const message = error instanceof Error ? error.message : String(error);
    deps.logger.error({ err: error }, "Stale deal risk sweep failed");
    await deps.prisma.jobExecutionLog
      .create({
        data: {
          jobName: "stale-deals",
          status: "FAILED",
          startedAt,
          finishedAt,
          durationMs: finishedAt.getTime() - startedAt.getTime(),
          processedCount: 0,
          errorMessage: message.slice(0, 2000),
        },
      })
      .catch(() => undefined);
    throw error;
  }
}
