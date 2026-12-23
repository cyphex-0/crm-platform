import type { BizPilotPrismaClient } from "@bizpilot/database";
import type { Logger } from "pino";
import type {
  EmailOutboxService,
  OutboxBatchResult,
} from "../infrastructure/email/outbox.service.js";

export async function runEmailOutboxSweep(deps: {
  prisma: BizPilotPrismaClient;
  outboxService: EmailOutboxService;
  batchSize: number;
  logger: Logger;
}): Promise<OutboxBatchResult> {
  const startedAt = new Date();
  try {
    const result = await deps.outboxService.processBatch(deps.batchSize);
    const finishedAt = new Date();
    if (result.processed > 0) {
      await deps.prisma.jobExecutionLog.create({
        data: {
          jobName: "email-outbox",
          status: "SUCCEEDED",
          startedAt,
          finishedAt,
          durationMs: finishedAt.getTime() - startedAt.getTime(),
          processedCount: result.processed,
          metadataJson: { ...result },
        },
      });
    }
    return result;
  } catch (error) {
    const finishedAt = new Date();
    const message = error instanceof Error ? error.message : String(error);
    deps.logger.error({ err: error }, "Email outbox sweep failed");
    await deps.prisma.jobExecutionLog
      .create({
        data: {
          jobName: "email-outbox",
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
