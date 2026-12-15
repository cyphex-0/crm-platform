import { disconnectPrisma, getPrismaClient } from "../src/client.js";

/**
 * Production-safe database seed entrypoint.
 * Tenant workspaces are bootstrapped dynamically on registration via `WorkspaceBootstrapService`
 * using `default-workspace-config.ts`; no fake customer/organization data is inserted here.
 */
async function main(): Promise<void> {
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
