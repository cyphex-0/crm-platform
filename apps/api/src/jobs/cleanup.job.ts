import type { BizPilotPrismaClient } from "@bizpilot/database";
import { NotFoundError } from "@bizpilot/shared";
import type { Logger } from "pino";
import type { StorageProvider } from "../infrastructure/storage/storage.interface.js";

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export const DEFAULT_CLEANUP_BATCH_SIZE = 100;
export const DEFAULT_SOFT_DELETED_ATTACHMENT_RETENTION_DAYS = 30;
export const DEFAULT_EXPIRED_AUTH_TOKEN_RETENTION_DAYS = 7;

export interface CleanupSweepResult {
  expiredCsvArtifactsPurged: number;
  expiredRefreshSessionsDeleted: number;
  expiredPasswordResetTokensDeleted: number;
  softDeletedAttachmentsPurged: number;
  totalProcessed: number;
  storageErrors: number;
}

function isIgnorableStorageNotFound(error: unknown): boolean {
  if (!error || typeof error !== "object") {
    return false;
  }
  if (error instanceof NotFoundError) {
    return true;
  }
  const maybeErr = error as {
    name?: string;
    Code?: string;
    code?: string;
    $metadata?: { httpStatusCode?: number };
    cause?: unknown;
  };
  if (
    maybeErr.name === "NoSuchKey" ||
    maybeErr.Code === "NoSuchKey" ||
    maybeErr.code === "NoSuchKey" ||
    maybeErr.name === "NotFound" ||
    maybeErr.Code === "NotFound" ||
    maybeErr.$metadata?.httpStatusCode === 404
  ) {
    return true;
  }
  if (maybeErr.cause && maybeErr.cause !== error) {
    return isIgnorableStorageNotFound(maybeErr.cause);
  }
  return false;
}

async function deleteStorageObjectIdempotent(storage: StorageProvider, key: string): Promise<void> {
  try {
    await storage.deleteObject(key);
  } catch (error) {
    if (isIgnorableStorageNotFound(error)) {
      return;
    }
    throw error;
  }
}

/**
 * Advisory-locked daily maintenance sweep (`CLEANUP_CRON`, lock `'job:cleanup'`):
 *  1. Purges expired `CsvImportJob` S3 artifacts (S3-first, DB row deleted only on success).
 *  2. Deletes expired/revoked `RefreshSession` rows past retention (preserving recent replays for reuse detection).
 *  3. Deletes expired/used `PasswordResetToken` rows past retention.
 *  4. Purges aged soft-deleted `Attachment` objects from S3/Backblaze B2 (per ADR-0003, S3-first).
 *
 * Skips idle `JobExecutionLog` writes when `totalProcessed === 0` to preserve Neon Free compute quota.
 */
