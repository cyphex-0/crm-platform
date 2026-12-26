import { randomUUID } from "node:crypto";
import { createReadStream, createWriteStream } from "node:fs";
import { rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { Readable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import { parse } from "csv-parse";
import { stringify } from "csv-stringify";
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  normalizeOptionalEmail,
  sanitizeCsvCell,
} from "@bizpilot/shared";
import { Prisma, type BizPilotPrismaClient } from "@bizpilot/database";
import type { StorageProvider } from "../../infrastructure/storage/storage.interface.js";
import type { AuthContext } from "../../types/express.d.js";
import { isPrismaUniqueViolation, type RequestMeta } from "../common/request-meta.js";
import type { AuditLogService } from "../audit-recycle/audit-log.service.js";
import {
  getDefaultPhoneCountry,
  normalizeOrganizationPhone,
} from "../common/phone-normalization.js";
import { importLeadRowSchema } from "./lead.schema.js";
import type { LeadService } from "./lead.service.js";

export interface CsvImportLimits {
  maxBytes: number;
  maxRows: number;
}

const MAX_CSV_RECORD_BYTES = 64 * 1024;
const IMPORT_BATCH_SIZE = 500;
const IMPORT_TX_OPTIONS = { maxWait: 15_000, timeout: 60_000 } as const;
const IMPORT_JOB_TTL_MS = 7 * 24 * 60 * 60 * 1000;

function computeScoreTier(
  score: number,
  hotThreshold: number,
  warmThreshold: number,
): "HOT" | "WARM" | "COLD" {
  if (score >= hotThreshold) return "HOT";
  if (score >= warmThreshold) return "WARM";
  return "COLD";
}

export interface CsvImportUpload {
  path: string;
  size: number;
  originalname: string;
}

export interface CsvImportResolutionInput {
  rowNumber: number;
  resolution: "INSERT" | "SKIP" | "MERGE";
}

interface ParsedImportRow {
  rowNumber: number;
  sourceRow: Record<string, unknown>;
  data: Record<string, unknown> | null;
  normalizedEmail: string | null;
  normalizedPhone: string | null;
  errorMessage: string | null;
  duplicateOfRow: number | null;
}

interface ImportMatch {
  id: string;
  normalizedEmail: string | null;
  normalizedPhone: string | null;
}

function createByteLimit(maxBytes: number): Transform {
  let bytesRead = 0;
  return new Transform({
    transform(chunk: Buffer | string, encoding, callback) {
      bytesRead += Buffer.isBuffer(chunk) ? chunk.length : Buffer.byteLength(chunk, encoding);
      if (bytesRead > maxBytes) {
        callback(new BadRequestError(`CSV exceeds the ${maxBytes}-byte limit`));
        return;
      }
      callback(null, chunk);
    },
  });
}

function validateHeaders(headers: string[]): string[] {
  if (headers.length === 0 || headers.some((header) => !header.trim())) {
    throw new BadRequestError("CSV headers must not be empty");
  }
  if (new Set(headers).size !== headers.length) {
    throw new BadRequestError("CSV headers must be unique");
  }
  return headers.map((header) => header.trim());
}

function cleanCsvRow(row: Record<string, unknown>): Record<string, unknown> {
  const clean = { ...row };
  for (const key of ["id", "normalizedEmail", "normalizedPhone", "createdAt"]) delete clean[key];
  for (const key of [
    "jobTitle",
    "companyName",
    "email",
    "phone",
    "estimatedValue",
    "notes",
    "ownerId",
  ]) {
    if (clean[key] === "") clean[key] = null;
  }
  if (typeof clean.status === "string") {
    const trimmed = clean.status.trim();
    if (trimmed === "") {
      delete clean.status;
    } else {
      clean.status = trimmed.toUpperCase().replace(/\s+/g, "_");
    }
  }
  if (typeof clean.source === "string") {
    const trimmed = clean.source.trim();
    if (trimmed === "") {
      delete clean.source;
    } else {
      clean.source = trimmed.toUpperCase().replace(/\s+/g, "_");
    }
  }
  if (typeof clean.score === "string") {
    clean.score = clean.score.trim() === "" ? undefined : Number(clean.score);
  }
  return clean;
}

const CSV_LEAD_FIELDS = new Set([
  "firstName",
  "lastName",
  "jobTitle",
  "companyName",
  "email",
  "phone",
  "status",
  "source",
  "score",
  "estimatedValue",
  "notes",
  "ownerId",
]);

function applyColumnMapping(
  sourceRow: Record<string, unknown>,
  columnMapping?: Record<string, string>,
): Record<string, unknown> {
  if (!columnMapping) return sourceRow;

  const targetToHeader: Record<string, string> = {};
  for (const [left, right] of Object.entries(columnMapping)) {
    if (CSV_LEAD_FIELDS.has(left)) {
      targetToHeader[left] = right;
    } else if (CSV_LEAD_FIELDS.has(right)) {
      targetToHeader[right] = left;
    }
  }

  const mapped: Record<string, unknown> = {};
  for (const [target, header] of Object.entries(targetToHeader)) {
    if (Object.prototype.hasOwnProperty.call(sourceRow, header)) {
      mapped[target] = sourceRow[header];
    }
  }

  // Preserve default header matching for unmapped target fields.
  for (const [header, value] of Object.entries(sourceRow)) {
    if (CSV_LEAD_FIELDS.has(header) && !Object.prototype.hasOwnProperty.call(mapped, header)) {
      mapped[header] = value;
    }
  }
  return mapped;
}

function getMatchType(
  email: string | null,
  phone: string | null,
  record: ImportMatch,
): "NONE" | "EMAIL" | "PHONE" | "EMAIL_AND_PHONE" {
  const emailMatch = email !== null && record.normalizedEmail === email;
  const phoneMatch = phone !== null && record.normalizedPhone === phone;
  if (emailMatch && phoneMatch) return "EMAIL_AND_PHONE";
  if (emailMatch) return "EMAIL";
  if (phoneMatch) return "PHONE";
  return "NONE";
}

export class LeadCsvImportService {
  constructor(
    private readonly prisma: BizPilotPrismaClient,
    private readonly storage: StorageProvider,
    private readonly _leadService: LeadService,
    private readonly auditLog: AuditLogService,
    private readonly limits: CsvImportLimits,
  ) {}

  async inspect(
    actor: AuthContext,
    upload: CsvImportUpload,
  ): Promise<{ storageKey: string; headers: string[]; sampleRows: Record<string, string>[] }> {
    if (upload.size > this.limits.maxBytes) {
      throw new BadRequestError(`CSV exceeds the ${this.limits.maxBytes}-byte limit`);
    }
    const storageKey = `organizations/${actor.organizationId}/lead-imports/${randomUUID()}.csv`;
    await this.storage.putObject({
      key: storageKey,
      body: createReadStream(upload.path),
      contentType: "text/csv",
      contentLength: upload.size,
    });

    try {
      const parser = parse({
        bom: true,
        skip_empty_lines: true,
        trim: true,
        max_record_size: MAX_CSV_RECORD_BYTES,
      });
      const source = createReadStream(upload.path);
      source.pipe(parser);
      const records: string[][] = [];
      try {
        for await (const record of parser) {
          if (!Array.isArray(record)) {
            throw new BadRequestError("CSV record is malformed");
          }
          records.push(record.map((value) => String(value ?? "")));
          if (records.length > 6) {
            parser.destroy();
            source.destroy();
            break;
          }
        }
      } finally {
        source.unpipe(parser);
        parser.destroy();
        if (!source.destroyed && source.readable) source.destroy();
      }
      if (records.length === 0) throw new BadRequestError("CSV file is empty");
      const headers = validateHeaders(records[0]!);
      const sampleRows = records
        .slice(1)
        .map((cells) =>
          Object.fromEntries(headers.map((header, index) => [header, cells[index] ?? ""])),
        );
      return { storageKey, headers, sampleRows };
    } catch (error) {
      await this.storage.deleteObject(storageKey);
      throw error;
    }
  }

  async parseStoredCsv(
    actor: AuthContext,
    input: {
      storageKey: string;
      originalFilename?: string;
      columnMapping?: Record<string, string>;
    },
  ): Promise<{ jobId: string; totalRows: number; readyRows: number; failedRows: number }> {
    const prefix = `organizations/${actor.organizationId}/lead-imports/`;
    if (!input.storageKey.startsWith(prefix) || input.storageKey.includes("..")) {
      throw new NotFoundError("Stored CSV file not found");
    }
    const job = await this.prisma.csvImportJob.create({
      data: {
        organizationId: actor.organizationId,
        createdById: actor.userId,
        storageKey: input.storageKey,
        originalFilename: path
          .basename(input.originalFilename ?? "leads.csv")
          .replaceAll("\0", "")
          .slice(0, 255),
        status: "PARSING",
        expiresAt: new Date(Date.now() + IMPORT_JOB_TTL_MS),
      },
    });

    let rowsRead = 0;
    let readyRows = 0;
    let failedRows = 0;
    const intraFile = new Map<string, number>();
    let pending: ParsedImportRow[] = [];
    const defaultPhoneCountry = await getDefaultPhoneCountry(this.prisma, actor.organizationId);

    const flush = async () => {
      if (pending.length === 0) return;
      const normalizedEmails = [...new Set(pending.flatMap((row) => row.normalizedEmail ?? []))];
      const normalizedPhones = [...new Set(pending.flatMap((row) => row.normalizedPhone ?? []))];
      const leadOr: Prisma.LeadWhereInput[] = [];
      const contactOr: Prisma.ContactWhereInput[] = [];
      if (normalizedEmails.length > 0) {
        leadOr.push({ normalizedEmail: { in: normalizedEmails } });
        contactOr.push({ normalizedEmail: { in: normalizedEmails } });
      }
      if (normalizedPhones.length > 0) {
        leadOr.push({ normalizedPhone: { in: normalizedPhones } });
        contactOr.push({ normalizedPhone: { in: normalizedPhones } });
      }
      // Org-wide duplicate detection across active Leads and Contacts (regardless of rep visibility).
      const [leads, contacts] = await Promise.all([
        leadOr.length
          ? this.prisma.lead.findMany({
              where: {
                organizationId: actor.organizationId,
                deletedAt: null,
                OR: leadOr,
              },
              orderBy: [{ createdAt: "asc" }, { id: "asc" }],
              select: { id: true, normalizedEmail: true, normalizedPhone: true },
            })
          : [],
        contactOr.length
          ? this.prisma.contact.findMany({
              where: {
                organizationId: actor.organizationId,
                deletedAt: null,
                OR: contactOr,
              },
              orderBy: [{ createdAt: "asc" }, { id: "asc" }],
              select: { id: true, normalizedEmail: true, normalizedPhone: true },
            })
          : [],
      ]);

      const rows = pending.map((row) => {
        if (row.errorMessage || !row.data) {
          failedRows += 1;
          return {
            jobId: job.id,
            rowNumber: row.rowNumber,
            status: "INVALID" as const,
            sourceRowJson: row.sourceRow as Prisma.InputJsonValue,
            errorMessage: row.errorMessage,
          };
        }
        const leadMatch = leads.find(
          (lead) => getMatchType(row.normalizedEmail, row.normalizedPhone, lead) !== "NONE",
        );
        const contactMatch = contacts.find(
          (contact) => getMatchType(row.normalizedEmail, row.normalizedPhone, contact) !== "NONE",
        );
        const matchRecord = leadMatch ?? contactMatch;
        const matchType = matchRecord
          ? getMatchType(row.normalizedEmail, row.normalizedPhone, matchRecord)
          : "NONE";
        const intraDuplicate = row.duplicateOfRow !== null;
        if (intraDuplicate) {
          failedRows += 1;
          return {
            jobId: job.id,
            rowNumber: row.rowNumber,
            status: "INVALID" as const,
            matchType: "NONE" as const,
            resolution: "SKIP" as const,
            sourceRowJson: row.sourceRow as Prisma.InputJsonValue,
            normalizedDataJson: row.data as Prisma.InputJsonValue,
            errorMessage: `Duplicate of import row ${row.duplicateOfRow}`,
          };
        }
        readyRows += 1;
        return {
          jobId: job.id,
          rowNumber: row.rowNumber,
          status: "READY" as const,
          matchType,
          resolution: leadMatch || contactMatch ? ("SKIP" as const) : null,
          matchedLeadId: leadMatch?.id ?? null,
          matchedContactId: contactMatch?.id ?? null,
          sourceRowJson: row.sourceRow as Prisma.InputJsonValue,
          normalizedDataJson: row.data as Prisma.InputJsonValue,
        };
      });

      await this.prisma.$transaction(async (tx) => {
        await tx.csvImportRow.createMany({ data: rows });
        await tx.csvImportJob.update({
          where: { id: job.id },
          data: {
            totalRows: { increment: rows.length },
            processedRows: { increment: rows.length },
          },
        });
      }, IMPORT_TX_OPTIONS);
      pending = [];
    };

    try {
      const parser = parse({
        bom: true,
        columns: (headers: string[]) => validateHeaders(headers),
        skip_empty_lines: true,
        trim: true,
        max_record_size: MAX_CSV_RECORD_BYTES,
      });
      const source = await this.storage.getObjectStream(input.storageKey);
      const byteLimit = createByteLimit(this.limits.maxBytes);
      const forwardError = (error: Error) => parser.destroy(error);
      source.once("error", forwardError);
      byteLimit.once("error", forwardError);
      source.pipe(byteLimit).pipe(parser);
      try {
        for await (const record of parser) {
          rowsRead += 1;
          if (rowsRead > this.limits.maxRows) {
            throw new BadRequestError(`CSV exceeds the ${this.limits.maxRows}-row limit`);
          }
          const sourceRow = record as Record<string, unknown>;
          const mappedRow = applyColumnMapping(sourceRow, input.columnMapping);
          const validation = importLeadRowSchema.strict().safeParse({
            ...cleanCsvRow(mappedRow),
            dedupPolicy: "SKIP",
          });
          if (!validation.success) {
            pending.push({
              rowNumber: rowsRead + 1,
              sourceRow,
              data: null,
              normalizedEmail: null,
              normalizedPhone: null,
              errorMessage: validation.error.issues.map((issue) => issue.message).join("; "),
              duplicateOfRow: null,
            });
          } else {
            const data = validation.data;
            const normalizedEmail = normalizeOptionalEmail(data.email);
            const normalizedPhone = normalizeOrganizationPhone(data.phone, defaultPhoneCountry);
            const errorMessage =
              data.phone && !normalizedPhone ? "Phone must be a valid E.164 number" : null;
            let duplicateOfRow: number | null = null;
            for (const key of [
              ...(normalizedEmail ? [`email:${normalizedEmail}`] : []),
              ...(normalizedPhone ? [`phone:${normalizedPhone}`] : []),
            ]) {
              const prior = intraFile.get(key);
              if (prior !== undefined && duplicateOfRow === null) duplicateOfRow = prior;
              if (prior === undefined) intraFile.set(key, rowsRead + 1);
            }
            pending.push({
              rowNumber: rowsRead + 1,
              sourceRow,
              data: { ...data, normalizedEmail, normalizedPhone },
              normalizedEmail,
              normalizedPhone,
              errorMessage,
              duplicateOfRow,
            });
          }
          if (pending.length >= IMPORT_BATCH_SIZE) await flush();
        }
      } finally {
        source.unpipe(byteLimit);
        byteLimit.unpipe(parser);
        source.removeListener("error", forwardError);
        byteLimit.removeListener("error", forwardError);
        parser.destroy();
        byteLimit.destroy();
        if (!source.destroyed && source.readable) source.destroy();
      }
      await flush();
      await this.prisma.csvImportJob.update({
        where: { id: job.id },
        data: { status: "READY", failedRows },
      });
      return { jobId: job.id, totalRows: rowsRead, readyRows, failedRows };
    } catch (error) {
      await this.prisma.csvImportJob.update({
        where: { id: job.id },
        data: { status: "FAILED", failedRows, errorMessage: "CSV parsing failed" },
      });
      await this.storage.deleteObject(input.storageKey);
      throw error;
    }
  }

  private async requireOwnedJob(actor: AuthContext, jobId: string) {
    const job = await this.prisma.csvImportJob.findFirst({
      where: { id: jobId, organizationId: actor.organizationId },
    });
    if (!job) throw new NotFoundError("CSV import job not found", { jobId });
    if (actor.role !== "ADMIN" && job.createdById !== actor.userId) {
      throw new ForbiddenError("CSV import job belongs to another user");
    }
    return job;
  }

  async commit(
    actor: AuthContext,
    jobId: string,
    resolutions: CsvImportResolutionInput[],
    meta: RequestMeta = {},
    defaultDuplicateResolution: "SKIP" | "MERGE" = "SKIP",
  ): Promise<{
    jobId: string;
    status: string;
    totalRows: number;
    processedRows: number;
    createdRows: number;
    skippedRows: number;
    mergedRows: number;
    failedRows: number;
    errorReportStorageKey: string | null;
  }> {
    const job = await this.requireOwnedJob(actor, jobId);
    const locked = await this.prisma.csvImportJob.updateMany({
      where: {
        id: job.id,
        organizationId: actor.organizationId,
        status: "READY",
      },
      data: { status: "COMMITTING", startedAt: new Date() },
    });
    if (locked.count !== 1) {
      throw new ConflictError("CSV import job is not ready to commit", { jobId });
    }

    const resolutionByRow = new Map(
      resolutions.map(({ rowNumber, resolution }) => [rowNumber, resolution]),
    );
    let createdRows = 0;
    let skippedRows = 0;
    let mergedRows = 0;
    let failedRows = job.failedRows;
    let processedRows = 0;
    let lastRowNumber = 0;

    try {
      while (true) {
        const rows = await this.prisma.csvImportRow.findMany({
          where: { jobId: job.id, rowNumber: { gt: lastRowNumber } },
          orderBy: { rowNumber: "asc" },
          take: IMPORT_BATCH_SIZE,
        });
        if (rows.length === 0) break;
        lastRowNumber = rows[rows.length - 1]!.rowNumber;

        const processedBeforeChunk = processedRows;
        let chunkCounts: { created: number; skipped: number; merged: number; failed: number };
        try {
          chunkCounts = await this.prisma.$transaction(async (tx) => {
            let created = 0;
            let skipped = 0;
            let merged = 0;
            let failed = 0;
            const settings = await tx.organizationSettings.findUnique({
              where: { organizationId: actor.organizationId },
              select: {
                repVisibilityScope: true,
                leadScoreHotThreshold: true,
                leadScoreWarmThreshold: true,
              },
            });
            if (!settings) throw new NotFoundError("Organization settings not found");

            const candidateOwnerIds = new Set<string>();
            for (const row of rows) {
              if (row.status === "INVALID") continue;
              if (row.normalizedDataJson && typeof row.normalizedDataJson === "object") {
                const ownerId = (row.normalizedDataJson as Record<string, unknown>)["ownerId"];
                if (typeof ownerId === "string" && ownerId.length > 0) {
                  candidateOwnerIds.add(ownerId);
                }
              }
            }
            const validOwners =
              candidateOwnerIds.size > 0
                ? new Set(
                    (
                      await tx.user.findMany({
                        where: {
                          id: { in: [...candidateOwnerIds] },
                          organizationId: actor.organizationId,
                          status: "ACTIVE",
                        },
                        select: { id: true },
                      })
                    ).map((user) => user.id),
                  )
                : new Set<string>();

            const failRow = async (rowId: string, message: string) => {
              await tx.csvImportRow.update({
                where: { id: rowId },
                data: { status: "FAILED", errorMessage: message },
              });
              failed += 1;
              processedRows += 1;
            };

            const skippedRowIds: string[] = [];
            type PreparedInsertRow = {
              row: (typeof rows)[number];
              leadId: string;
              leadData: Prisma.LeadCreateManyInput;
              ownerId: string | null;
            };
            const pendingInserts: PreparedInsertRow[] = [];

            for (const row of rows) {
              if (row.status === "INVALID") {
                processedRows += 1;
                continue;
              }
              const resolution =
                resolutionByRow.get(row.rowNumber) ??
                (row.matchedLeadId || row.matchedContactId
                  ? defaultDuplicateResolution === "MERGE"
                    ? "MERGE"
                    : (row.resolution ?? "SKIP")
                  : (row.resolution ?? "INSERT"));
              if (resolution === "SKIP") {
                skippedRowIds.push(row.id);
                skipped += 1;
                processedRows += 1;
                continue;
              }
              if (!row.normalizedDataJson || typeof row.normalizedDataJson !== "object") {
                await failRow(row.id, "Validated row data is missing");
                continue;
              }

              const data = row.normalizedDataJson as Record<string, unknown>;
              const phone = typeof data["phone"] === "string" ? data["phone"] : null;
              const normalizedPhone =
                typeof data["normalizedPhone"] === "string" ? data["normalizedPhone"] : null;
              let ownerId = typeof data["ownerId"] === "string" ? data["ownerId"] : null;
              if (actor.role === "REP" && settings.repVisibilityScope === "OWN_ASSIGNED") {
                ownerId = actor.userId;
              }
              if (ownerId && !validOwners.has(ownerId)) {
                await failRow(row.id, "Owner not found in organization");
                continue;
              }

              if (resolution === "MERGE") {
                if (row.matchedLeadId) {
                  const existing = await tx.lead.findFirst({
                    where: {
                      id: row.matchedLeadId,
                      organizationId: actor.organizationId,
                      deletedAt: null,
                      ...(actor.role === "REP" && settings.repVisibilityScope === "OWN_ASSIGNED"
                        ? { ownerId: actor.userId }
                        : {}),
                    },
                  });
                  if (!existing) {
                    await failRow(row.id, "Matched lead is no longer available");
                    continue;
                  }
                  const update: Prisma.LeadUpdateManyMutationInput & { ownerId?: string | null } = {
                    version: { increment: 1 },
                  };
                  const firstName = typeof data["firstName"] === "string" ? data["firstName"] : "";
                  const lastName = typeof data["lastName"] === "string" ? data["lastName"] : "";
                  const companyName =
                    typeof data["companyName"] === "string" ? data["companyName"].trim() : "";
                  const email = typeof data["email"] === "string" ? data["email"] : null;
                  const notes = typeof data["notes"] === "string" ? data["notes"].trim() : "";
                  const score = typeof data["score"] === "number" ? data["score"] : 0;
                  const estimatedValue =
                    typeof data["estimatedValue"] === "string" ? data["estimatedValue"] : null;

                  const nextFirstName =
                    !existing.firstName.trim() && firstName.trim() ? firstName : existing.firstName;
                  const nextLastName =
                    !existing.lastName.trim() && lastName.trim() ? lastName : existing.lastName;
                  if (nextFirstName !== existing.firstName) update.firstName = nextFirstName;
                  if (nextLastName !== existing.lastName) update.lastName = nextLastName;
                  if (
                    !existing.fullName?.trim() ||
                    nextFirstName !== existing.firstName ||
                    nextLastName !== existing.lastName
                  ) {
                    update.fullName = `${nextFirstName} ${nextLastName}`.trim();
                  }
                  if (!existing.companyName?.trim() && companyName) {
                    update.companyName = companyName;
                  }
                  if (!existing.email && email) {
                    update.email = email;
                    update.normalizedEmail = normalizeOptionalEmail(email);
                  }
                  if (!existing.phone && phone && normalizedPhone) {
                    update.phone = phone;
                    update.normalizedPhone = normalizedPhone;
                  }
                  if (
                    (existing.score === 0 && score > 0) ||
                    (score > existing.score && existing.scoreBreakdownJson !== null)
                  ) {
                    update.score = score;
                    update.scoreTier = computeScoreTier(
                      score,
                      settings.leadScoreHotThreshold,
                      settings.leadScoreWarmThreshold,
                    );
                    update.scoreBreakdownJson = Prisma.DbNull;
                  }
                  if (existing.estimatedValue === null && estimatedValue) {
                    update.estimatedValue = new Prisma.Decimal(estimatedValue);
                  }
                  if (!existing.notes?.trim() && notes) update.notes = notes;
                  if (!existing.ownerId && ownerId) update.ownerId = ownerId;
                  const result = await tx.lead.updateMany({
                    where: {
                      id: existing.id,
                      organizationId: actor.organizationId,
                      deletedAt: null,
                      version: existing.version,
                    },
                    data: update,
                  });
                  if (result.count !== 1) {
                    await failRow(row.id, "Lead changed during CSV merge");
                    continue;
                  }
                  if (!existing.ownerId && ownerId) {
                    await tx.leadOwnershipHistory.create({
                      data: {
                        organizationId: actor.organizationId,
                        leadId: existing.id,
                        newOwnerId: ownerId,
                        changedById: actor.userId,
                        assignmentMode: "IMPORT",
                        reason: "Assigned during CSV import merge",
                      },
                    });
                  }
                  await this.auditLog.record(tx, {
                    organizationId: actor.organizationId,
                    actorId: actor.userId,
                    actorRole: actor.role,
                    action: "LEAD_DUPLICATE_MERGED",
                    entityType: "LEAD",
                    entityId: existing.id,
                    afterJson: { importJobId: job.id, importRowId: row.id },
                    ...meta,
                  });
                } else if (row.matchedContactId) {
                  const contact = await tx.contact.findFirst({
                    where: {
                      id: row.matchedContactId,
                      organizationId: actor.organizationId,
                      deletedAt: null,
                      ...(actor.role === "REP" && settings.repVisibilityScope === "OWN_ASSIGNED"
                        ? { ownerId: actor.userId }
                        : {}),
                    },
                  });
                  if (!contact) {
                    await failRow(row.id, "Matched contact is no longer available");
                    continue;
                  }
                  const update: Prisma.ContactUpdateManyMutationInput & {
                    ownerId?: string | null;
                  } = {
                    version: { increment: 1 },
                  };
                  const firstName = typeof data["firstName"] === "string" ? data["firstName"] : "";
                  const lastName = typeof data["lastName"] === "string" ? data["lastName"] : "";
                  const email = typeof data["email"] === "string" ? data["email"] : null;
                  const nextFirstName =
                    !contact.firstName.trim() && firstName.trim() ? firstName : contact.firstName;
                  const nextLastName =
                    !contact.lastName.trim() && lastName.trim() ? lastName : contact.lastName;
                  if (nextFirstName !== contact.firstName) update.firstName = nextFirstName;
                  if (nextLastName !== contact.lastName) update.lastName = nextLastName;
                  if (
                    !contact.fullName?.trim() ||
                    nextFirstName !== contact.firstName ||
                    nextLastName !== contact.lastName
                  ) {
                    update.fullName = `${nextFirstName} ${nextLastName}`.trim();
                  }
                  if (!contact.email && email) {
                    update.email = email;
                    update.normalizedEmail = normalizeOptionalEmail(email);
                  }
                  if (!contact.phone && phone && normalizedPhone) {
                    update.phone = phone;
                    update.normalizedPhone = normalizedPhone;
                  }
                  if (!contact.ownerId && ownerId) update.ownerId = ownerId;
                  const result = await tx.contact.updateMany({
                    where: {
                      id: contact.id,
                      organizationId: actor.organizationId,
                      deletedAt: null,
                      version: contact.version,
                    },
                    data: update,
                  });
                  if (result.count !== 1) {
                    await failRow(row.id, "Contact changed during CSV merge");
                    continue;
                  }
                  await this.auditLog.record(tx, {
                    organizationId: actor.organizationId,
                    actorId: actor.userId,
                    actorRole: actor.role,
                    action: "CONTACT_MERGED_FROM_IMPORT",
                    entityType: "CONTACT",
                    entityId: contact.id,
                    afterJson: { importJobId: job.id, importRowId: row.id },
                    ...meta,
                  });
                } else {
                  await failRow(row.id, "MERGE resolution requires an existing match");
                  continue;
                }
                await tx.csvImportRow.update({
                  where: { id: row.id },
                  data: { status: "MERGED", resolution },
                });
                merged += 1;
                processedRows += 1;
                continue;
              }

              const firstName = String(data["firstName"] ?? "");
              const lastName = String(data["lastName"] ?? "");
              const score = typeof data["score"] === "number" ? data["score"] : 0;
              const leadId = randomUUID();
              pendingInserts.push({
                row,
                leadId,
                ownerId,
                leadData: {
                  id: leadId,
                  organizationId: actor.organizationId,
                  firstName,
                  lastName,
                  fullName: `${firstName} ${lastName}`.trim(),
                  jobTitle: typeof data["jobTitle"] === "string" ? data["jobTitle"] : null,
                  companyName: typeof data["companyName"] === "string" ? data["companyName"] : null,
                  email: typeof data["email"] === "string" ? data["email"] : null,
                  normalizedEmail:
                    typeof data["normalizedEmail"] === "string" ? data["normalizedEmail"] : null,
                  phone,
                  normalizedPhone,
                  status: String(data["status"] ?? "NEW") as
                    "NEW" | "CONTACTED" | "QUALIFIED" | "UNQUALIFIED",
                  source: String(data["source"] ?? "OTHER") as
                    "WEBSITE" | "FACEBOOK" | "REFERRAL" | "COLD_CALL" | "EVENT" | "OTHER",
                  score,
                  scoreTier: computeScoreTier(
                    score,
                    settings.leadScoreHotThreshold,
                    settings.leadScoreWarmThreshold,
                  ),
                  estimatedValue:
                    typeof data["estimatedValue"] === "string"
                      ? new Prisma.Decimal(data["estimatedValue"])
                      : null,
                  notes: typeof data["notes"] === "string" ? data["notes"] : null,
                  ownerId,
                },
              });
            }

            if (skippedRowIds.length > 0) {
              await tx.csvImportRow.updateMany({
                where: { id: { in: skippedRowIds } },
                data: { status: "SKIPPED", resolution: "SKIP" },
              });
            }

            if (pendingInserts.length > 0) {
              let bulkSucceeded = false;
              await tx.$executeRawUnsafe("SAVEPOINT csv_bulk_insert");
              try {
                await tx.lead.createMany({
                  data: pendingInserts.map((item) => item.leadData),
                });
                await tx.$executeRawUnsafe("RELEASE SAVEPOINT csv_bulk_insert");
                bulkSucceeded = true;
              } catch (bulkInsertError) {
                await tx.$executeRawUnsafe("ROLLBACK TO SAVEPOINT csv_bulk_insert");
                await tx.$executeRawUnsafe("RELEASE SAVEPOINT csv_bulk_insert");
                if (!isPrismaUniqueViolation(bulkInsertError)) {
                  throw bulkInsertError;
                }
              }

              if (bulkSucceeded) {
                await this.auditLog.recordMany(
                  tx,
                  pendingInserts.map((item) => ({
                    organizationId: actor.organizationId,
                    actorId: actor.userId,
                    actorRole: actor.role,
                    action: "LEAD_CREATED_FROM_IMPORT",
                    entityType: "LEAD",
                    entityId: item.leadId,
                    afterJson: { importJobId: job.id, importRowId: item.row.id },
                    ...meta,
                  })),
                );
                const ownershipHistory = pendingInserts
                  .filter((item) => Boolean(item.ownerId))
                  .map((item) => ({
                    organizationId: actor.organizationId,
                    leadId: item.leadId,
                    newOwnerId: item.ownerId!,
                    changedById: actor.userId,
                    assignmentMode: "IMPORT" as const,
                    reason: "Assigned during CSV import",
                  }));
                if (ownershipHistory.length > 0) {
                  await tx.leadOwnershipHistory.createMany({ data: ownershipHistory });
                }
                await tx.csvImportRow.updateMany({
                  where: { id: { in: pendingInserts.map((item) => item.row.id) } },
                  data: { status: "INSERTED", resolution: "INSERT" },
                });
                created += pendingInserts.length;
                processedRows += pendingInserts.length;
              } else {
                // Fallback row-by-row when a concurrent write conflicted with one of the rows in this chunk.
                for (const item of pendingInserts) {
                  await tx.$executeRawUnsafe("SAVEPOINT csv_row_insert");
                  try {
                    await tx.lead.create({
                      data: item.leadData,
                      select: { id: true },
                    });
                    await tx.$executeRawUnsafe("RELEASE SAVEPOINT csv_row_insert");
                  } catch (insertError) {
                    await tx.$executeRawUnsafe("ROLLBACK TO SAVEPOINT csv_row_insert");
                    await tx.$executeRawUnsafe("RELEASE SAVEPOINT csv_row_insert");
                    if (isPrismaUniqueViolation(insertError)) {
                      await failRow(
                        item.row.id,
                        "A matching record was created concurrently during import",
                      );
                      continue;
                    }
                    throw insertError;
                  }
                  await this.auditLog.record(tx, {
                    organizationId: actor.organizationId,
                    actorId: actor.userId,
                    actorRole: actor.role,
                    action: "LEAD_CREATED_FROM_IMPORT",
                    entityType: "LEAD",
                    entityId: item.leadId,
                    afterJson: { importJobId: job.id, importRowId: item.row.id },
                    ...meta,
                  });
                  if (item.ownerId) {
                    await tx.leadOwnershipHistory.create({
                      data: {
                        organizationId: actor.organizationId,
                        leadId: item.leadId,
                        newOwnerId: item.ownerId,
                        changedById: actor.userId,
                        assignmentMode: "IMPORT",
                        reason: "Assigned during CSV import",
                      },
                    });
                  }
                  await tx.csvImportRow.update({
                    where: { id: item.row.id },
                    data: { status: "INSERTED", resolution: "INSERT" },
                  });
                  created += 1;
                  processedRows += 1;
                }
              }
            }
            return { created, skipped, merged, failed };
          }, IMPORT_TX_OPTIONS);
        } catch (error) {
          processedRows = processedBeforeChunk;
          if (!isPrismaUniqueViolation(error)) throw error;
          processedRows += rows.length;
          const retryableRows = rows.filter((row) => row.status !== "INVALID");
          if (retryableRows.length > 0) {
            await this.prisma.csvImportRow.updateMany({
              where: { id: { in: retryableRows.map((row) => row.id) } },
              data: {
                status: "FAILED",
                errorMessage: "A matching lead was created concurrently during import",
              },
            });
          }
          chunkCounts = {
            created: 0,
            skipped: 0,
            merged: 0,
            failed: retryableRows.length,
          };
        }
        createdRows += chunkCounts.created;
        skippedRows += chunkCounts.skipped;
        mergedRows += chunkCounts.merged;
        failedRows += chunkCounts.failed;
        await this.prisma.csvImportJob.update({
          where: { id: job.id },
          data: {
            createdRows,
            skippedRows,
            mergedRows,
            failedRows,
            processedRows,
          },
        });
      }

      let errorReportStorageKey: string | null = null;
      if (failedRows > 0) {
        errorReportStorageKey = await this.writeErrorReport(actor.organizationId, job.id);
      }
      const completed = await this.prisma.csvImportJob.update({
        where: { id: job.id },
        data: {
          status: "COMPLETED",
          errorReportStorageKey,
          createdRows,
          skippedRows,
          mergedRows,
          failedRows,
          processedRows,
          completedAt: new Date(),
        },
      });
      return {
        jobId: completed.id,
        status: completed.status,
        totalRows: completed.totalRows,
        processedRows: completed.processedRows,
        createdRows: completed.createdRows,
        skippedRows: completed.skippedRows,
        mergedRows: completed.mergedRows,
        failedRows: completed.failedRows,
        errorReportStorageKey: completed.errorReportStorageKey,
      };
    } catch (error) {
      await this.prisma.csvImportJob.update({
        where: { id: job.id },
        data: {
          status: "FAILED",
          errorMessage: error instanceof Error ? error.message : "CSV import commit failed",
          completedAt: new Date(),
          processedRows,
          createdRows,
          skippedRows,
          mergedRows,
          failedRows,
        },
      });
      throw error;
    }
  }

  private async *errorRows(jobId: string): AsyncGenerator<string[]> {
    yield ["rowNumber", "errorMessage", "sourceRow"];
    let lastRowNumber = 0;
    while (true) {
      const rows = await this.prisma.csvImportRow.findMany({
        where: { jobId, status: { in: ["INVALID", "FAILED"] }, rowNumber: { gt: lastRowNumber } },
        orderBy: { rowNumber: "asc" },
        take: IMPORT_BATCH_SIZE,
      });
      if (rows.length === 0) return;
      for (const row of rows) {
        yield [
          sanitizeCsvCell(row.rowNumber),
          sanitizeCsvCell(row.errorMessage),
          sanitizeCsvCell(JSON.stringify(row.sourceRowJson ?? {})),
        ];
      }
      lastRowNumber = rows[rows.length - 1]!.rowNumber;
    }
  }

  private async writeErrorReport(organizationId: string, jobId: string): Promise<string> {
    const storageKey = `organizations/${organizationId}/lead-import-errors/${jobId}.csv`;
    const tempPath = path.join(tmpdir(), `lead-import-errors-${jobId}-${randomUUID()}.csv`);
    try {
      await pipeline(
        Readable.from(this.errorRows(jobId)),
        stringify(),
        createWriteStream(tempPath, { flags: "wx" }),
      );
      const { size } = await stat(tempPath);
      await this.storage.putObject({
        key: storageKey,
        body: createReadStream(tempPath),
        contentType: "text/csv; charset=utf-8",
        contentLength: size,
      });
      return storageKey;
    } finally {
      await rm(tempPath, { force: true });
    }
  }

  async getErrorsStream(actor: AuthContext, jobId: string): Promise<Readable> {
    await this.requireOwnedJob(actor, jobId);
    return Readable.from(this.errorRows(jobId)).pipe(stringify());
  }
}
