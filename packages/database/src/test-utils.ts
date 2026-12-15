import { Pool } from "pg";
import { disconnectPrisma } from "./client.js";

export function resolveDatabaseUrl(explicitUrl?: string): string {
  const url = explicitUrl ?? process.env.DATABASE_URL;
  if (!url || url.trim().length === 0) {
    throw new Error("DATABASE_URL must be set to connect to PostgreSQL");
  }
  return url;
}

export function createTestPgPool(databaseUrl?: string): Pool {
  return new Pool({
    connectionString: resolveDatabaseUrl(databaseUrl),
    max: 10,
  });
}

export async function getInstalledExtensions(pool: Pool): Promise<string[]> {
  const res = await pool.query<{ extname: string }>(
    `SELECT extname FROM pg_extension WHERE extname IN ('pg_trgm', 'pgcrypto') ORDER BY extname ASC`,
  );
  return res.rows.map((row) => row.extname);
}

export async function closeTestDb(pool?: Pool): Promise<void> {
  if (pool) {
    await pool.end();
  }
  await disconnectPrisma();
}
