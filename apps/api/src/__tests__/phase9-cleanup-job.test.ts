import { randomUUID } from "node:crypto";
import { Readable } from "node:stream";
import { Pool, disconnectPrisma, withAdvisoryLock } from "@bizpilot/database";
import { ExternalServiceError } from "@bizpilot/shared";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createLogger } from "../infrastructure/logger.js";
import type { StorageProvider } from "../infrastructure/storage/storage.interface.js";
import { runCleanupSweep } from "../jobs/cleanup.job.js";
import { createLiveTestHarness, type LiveTestHarness } from "./phase1-helpers.js";

function createFakeStorage(options?: { failKeys?: Set<string>; notFoundKeys?: Set<string> }) {
  const deletedKeys: string[] = [];
  const failKeys = options?.failKeys ?? new Set<string>();
  const notFoundKeys = options?.notFoundKeys ?? new Set<string>();

  const provider: StorageProvider = {
    async putObject() {},
    async getObjectStream() {
      return Readable.from([]);
    },
    async getObjectBuffer() {
      return Buffer.alloc(0);
    },
    async deleteObject(key: string) {
      if (failKeys.has(key)) {
        throw new ExternalServiceError("Simulated transient S3 outage", { key });
      }
      if (notFoundKeys.has(key)) {
        throw new ExternalServiceError(
          "Failed to delete object from storage",
          { key },
          {
            name: "NoSuchKey",
            $metadata: { httpStatusCode: 404 },
          },
        );
      }
      deletedKeys.push(key);
    },
  };

  return { provider, deletedKeys };
}

async function registerOrg(harness: LiveTestHarness, label: string) {
  const suffix = randomUUID().slice(0, 8);
  const response = await request(harness.runtime.app)
    .post("/api/v1/auth/register-workspace")
    .send({
      organizationName: `${label} ${suffix}`,
      fullName: `${label} Admin`,
      email: `${label.toLowerCase().replaceAll(" ", "-")}-${suffix}@example.com`,
      password: "Password123!",
    });
  expect(response.status).toBe(201);
  return {
    orgId: response.body.organization.id as string,
    userId: response.body.user.id as string,
  };
}

