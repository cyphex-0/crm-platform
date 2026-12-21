import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { isDemoSeedDisabled, seedDemoWorkspace } from "../src/bootstrap/demo-seed.js";
import { disconnectPrisma, getPrismaClient } from "../src/client.js";

function loadRootEnvIfNeeded(): void {
  if (process.env.DATABASE_URL !== undefined) {
    return;
  }
  const envPath = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../.env");
  if (!existsSync(envPath)) {
    return;
  }
  for (const rawLine of readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) {
      continue;
    }
    const separatorIndex = line.indexOf("=");
    if (separatorIndex <= 0) {
      continue;
    }
    const key = line.slice(0, separatorIndex).trim();
    let value = line.slice(separatorIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (process.env[key] === undefined) {
      process.env[key] = value;
    }
  }
}

/**
 * Idempotent database seed entrypoint.
 * Bootstraps the `bizpilot-demo` workspace (settings, 7 stages, win/loss reasons,
 * starter scoring rules) and 3 active role accounts (`ADMIN`, `MANAGER`, `REP`).
 * Set `DISABLE_DEMO_SEED=true` to opt out.
 */
async function main(): Promise<void> {
  loadRootEnvIfNeeded();
  const prisma = getPrismaClient();
  await prisma.$queryRaw`SELECT 1`;

  if (isDemoSeedDisabled()) {
    process.stdout.write("Demo workspace seeding skipped (DISABLE_DEMO_SEED=true).\n");
    return;
  }

  const seeded = await seedDemoWorkspace(prisma);
  const summary = seeded.users.map((user) => `${user.role}:${user.email}`).join(", ");
  process.stdout.write(
    `Seeded workspace "${seeded.organizationSlug}" (${seeded.organizationName}) with ${seeded.users.length} active demo accounts [${summary}] (new scoring rules inserted: ${seeded.insertedScoringRules}).\n`,
  );
}

main()
  .catch((error: unknown) => {
    console.error("Database seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await disconnectPrisma();
  });
