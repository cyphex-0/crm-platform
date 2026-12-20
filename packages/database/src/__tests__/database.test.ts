import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Pool } from "pg";
import {
  DEFAULT_LEAD_SCORING_RULES,
  DEFAULT_PIPELINE_STAGES,
  DEFAULT_WIN_LOSS_REASONS,
} from "../bootstrap/default-workspace-config.js";
import { DEMO_ACCOUNTS, DEMO_WORKSPACE_SLUG, seedDemoWorkspace } from "../bootstrap/demo-seed.js";
import { getPrismaClient } from "../client.js";
import { withAdvisoryLock } from "../locks.js";
import { closeTestDb, createTestPgPool, getInstalledExtensions } from "../test-utils.js";

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

describe("packages/database — live PostgreSQL extensions & advisory locks", () => {
  let pool: Pool;

  beforeAll(() => {
    pool = createTestPgPool();
  });

  afterAll(async () => {
    await closeTestDb(pool);
  });

  it("has pg_trgm and pgcrypto extensions installed", async () => {
    const extensions = await getInstalledExtensions(pool);
    expect(extensions).toEqual(["pg_trgm", "pgcrypto"]);

    const fnCheck = await pool.query<{ sim: number; uuid: string }>(
      "SELECT similarity('bizpilot', 'bizpilot')::float8 AS sim, gen_random_uuid()::text AS uuid",
    );
    expect(fnCheck.rows[0]?.sim).toBe(1);
    expect(fnCheck.rows[0]?.uuid).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
    );
  });

  it("enforces mutual exclusion across concurrent withAdvisoryLock calls on the same key", async () => {
    const lockKey = `test:advisory:${Date.now()}`;
    let activeWorkers = 0;
    let maxConcurrentWorkers = 0;

    const results = await Promise.all(
      Array.from({ length: 5 }, (_, idx) =>
        withAdvisoryLock(pool, lockKey, async () => {
          activeWorkers += 1;
          maxConcurrentWorkers = Math.max(maxConcurrentWorkers, activeWorkers);
          await sleep(150);
          activeWorkers -= 1;
          return idx;
        }),
      ),
    );

    const acquired = results.filter((r) => r.acquired);
    const skipped = results.filter((r) => !r.acquired);

    expect(acquired).toHaveLength(1);
    expect(skipped).toHaveLength(4);
    expect(maxConcurrentWorkers).toBe(1);

    // Once released, the same key can be re-acquired immediately
    const reacquired = await withAdvisoryLock(pool, lockKey, async () => "ok");
    expect(reacquired).toEqual({ acquired: true, result: "ok" });
  });

  it("allows independent lock keys concurrently and releases lock on callback throw", async () => {
    const keyA = `test:advisory:a:${Date.now()}`;
    const keyB = `test:advisory:b:${Date.now()}`;

    const [resA, resB] = await Promise.all([
      withAdvisoryLock(pool, keyA, async () => {
        await sleep(50);
        return "A";
      }),
      withAdvisoryLock(pool, keyB, async () => {
        await sleep(50);
        return "B";
      }),
    ]);

    expect(resA).toEqual({ acquired: true, result: "A" });
    expect(resB).toEqual({ acquired: true, result: "B" });

    const errorKey = `test:advisory:err:${Date.now()}`;
    await expect(
      withAdvisoryLock(pool, errorKey, async () => {
        throw new Error("boom");
      }),
    ).rejects.toThrow("boom");

    const afterError = await withAdvisoryLock(pool, errorKey, async () => "recovered");
    expect(afterError).toEqual({ acquired: true, result: "recovered" });
  });

  it("idempotently seeds the 3-role demo workspace and resets lockout state on re-seed", async () => {
    const prisma = getPrismaClient();
    const first = await seedDemoWorkspace(prisma);
    expect(first.organizationSlug).toBe(DEMO_WORKSPACE_SLUG);
    expect(first.users).toHaveLength(DEMO_ACCOUNTS.length);

    // Simulate a locked-out demo account before re-running seed.
    const futureLock = new Date(Date.now() + 15 * 60 * 1000);
    await prisma.user.update({
      where: { normalizedEmail: "rep@bizpilot.demo" },
      data: {
        failedLoginAttempts: 5,
        lockedUntil: futureLock,
      },
    });

    const second = await seedDemoWorkspace(prisma);
    expect(second.organizationId).toBe(first.organizationId);
    expect(second.insertedScoringRules).toBe(0);

    const [settings, stages, reasons, rules, users] = await Promise.all([
      prisma.organizationSettings.findUnique({ where: { organizationId: first.organizationId } }),
      prisma.pipelineStage.findMany({ where: { organizationId: first.organizationId } }),
      prisma.winLossReason.findMany({ where: { organizationId: first.organizationId } }),
      prisma.leadScoringRule.findMany({ where: { organizationId: first.organizationId } }),
      prisma.user.findMany({
        where: { normalizedEmail: { in: DEMO_ACCOUNTS.map((a) => a.email) } },
        orderBy: { email: "asc" },
      }),
    ]);

    expect(settings).not.toBeNull();
    expect(stages).toHaveLength(DEFAULT_PIPELINE_STAGES.length);
    expect(reasons).toHaveLength(DEFAULT_WIN_LOSS_REASONS.length);
    expect(rules).toHaveLength(DEFAULT_LEAD_SCORING_RULES.length);
    expect(users).toHaveLength(3);

    for (const user of users) {
      expect(user.organizationId).toBe(first.organizationId);
      expect(user.status).toBe("ACTIVE");
      expect(user.failedLoginAttempts).toBe(0);
      expect(user.lockedUntil).toBeNull();
    }

    const repUser = users.find((u) => u.role === "REP");
    expect(repUser?.isRoutingEligible).toBe(true);
    expect(repUser?.isAvailableForRouting).toBe(true);
  });
});
