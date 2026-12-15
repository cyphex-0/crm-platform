import { createHash } from "node:crypto";
import type { Pool, PoolClient } from "pg";

export type AdvisoryLockResult<T> = { acquired: true; result: T } | { acquired: false };

/**
 * Hashes an arbitrary lock key string into a deterministic pair of signed 32-bit integers
 * for `pg_try_advisory_lock(int4, int4)` and `pg_advisory_unlock(int4, int4)`.
 */
export function deriveAdvisoryLockPair(lockKey: string): readonly [number, number] {
  const digest = createHash("sha256").update(lockKey, "utf8").digest();
  return [digest.readInt32BE(0), digest.readInt32BE(4)] as const;
}

/**
 * Executes `fn` while holding a PostgreSQL session advisory lock on a **dedicated pinned
 * `pg.Pool` client connection**, guaranteeing `pg_try_advisory_lock` and `pg_advisory_unlock`
 * execute on the exact same PostgreSQL backend session and releasing the connection in `finally`.
 */
export async function withAdvisoryLock<T>(
  pool: Pool,
  lockKey: string,
  fn: () => Promise<T>,
): Promise<AdvisoryLockResult<T>> {
  const [key1, key2] = deriveAdvisoryLockPair(lockKey);
  const client: PoolClient = await pool.connect();
  let acquired = false;

  try {
    const lockQuery = await client.query<{ acquired: boolean }>(
      "SELECT pg_try_advisory_lock($1, $2) AS acquired",
      [key1, key2],
    );
    acquired = lockQuery.rows[0]?.acquired === true;
    if (!acquired) {
      return { acquired: false };
    }

    const result = await fn();
    return { acquired: true, result };
  } finally {
    if (acquired) {
      try {
        await client.query("SELECT pg_advisory_unlock($1, $2)", [key1, key2]);
      } catch (unlockError) {
        console.error(`Failed to release PostgreSQL advisory lock "${lockKey}":`, unlockError);
      }
    }
    client.release();
  }
}
