import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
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
 * Production-safe database seed entrypoint.
 * Tenant workspaces are bootstrapped dynamically on registration via `WorkspaceBootstrapService`
 * using `default-workspace-config.ts`; no fake customer/organization data is inserted here.
 */
async function main(): Promise<void> {
  loadRootEnvIfNeeded();
  const prisma = getPrismaClient();
  await prisma.$queryRaw`SELECT 1`;
}

main()
  .catch((error: unknown) => {
    console.error("Database seed check failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await disconnectPrisma();
  });
