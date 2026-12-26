import { clampPageSize, type OffsetPageResult, type UserRole } from "@bizpilot/shared";
import { Prisma, type AuditLog, type BizPilotPrismaClient } from "@bizpilot/database";
import type { DbExecutor, RequestMeta } from "../common/request-meta.js";

export interface RecordAuditEntry extends RequestMeta {
  organizationId: string;
  actorId?: string | null;
  actorRole?: UserRole | null;
  action: string;
  entityType: string;
  entityId: string;
  beforeJson?: Record<string, unknown> | null;
  afterJson?: Record<string, unknown> | null;
}

export interface ListAuditLogsFilter {
  action?: string | null;
  entityType?: string | null;
  entityId?: string | null;
  actorId?: string | null;
  fromDate?: Date | null;
  toDate?: Date | null;
}

export interface ListAuditLogsPagination {
  page?: number | null;
  pageSize?: number | null;
}

const SENSITIVE_KEY_EXACT = new Set([
  "password",
  "passwordhash",
  "token",
  "tokenhash",
  "secret",
  "accesstoken",
  "refreshtoken",
  "apikey",
  "webhooksecret",
  "webhooksecretencrypted",
  "webhooksecretiv",
  "webhooksecretauthtag",
  "smtppass",
  "privatekey",
  "authorization",
  "cookie",
]);

function isSensitiveKey(key: string): boolean {
  const normalized = key.toLowerCase();
  if (SENSITIVE_KEY_EXACT.has(normalized)) {
    return true;
  }
  return /(password|passwordhash|tokenhash|secret|accesstoken|refreshtoken|apikey|privatekey|token)$/i.test(
    key,
  );
}

function sanitizeJsonValue(value: unknown): unknown {
  if (value === null || value === undefined) {
    return null;
  }
  if (value instanceof Date) {
    return value.toISOString();
  }
  if (Prisma.Decimal.isDecimal(value)) {
    return value.toString();
  }
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeJsonValue(item));
  }
  if (typeof value === "object") {
    const cleanObj: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      if (isSensitiveKey(key)) {
        continue;
      }
      if (val !== undefined) {
        cleanObj[key] = sanitizeJsonValue(val);
      }
    }
    return cleanObj;
  }
  return value;
}

function sanitizeAuditPayload(
  payload: Record<string, unknown> | null | undefined,
): Record<string, unknown> | null {
  if (!payload) {
    return null;
  }
  const sanitized = sanitizeJsonValue(payload);
  if (sanitized && typeof sanitized === "object" && !Array.isArray(sanitized)) {
    return sanitized as Record<string, unknown>;
  }
  return null;
}

function canonicalStringify(value: unknown): string {
  if (value === null || value === undefined || typeof value !== "object") {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((v) => canonicalStringify(v)).join(",")}]`;
  }
  const entries = Object.entries(value as Record<string, unknown>).sort(([a], [b]) =>
    a.localeCompare(b),
  );
  return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonicalStringify(v)}`).join(",")}}`;
}

function computeChangedFields(
  before: Record<string, unknown> | null,
  after: Record<string, unknown> | null,
): string[] {
  const keys = new Set<string>([
    ...(before ? Object.keys(before) : []),
    ...(after ? Object.keys(after) : []),
  ]);

  const changed: string[] = [];
  for (const key of Array.from(keys).sort()) {
    const beforeVal = before ? before[key] : undefined;
    const afterVal = after ? after[key] : undefined;
    if (canonicalStringify(beforeVal) !== canonicalStringify(afterVal)) {
      changed.push(key);
    }
  }
  return changed;
}

/**
 * Strictly append-only, secret-redacting audit log service.
 * Exposes ONLY `record(tx, entry)` and read-only tenant-scoped queries — never update/delete.
 */
export class AuditLogService {
  constructor(
    private readonly prisma: BizPilotPrismaClient,
    private readonly maxPageSize: number,
  ) {}

  async record(tx: DbExecutor, entry: RecordAuditEntry): Promise<AuditLog> {
    const data = this.buildAuditCreateData(entry);
    return tx.auditLog.create({ data });
  }

  async recordMany(tx: DbExecutor, entries: RecordAuditEntry[]): Promise<void> {
    if (entries.length === 0) {
      return;
    }
    await tx.auditLog.createMany({
      data: entries.map((entry) => this.buildAuditCreateData(entry)),
    });
  }

  private buildAuditCreateData(entry: RecordAuditEntry): Prisma.AuditLogCreateManyInput {
    const sanitizedBefore = sanitizeAuditPayload(entry.beforeJson);
    const sanitizedAfter = sanitizeAuditPayload(entry.afterJson);
    const changedFields = computeChangedFields(sanitizedBefore, sanitizedAfter);

    return {
      organizationId: entry.organizationId,
      actorId: entry.actorId ?? null,
      actorRole: entry.actorRole ?? null,
      action: entry.action,
      entityType: entry.entityType,
      entityId: entry.entityId,
      beforeJson:
        sanitizedBefore !== null ? (sanitizedBefore as Prisma.InputJsonValue) : Prisma.JsonNull,
      afterJson:
        sanitizedAfter !== null ? (sanitizedAfter as Prisma.InputJsonValue) : Prisma.JsonNull,
      changedFieldsJson: changedFields as Prisma.InputJsonValue,
      ipAddress: entry.ipAddress ? entry.ipAddress.slice(0, 64) : null,
      userAgent: entry.userAgent ? entry.userAgent.slice(0, 512) : null,
      requestId: entry.requestId ? entry.requestId.slice(0, 128) : null,
    };
  }

  async listAuditLogs(
    organizationId: string,
    filter: ListAuditLogsFilter = {},
    pagination: ListAuditLogsPagination = {},
  ): Promise<OffsetPageResult<AuditLog>> {
    const page = Math.max(1, Math.trunc(pagination.page ?? 1));
    const pageSize = clampPageSize(pagination.pageSize ?? undefined, this.maxPageSize);

    const where: Prisma.AuditLogWhereInput = {
      organizationId,
    };

    if (filter.action && filter.action.trim().length > 0) {
      where.action = {
        contains: filter.action.trim(),
        mode: "insensitive",
      };
    }

    if (filter.entityType && filter.entityType.trim().length > 0) {
      where.entityType = filter.entityType.trim();
    }

    if (filter.entityId && filter.entityId.trim().length > 0) {
      where.entityId = filter.entityId.trim();
    }

    if (filter.actorId) {
      where.actorId = filter.actorId;
    }

    if (filter.fromDate || filter.toDate) {
      where.createdAt = {
        ...(filter.fromDate ? { gte: filter.fromDate } : {}),
        ...(filter.toDate ? { lte: filter.toDate } : {}),
      };
    }

    const [totalCount, items] = await Promise.all([
      this.prisma.auditLog.count({ where }),
      this.prisma.auditLog.findMany({
        where,
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);

    return {
      items,
      totalCount,
      page,
      pageSize,
      totalPages: totalCount === 0 ? 0 : Math.ceil(totalCount / pageSize),
    };
  }
}
