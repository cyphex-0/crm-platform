import { PrismaClient } from "@prisma/client";

export type SlowQueryLogger = (event: {
  durationMs: number;
  query: string;
  params: string;
}) => void;

export interface CreatePrismaClientOptions {
  slowQueryThresholdMs?: number;
  onSlowQuery?: SlowQueryLogger;
}

const DEFAULT_SLOW_QUERY_THRESHOLD_MS = 250;

function parseSlowQueryThreshold(explicit?: number): number {
  if (explicit !== undefined && Number.isFinite(explicit) && explicit >= 0) {
    return explicit;
  }
  const envVal = process.env.SLOW_QUERY_THRESHOLD_MS;
  if (envVal !== undefined) {
    const parsed = Number(envVal);
    if (Number.isFinite(parsed) && parsed >= 0) {
      return parsed;
    }
  }
  return DEFAULT_SLOW_QUERY_THRESHOLD_MS;
}

function createConfiguredPrismaClient(options: CreatePrismaClientOptions = {}) {
  const thresholdMs = parseSlowQueryThreshold(options.slowQueryThresholdMs);
  const client = new PrismaClient({
    log: [
      { emit: "event", level: "query" },
      { emit: "stdout", level: "warn" },
      { emit: "stdout", level: "error" },
    ],
  });

  client.$on("query", (event) => {
    if (event.duration >= thresholdMs) {
      if (options.onSlowQuery) {
        options.onSlowQuery({
          durationMs: event.duration,
          query: event.query,
          params: event.params,
        });
      } else {
        console.warn(`[prisma:slow-query] ${event.duration}ms | ${event.query}`);
      }
    }
  });

  return client;
}

export type BizPilotPrismaClient = ReturnType<typeof createConfiguredPrismaClient>;

const globalForPrisma = globalThis as unknown as {
  __bizpilotPrisma?: BizPilotPrismaClient;
};

/**
 * Returns the process-wide singleton Prisma Client configured with slow-query monitoring.
 */
export function getPrismaClient(options?: CreatePrismaClientOptions): BizPilotPrismaClient {
  if (!globalForPrisma.__bizpilotPrisma) {
    globalForPrisma.__bizpilotPrisma = createConfiguredPrismaClient(options);
  }
  return globalForPrisma.__bizpilotPrisma;
}

export async function disconnectPrisma(): Promise<void> {
  if (globalForPrisma.__bizpilotPrisma) {
    await globalForPrisma.__bizpilotPrisma.$disconnect();
    globalForPrisma.__bizpilotPrisma = undefined;
  }
}
