import type { SequenceType } from "@bizpilot/shared";
import { Prisma } from "@prisma/client";

export interface SequenceQueryExecutor {
  $queryRaw<T = unknown>(query: Prisma.Sql): Promise<T>;
}

interface SequenceRow {
  currentValue: number;
}

/**
 * Atomically upserts and increments the per-organization sequence counter for a given
 * `sequenceType` and `periodYear` inside the caller's active database transaction.
 */
export async function nextOrgSequence(
  tx: SequenceQueryExecutor,
  organizationId: string,
  sequenceType: SequenceType,
  periodYear: number,
): Promise<number> {
  const rows = await tx.$queryRaw<SequenceRow[]>(Prisma.sql`
    INSERT INTO "OrganizationSequence" ("id", "organizationId", "sequenceType", "periodYear", "currentValue")
    VALUES (gen_random_uuid(), ${organizationId}::uuid, ${sequenceType}::"SequenceType", ${periodYear}, 1)
    ON CONFLICT ("organizationId", "sequenceType", "periodYear")
    DO UPDATE SET "currentValue" = "OrganizationSequence"."currentValue" + 1
    RETURNING "currentValue"
  `);

  const currentValue = rows[0]?.currentValue;
  if (typeof currentValue !== "number" || !Number.isFinite(currentValue)) {
    throw new Error("Failed to increment OrganizationSequence");
  }
  return currentValue;
}

export function formatQuotationNumber(periodYear: number, sequenceValue: number): string {
  return `QT-${periodYear}-${String(sequenceValue).padStart(4, "0")}`;
}