describe("Phase 9: Advisory-Locked CLEANUP_CRON Job", () => {
  let harness: LiveTestHarness;
  let pgPool: Pool;

  beforeAll(async () => {
    harness = await createLiveTestHarness();
    pgPool = new Pool({ connectionString: process.env.DATABASE_URL, max: 4 });
  });

  afterAll(async () => {
    await pgPool.end();
    await harness.close();
    await disconnectPrisma();
  });

  it("purges expired CSV artifacts (S3-first), aged auth tokens, and aged soft-deleted attachments while preserving active/recent rows", async () => {
    const { orgId, userId } = await registerOrg(harness, "Cleanup Job Org");
    const logger = createLogger(harness.env);
    const now = new Date();
    const daysAgo = (d: number) => new Date(now.getTime() - d * 24 * 60 * 60 * 1000);

    // Track created org for clean teardown
    try {
      const expiredCsvKey = `orgs/${orgId}/imports/expired-${randomUUID()}.csv`;
      const expiredErrKey = `orgs/${orgId}/imports/expired-err-${randomUUID()}.csv`;
      const missingCsvKey = `orgs/${orgId}/imports/missing-${randomUUID()}.csv`;
      const failingCsvKey = `orgs/${orgId}/imports/fail-${randomUUID()}.csv`;
      const activeCsvKey = `orgs/${orgId}/imports/active-${randomUUID()}.csv`;

      const expiredCsvJob = await harness.prisma.csvImportJob.create({
        data: {
          organizationId: orgId,
          createdById: userId,
          storageKey: expiredCsvKey,
          errorReportStorageKey: expiredErrKey,
          originalFilename: "expired.csv",
          status: "COMPLETED",
          expiresAt: daysAgo(1),
        },
      });
      const missingCsvJob = await harness.prisma.csvImportJob.create({
        data: {
          organizationId: orgId,
          createdById: userId,
          storageKey: missingCsvKey,
          originalFilename: "missing.csv",
          status: "COMPLETED",
          expiresAt: daysAgo(2),
        },
      });
      const failingCsvJob = await harness.prisma.csvImportJob.create({
        data: {
          organizationId: orgId,
          createdById: userId,
          storageKey: failingCsvKey,
          originalFilename: "fail.csv",
          status: "COMPLETED",
          expiresAt: daysAgo(3),
        },
      });
      const activeCsvJob = await harness.prisma.csvImportJob.create({
        data: {
          organizationId: orgId,
          createdById: userId,
          storageKey: activeCsvKey,
          originalFilename: "active.csv",
          status: "READY",
          expiresAt: new Date(now.getTime() + 5 * 24 * 60 * 60 * 1000),
        },
      });

      // 2. RefreshSession: old expired, old revoked, recently revoked (must keep for reuse detection), active
      const family = randomUUID();
      const oldExpiredSession = await harness.prisma.refreshSession.create({
        data: {
          userId,
          organizationId: orgId,
          tokenFamilyId: family,
          tokenHash: randomUUID().replaceAll("-", "") + randomUUID().replaceAll("-", ""),
          expiresAt: daysAgo(10),
        },
      });
      const oldRevokedSession = await harness.prisma.refreshSession.create({
        data: {
          userId,
          organizationId: orgId,
          tokenFamilyId: family,
          tokenHash: randomUUID().replaceAll("-", "") + randomUUID().replaceAll("-", ""),
          expiresAt: new Date(now.getTime() + 10 * 24 * 60 * 60 * 1000),
          revokedAt: daysAgo(10),
        },
      });
      const recentRevokedSession = await harness.prisma.refreshSession.create({
        data: {
          userId,
          organizationId: orgId,
          tokenFamilyId: family,
          tokenHash: randomUUID().replaceAll("-", "") + randomUUID().replaceAll("-", ""),
          expiresAt: new Date(now.getTime() + 10 * 24 * 60 * 60 * 1000),
          revokedAt: daysAgo(2),
        },
      });
      const activeSession = await harness.prisma.refreshSession.create({
        data: {
          userId,
          organizationId: orgId,
          tokenFamilyId: family,
          tokenHash: randomUUID().replaceAll("-", "") + randomUUID().replaceAll("-", ""),
          expiresAt: new Date(now.getTime() + 20 * 24 * 60 * 60 * 1000),
        },
      });

      // 3. PasswordResetToken: old used, recent used, active
      const oldReset = await harness.prisma.passwordResetToken.create({
        data: {
          userId,
          tokenHash: randomUUID().replaceAll("-", "") + randomUUID().replaceAll("-", ""),
          expiresAt: daysAgo(15),
          usedAt: daysAgo(15),
        },
      });
      const recentReset = await harness.prisma.passwordResetToken.create({
        data: {
          userId,
          tokenHash: randomUUID().replaceAll("-", "") + randomUUID().replaceAll("-", ""),
          expiresAt: daysAgo(1),
        },
      });

      // 4. Attachments: aged soft-deleted, failing S3 delete, recent soft-deleted, active
      const agedAttKey = `orgs/${orgId}/attachments/aged-${randomUUID()}.pdf`;
      const failingAttKey = `orgs/${orgId}/attachments/fail-${randomUUID()}.pdf`;
      const recentAttKey = `orgs/${orgId}/attachments/recent-${randomUUID()}.pdf`;
      const activeAttKey = `orgs/${orgId}/attachments/active-${randomUUID()}.pdf`;

      const agedAtt = await harness.prisma.attachment.create({
        data: {
          organizationId: orgId,
          uploadedById: userId,
          storageKey: agedAttKey,
          originalFilename: "old.pdf",
          mimeType: "application/pdf",
          sizeBytes: 128,
          deletedAt: daysAgo(45),
          deletedById: userId,
        },
      });
      const failingAtt = await harness.prisma.attachment.create({
        data: {
          organizationId: orgId,
          uploadedById: userId,
          storageKey: failingAttKey,
          originalFilename: "retry.pdf",
          mimeType: "application/pdf",
          sizeBytes: 128,
          deletedAt: daysAgo(40),
          deletedById: userId,
        },
      });
      const recentAtt = await harness.prisma.attachment.create({
        data: {
          organizationId: orgId,
          uploadedById: userId,
          storageKey: recentAttKey,
          originalFilename: "recent.pdf",
          mimeType: "application/pdf",
          sizeBytes: 128,
          deletedAt: daysAgo(5),
          deletedById: userId,
        },
      });
      const activeAtt = await harness.prisma.attachment.create({
        data: {
          organizationId: orgId,
          uploadedById: userId,
          storageKey: activeAttKey,
          originalFilename: "active.pdf",
          mimeType: "application/pdf",
          sizeBytes: 128,
        },
      });

      const fakeStorage = createFakeStorage({
        failKeys: new Set([failingCsvKey, failingAttKey]),
        notFoundKeys: new Set([missingCsvKey]),
      });

      const beforeLogs = await harness.prisma.jobExecutionLog.count({
        where: { jobName: "cleanup", status: "SUCCEEDED" },
      });

      const sweep = await runCleanupSweep({
        prisma: harness.prisma,
        storage: fakeStorage.provider,
        logger,
        now,
        softDeletedAttachmentRetentionDays: 30,
        expiredAuthTokenRetentionDays: 7,
      });

      expect(sweep.expiredCsvArtifactsPurged).toBe(2);
      expect(sweep.expiredRefreshSessionsDeleted).toBe(2);
      expect(sweep.expiredPasswordResetTokensDeleted).toBe(1);
      expect(sweep.softDeletedAttachmentsPurged).toBe(1);
      expect(sweep.storageErrors).toBe(2);
      expect(fakeStorage.deletedKeys).toContain(expiredCsvKey);
      expect(fakeStorage.deletedKeys).toContain(expiredErrKey);
      expect(fakeStorage.deletedKeys).toContain(agedAttKey);

      // Deleted rows gone
      expect(
        await harness.prisma.csvImportJob.findUnique({ where: { id: expiredCsvJob.id } }),
      ).toBeNull();
      expect(
        await harness.prisma.csvImportJob.findUnique({ where: { id: missingCsvJob.id } }),
      ).toBeNull();
      expect(
        await harness.prisma.refreshSession.findUnique({ where: { id: oldExpiredSession.id } }),
      ).toBeNull();
      expect(
        await harness.prisma.refreshSession.findUnique({ where: { id: oldRevokedSession.id } }),
      ).toBeNull();
      expect(
        await harness.prisma.passwordResetToken.findUnique({ where: { id: oldReset.id } }),
      ).toBeNull();
      expect(await harness.prisma.attachment.findUnique({ where: { id: agedAtt.id } })).toBeNull();

      // Deferred (transient S3 failure), recent, and active rows preserved for safety/retry
      expect(
        await harness.prisma.csvImportJob.findUnique({ where: { id: failingCsvJob.id } }),
      ).not.toBeNull();
      expect(
        await harness.prisma.csvImportJob.findUnique({ where: { id: activeCsvJob.id } }),
      ).not.toBeNull();
      expect(
        await harness.prisma.refreshSession.findUnique({ where: { id: recentRevokedSession.id } }),
      ).not.toBeNull();
      expect(
        await harness.prisma.refreshSession.findUnique({ where: { id: activeSession.id } }),
      ).not.toBeNull();
      expect(
        await harness.prisma.passwordResetToken.findUnique({ where: { id: recentReset.id } }),
      ).not.toBeNull();
      expect(
        await harness.prisma.attachment.findUnique({ where: { id: failingAtt.id } }),
      ).not.toBeNull();
      expect(
        await harness.prisma.attachment.findUnique({ where: { id: recentAtt.id } }),
      ).not.toBeNull();
      expect(
        await harness.prisma.attachment.findUnique({ where: { id: activeAtt.id } }),
      ).not.toBeNull();

      // Succeeding cleanup with work recorded one JobExecutionLog row
      const afterLogs = await harness.prisma.jobExecutionLog.count({
        where: { jobName: "cleanup", status: "SUCCEEDED" },
      });
      expect(afterLogs).toBe(beforeLogs + 1);
    } finally {
      await harness.prisma.organization.delete({ where: { id: orgId } }).catch(() => undefined);
    }
  });

  it("skips idle JobExecutionLog writes on zero work and enforces advisory lock exclusion", async () => {
    const logger = createLogger(harness.env);
    const fakeStorage = createFakeStorage();

    // Clean out prior failing fixtures so next sweep is truly idle (use far-past `now`).
    const beforeCount = await harness.prisma.jobExecutionLog.count({
      where: { jobName: "cleanup" },
    });
    const idleResult = await runCleanupSweep({
      prisma: harness.prisma,
      storage: fakeStorage.provider,
      logger,
      now: new Date("2020-01-01T00:00:00.000Z"),
    });
    expect(idleResult.totalProcessed).toBe(0);
    expect(idleResult.storageErrors).toBe(0);
    expect(await harness.prisma.jobExecutionLog.count({ where: { jobName: "cleanup" } })).toBe(
      beforeCount,
    );

    // Advisory lock exclusion test on 'job:cleanup'
    const outcome = await withAdvisoryLock(pgPool, "job:cleanup", async () => {
      const concurrent = await withAdvisoryLock(
        pgPool,
        "job:cleanup",
        async () => "should-not-run",
      );
      expect(concurrent.acquired).toBe(false);
      return "holder-finished";
    });
    expect(outcome.acquired).toBe(true);
    if (outcome.acquired) {
      expect(outcome.result).toBe("holder-finished");
    }
  });
});
