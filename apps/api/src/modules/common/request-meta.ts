import { ConflictError } from "@bizpilot/shared";
import { Prisma, type BizPilotPrismaClient } from "@bizpilot/database";

export type DbExecutor = Prisma.TransactionClient | BizPilotPrismaClient;

export interface RequestMeta {
  ipAddress?: string | null;
  userAgent?: string | null;
  requestId?: string | null;
}

export function slugify(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

export function isPrismaUniqueViolation(error: unknown, targetField?: string): boolean {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== "P2002") {
    return false;
  }
  if (!targetField) {
    return true;
  }
  const target = error.meta?.["target"];
  if (Array.isArray(target)) {
    return target.some((entry) => String(entry) === targetField);
  }
  if (typeof target === "string") {
    return target.includes(targetField);
  }
  return false;
}

export function mapUniqueViolation(error: unknown, message: string, targetField?: string): never {
  if (isPrismaUniqueViolation(error, targetField)) {
    throw new ConflictError(message);
  }
  throw error;
}
