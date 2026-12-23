import type { BizPilotPrismaClient } from "@bizpilot/database";
import type { Logger } from "pino";
import type {
  RenewalAlertSweepResult,
  RenewalService,
} from "../modules/renewals/renewal.service.js";

/**
 * Advisory-locked daily contract renewal alerts sweep.
 * Skips idle `jobExecutionLog` writes when zero alerts fire to preserve Neon Free compute quota.
 */
export async function runRenewalAlertsSweep(deps: {
  prisma: BizPilotPrismaClient;
  renewalService: RenewalService;
  logger: Logger;
  now?: Date;
}): Promise<RenewalAlertSweepResult> {
  const startedAt = new Date();
  try {
    const result = await deps.renewalService.runRenewalAlertsSweep(deps.now);
    if (result.alertedCount > 0) {
      const finishedAt = new Date();
      await deps.prisma.jobExecutionLog.create({
        data: {
          jobName: "renewal-alerts",
          status: "SUCCEEDED",
          startedAt,
          finishedAt,
          durationMs: finishedAt.getTime() - startedAt.getTime(),
          processedCount: result.alertedCount,
          metadataJson: {
            evaluatedCount: result.evaluatedCount,
            alertedCount: result.alertedCount,
          },
        },
      });
    }
    return result;
  } catch (error) {
    const finishedAt = new Date();
    const message = error instanceof Error ? error.message : String(error);
    deps.logger.error({ err: error }, "Contract renewal alerts sweep failed");
    await deps.prisma.jobExecutionLog
      .create({
        data: {
          jobName: "renewal-alerts",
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
