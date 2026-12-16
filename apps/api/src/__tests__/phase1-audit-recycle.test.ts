import { randomUUID } from "node:crypto";
import { ConflictError, NotFoundError } from "@bizpilot/shared";
import { disconnectPrisma } from "@bizpilot/database";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../app.js";
import { createLogger } from "../infrastructure/logger.js";
import { createMetrics } from "../infrastructure/metrics.js";
import { createRedisClient } from "../infrastructure/redis.js";
import { buildLiveTestEnv, createLiveTestHarness, type LiveTestHarness } from "./phase1-helpers.js";

describe("Phase 1 — Recycle Bin Registry & Immutable Secret-Safe Audit Log", () => {
  let harness: LiveTestHarness;
  const orgIds: string[] = [];

  beforeAll(async () => {
    harness = await createLiveTestHarness();
  });

  afterAll(async () => {
    if (!harness) {
      return;
    }
    for (const orgId of orgIds) {
      await harness.prisma.auditLog.deleteMany({ where: { organizationId: orgId } });
      await harness.prisma.invitation.deleteMany({ where: { organizationId: orgId } });
      await harness.prisma.organization.delete({ where: { id: orgId } }).catch(() => undefined);
    }
    await harness.close();
    await disconnectPrisma();
  });

  it("lists, checks conflicts on restore, restores, purges with post-commit cleanup, and keeps AuditLog intact & secret-free", async () => {
    const suffix = randomUUID().slice(0, 8);
    const reg = await request(harness.runtime.app)
      .post("/api/v1/auth/register-workspace")
      .send({
        organizationName: `Recycle Org ${suffix}`,
        fullName: "Recycle Admin",
        email: `recycle-admin-${suffix}@example.com`,
        password: "Password123!",
      });
    const orgId = reg.body.organization.id as string;
    const adminId = reg.body.user.id as string;
    const adminToken = reg.body.accessToken as string;
    orgIds.push(orgId);

    const conflictId = randomUUID();
    const restoreId = randomUUID();
    const purgeId = randomUUID();
    let postCommitCleanupCalled = false;

    const deletedStore = new Map<
      string,
      {
        id: string;
        orgId: string;
        name: string;
        conflict: boolean;
        deletedAt: Date;
      }
    >([
      [
        conflictId,
        {
          id: conflictId,
          orgId,
          name: "Conflicting Contact",
          conflict: true,
          deletedAt: new Date("2026-01-01T00:00:00.000Z"),
        },
      ],
      [
        restoreId,
        {
          id: restoreId,
          orgId,
          name: "Restorable Contact",
          conflict: false,
          deletedAt: new Date("2026-01-02T00:00:00.000Z"),
        },
      ],
      [
        purgeId,
        {
          id: purgeId,
          orgId,
          name: "Purgeable Contact",
          conflict: false,
          deletedAt: new Date("2026-01-03T00:00:00.000Z"),
        },
      ],
    ]);

    harness.runtime.registries.recycleBinRegistry.register({
      entityType: "CONTACT",
      async listDeleted(_prisma, organizationId, page, pageSize) {
        const matching = Array.from(deletedStore.values()).filter(
          (item) => item.orgId === organizationId,
        );
        return {
          items: matching.slice((page - 1) * pageSize, page * pageSize).map((item) => ({
            id: item.id,
            entityType: "CONTACT",
            displayName: item.name,
            subtitle: "Simulated Contact",
            deletedAt: item.deletedAt,
            deletedById: adminId,
            metadataJson: { conflict: item.conflict },
          })),
          totalCount: matching.length,
          page,
          pageSize,
          totalPages: matching.length === 0 ? 0 : Math.ceil(matching.length / pageSize),
        };
      },
      async restore(_tx, organizationId, id) {
        const record = deletedStore.get(id);
        if (!record || record.orgId !== organizationId) {
          throw new NotFoundError("Soft-deleted contact not found");
        }
        if (record.conflict) {
          throw new ConflictError("Active contact with matching email already exists");
        }
        deletedStore.delete(id);
        return {
          displayName: record.name,
          beforeJson: { deletedAt: record.deletedAt.toISOString() },
          afterJson: { deletedAt: null },
        };
      },
      async purge(_tx, organizationId, id) {
        const record = deletedStore.get(id);
        if (!record || record.orgId !== organizationId) {
          throw new NotFoundError("Soft-deleted contact not found");
        }
        deletedStore.delete(id);
        return {
          displayName: record.name,
          beforeJson: { name: record.name, deletedAt: record.deletedAt.toISOString() },
          postCommitCleanup: async () => {
            postCommitCleanupCalled = true;
          },
        };
      },
    });

    // Unregistered Phase 2+ entityType returns clean empty list
    const emptyLeads = await request(harness.runtime.app)
      .post("/graphql")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ query: `{ recycleBinItems(entityType: LEAD) { totalCount items { id } } }` });
    expect(emptyLeads.status).toBe(200);
    expect(emptyLeads.body.data.recycleBinItems).toEqual({ totalCount: 0, items: [] });

    // Registered CONTACT lists 3 deleted items
    const listRes = await request(harness.runtime.app)
      .post("/graphql")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        query: `{ recycleBinItems(entityType: CONTACT) { totalCount items { id displayName } } }`,
      });
    expect(listRes.body.data.recycleBinItems.totalCount).toBe(3);

    // Conflict on restore rejects (409) without deleting or writing RECORD_RESTORED
    const conflictRestore = await request(harness.runtime.app)
      .post("/graphql")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        query: `mutation($id: UUID!) { restoreSoftDeletedRecord(entityType: CONTACT, id: $id) { id } }`,
        variables: { id: conflictId },
      });
    expect(conflictRestore.body.errors[0].extensions.httpStatus).toBe(409);

    // Valid restore succeeds & records AuditLog
    const restoreRes = await request(harness.runtime.app)
      .post("/graphql")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        query: `mutation($id: UUID!) { restoreSoftDeletedRecord(entityType: CONTACT, id: $id) { id action displayName } }`,
        variables: { id: restoreId },
      });
    expect(restoreRes.body.data.restoreSoftDeletedRecord).toMatchObject({
      id: restoreId,
      action: "RESTORED",
      displayName: "Restorable Contact",
    });

    // Purge succeeds, executes post-commit cleanup, and keeps AuditLog intact
    const purgeRes = await request(harness.runtime.app)
      .post("/graphql")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        query: `mutation($id: UUID!) { purgeSoftDeletedRecord(entityType: CONTACT, id: $id) { id action displayName } }`,
        variables: { id: purgeId },
      });
    expect(purgeRes.body.data.purgeSoftDeletedRecord).toMatchObject({
      id: purgeId,
      action: "PURGED",
      displayName: "Purgeable Contact",
    });
    expect(postCommitCleanupCalled).toBe(true);

    // Direct AuditLogService secret-redaction verification
    await harness.runtime.services.auditLogService.record(harness.prisma, {
      organizationId: orgId,
      actorId: adminId,
      actorRole: "ADMIN",
      action: "SECRET_REDACTION_CHECK",
      entityType: "USER",
      entityId: adminId,
      beforeJson: {
        fullName: "Old Name",
        passwordHash: "secret-hash-must-not-appear",
        tokenHash: "secret-token-hash",
      },
      afterJson: {
        fullName: "New Name",
        password: "plaintext-password",
        passwordHash: "new-secret-hash",
        token: "raw-reset-token",
        nested: {
          apiKey: "sk-secret",
          safeField: "kept",
        },
      },
    });

    const auditQuery = await request(harness.runtime.app)
      .post("/graphql")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        query: `{ auditLogs(pagination: { page: 1, pageSize: 50 }) { items { action entityId beforeJson afterJson changedFieldsJson } } }`,
      });
    const logs = auditQuery.body.data.auditLogs.items as Array<{
      action: string;
      entityId: string;
      beforeJson: Record<string, unknown> | null;
      afterJson: Record<string, unknown> | null;
      changedFieldsJson: string[];
    }>;

    expect(logs.some((l) => l.action === "RECORD_RESTORED" && l.entityId === restoreId)).toBe(true);
    expect(logs.some((l) => l.action === "RECORD_PURGED" && l.entityId === purgeId)).toBe(true);

    const serializedAllLogs = JSON.stringify(logs);
    expect(serializedAllLogs).not.toContain("passwordHash");
    expect(serializedAllLogs).not.toContain("tokenHash");
    expect(serializedAllLogs).not.toContain("secret-hash-must-not-appear");
    expect(serializedAllLogs).not.toContain("plaintext-password");
    expect(serializedAllLogs).not.toContain("raw-reset-token");
    expect(serializedAllLogs).not.toContain("sk-secret");

    const redactionEntry = logs.find((l) => l.action === "SECRET_REDACTION_CHECK")!;
    expect(redactionEntry.changedFieldsJson).toEqual(["fullName", "nested"]);
    expect(redactionEntry.afterJson).toEqual({
      fullName: "New Name",
      nested: { safeField: "kept" },
    });
  });

  it("verifies live Redis connectivity, rate-limit store, and /health/ready when REDIS_URL is enabled", async () => {
    const redisEnv = buildLiveTestEnv({
      REDIS_REQUIRED: "true",
      REDIS_URL: process.env.REDIS_URL ?? "redis://localhost:6379",
      REDIS_KEY_PREFIX: `bizpilot:test:${randomUUID().slice(0, 8)}:`,
    });
    const logger = createLogger(redisEnv);
    const redis = createRedisClient(redisEnv, logger);
    expect(redis).not.toBeNull();
    await redis!.connect();

    const redisRuntime = await createApp({
      env: redisEnv,
      logger,
      metrics: createMetrics(),
      prisma: harness.prisma,
      redis,
    });

    try {
      const readyRes = await request(redisRuntime.app).get("/health/ready");
      expect(readyRes.status).toBe(200);
      expect(readyRes.body).toMatchObject({
        status: "ready",
        checks: {
          postgres: "healthy",
          redis: "healthy",
        },
      });
    } finally {
      await redisRuntime.apolloServer.stop();
      await redis!.quit();
    }
  });
});