export async function runCleanupSweep(deps: {
  prisma: BizPilotPrismaClient;
  storage: StorageProvider;
  logger: Logger;
  now?: Date;
  batchSize?: number;
  softDeletedAttachmentRetentionDays?: number;
  expiredAuthTokenRetentionDays?: number;
}): Promise<CleanupSweepResult> {
  const startedAt = new Date();
  const now = deps.now ?? startedAt;
  const batchSize = deps.batchSize ?? DEFAULT_CLEANUP_BATCH_SIZE;
  const attachmentRetentionDays =
    deps.softDeletedAttachmentRetentionDays ?? DEFAULT_SOFT_DELETED_ATTACHMENT_RETENTION_DAYS;
  const authRetentionDays =
    deps.expiredAuthTokenRetentionDays ?? DEFAULT_EXPIRED_AUTH_TOKEN_RETENTION_DAYS;

  const attachmentCutoff = new Date(now.getTime() - attachmentRetentionDays * MS_PER_DAY);
  const authCutoff = new Date(now.getTime() - authRetentionDays * MS_PER_DAY);

  const result: CleanupSweepResult = {
    expiredCsvArtifactsPurged: 0,
    expiredRefreshSessionsDeleted: 0,
    expiredPasswordResetTokensDeleted: 0,
    softDeletedAttachmentsPurged: 0,
    totalProcessed: 0,
    storageErrors: 0,
  };

  try {
    // 1. Expired CsvImportJob artifacts (S3-first; DB row deleted only after all object deletes succeed).
    const expiredCsvJobs = await deps.prisma.csvImportJob.findMany({
      where: {
        expiresAt: { not: null, lt: now },
      },
      orderBy: [{ expiresAt: "asc" }, { id: "asc" }],
      take: batchSize,
      select: {
        id: true,
        storageKey: true,
        errorReportStorageKey: true,
      },
    });

    for (const job of expiredCsvJobs) {
      try {
        await deleteStorageObjectIdempotent(deps.storage, job.storageKey);
        if (job.errorReportStorageKey) {
          await deleteStorageObjectIdempotent(deps.storage, job.errorReportStorageKey);
        }
        await deps.prisma.csvImportJob.deleteMany({
          where: { id: job.id },
        });
        result.expiredCsvArtifactsPurged += 1;
      } catch (error) {
        result.storageErrors += 1;
        deps.logger.warn(
          { err: error, jobId: job.id, storageKey: job.storageKey },
          "Cleanup sweep deferred expired CsvImportJob purge due to storage error",
        );
      }
    }

    // 2. Expired or revoked RefreshSession rows past retention.
    const refreshDelete = await deps.prisma.refreshSession.deleteMany({
      where: {
        OR: [{ expiresAt: { lt: authCutoff } }, { revokedAt: { not: null, lt: authCutoff } }],
      },
    });
    result.expiredRefreshSessionsDeleted = refreshDelete.count;

    // 3. Expired or used PasswordResetToken rows past retention.
    const resetDelete = await deps.prisma.passwordResetToken.deleteMany({
      where: {
        OR: [{ expiresAt: { lt: authCutoff } }, { usedAt: { not: null, lt: authCutoff } }],
      },
    });
    result.expiredPasswordResetTokensDeleted = resetDelete.count;

    // 4. Aged soft-deleted Attachment objects (ADR-0003; S3-first, DB row deleted only on success).
    const agedAttachments = await deps.prisma.attachment.findMany({
      where: {
        deletedAt: { not: null, lt: attachmentCutoff },
      },
      orderBy: [{ deletedAt: "asc" }, { id: "asc" }],
      take: batchSize,
      select: {
        id: true,
        storageKey: true,
      },
    });

    for (const attachment of agedAttachments) {
      try {
        await deleteStorageObjectIdempotent(deps.storage, attachment.storageKey);
        await deps.prisma.attachment.deleteMany({
          where: { id: attachment.id, deletedAt: { not: null } },
        });
        result.softDeletedAttachmentsPurged += 1;
      } catch (error) {
        result.storageErrors += 1;
        deps.logger.warn(
          { err: error, attachmentId: attachment.id, storageKey: attachment.storageKey },
          "Cleanup sweep deferred soft-deleted Attachment purge due to storage error",
        );
      }
    }

    result.totalProcessed =
      result.expiredCsvArtifactsPurged +
      result.expiredRefreshSessionsDeleted +
      result.expiredPasswordResetTokensDeleted +
      result.softDeletedAttachmentsPurged;

    if (result.totalProcessed > 0 || result.storageErrors > 0) {
      const finishedAt = new Date();
      await deps.prisma.jobExecutionLog.create({
        data: {
          jobName: "cleanup",
          status: result.storageErrors > 0 && result.totalProcessed === 0 ? "FAILED" : "SUCCEEDED",
          startedAt,
          finishedAt,
          durationMs: finishedAt.getTime() - startedAt.getTime(),
          processedCount: result.totalProcessed,
          metadataJson: {
            expiredCsvArtifactsPurged: result.expiredCsvArtifactsPurged,
            expiredRefreshSessionsDeleted: result.expiredRefreshSessionsDeleted,
            expiredPasswordResetTokensDeleted: result.expiredPasswordResetTokensDeleted,
            softDeletedAttachmentsPurged: result.softDeletedAttachmentsPurged,
            storageErrors: result.storageErrors,
          },
        },
      });
    }

    return result;
  } catch (error) {
    const finishedAt = new Date();
    const message = error instanceof Error ? error.message : String(error);
    deps.logger.error({ err: error }, "Cleanup sweep failed");
    await deps.prisma.jobExecutionLog
      .create({
        data: {
          jobName: "cleanup",
          status: "FAILED",
          startedAt,
          finishedAt,
          durationMs: finishedAt.getTime() - startedAt.getTime(),
          processedCount: result.totalProcessed,
          errorMessage: message.slice(0, 2000),
        },
      })
      .catch(() => undefined);
    throw error;
  }
}
