import { createReadStream, createWriteStream } from "node:fs";
import { rm } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { tmpdir } from "node:os";
import path from "node:path";
import { Readable, Transform } from "node:stream";
import { finished } from "node:stream/promises";
import { pipeline } from "node:stream/promises";
import { parse } from "csv-parse";
import { stringify } from "csv-stringify";
import type { NextFunction, Request, RequestHandler, Response } from "express";
import multer, { MulterError } from "multer";
import { BadRequestError, ConflictError, NotFoundError, sanitizeCsvCell } from "@bizpilot/shared";
import type { BizPilotPrismaClient, Prisma } from "@bizpilot/database";
import type { StorageProvider } from "../../infrastructure/storage/storage.interface.js";
import type { AuthContext } from "../../types/express.d.js";
import type { RequestMeta } from "../common/request-meta.js";
import type { AuditLogService } from "../audit-recycle/audit-log.service.js";
import {
  csvImportCommitSchema,
  csvImportParseSchema,
  getLeadByIdSchema,
  importLeadRowSchema,
  leadDedupPolicySchema,
  listLeadsSchema,
} from "./lead.schema.js";
import { LeadCsvImportService, type CsvImportLimits } from "./lead-csv-import.service.js";
import type { LeadListFilters } from "./lead.interface.js";
import type { LeadService } from "./lead.service.js";

const MAX_MULTIPART_OVERHEAD_BYTES = 64 * 1024;
const MAX_MULTIPART_PARTS = 20;
const MAX_CSV_RECORD_BYTES = 64 * 1024;
const STREAM_BUFFER_BYTES = 16 * 1024;
const EXPORT_BATCH_SIZE = 500;
const MAX_REPORTED_ROW_ERRORS = 100;

interface LeadCsvController {
  uploadMiddleware: RequestHandler;
  importConfig: RequestHandler;
  importCsv: RequestHandler;
  exportCsv: RequestHandler;
  inspectCsv: RequestHandler;
  parseStoredCsv: RequestHandler;
  commitCsv: RequestHandler;
  importErrors: RequestHandler;
}

async function drainRequestStream(req: Request): Promise<void> {
  if (req.destroyed || req.readableEnded) return;
  await new Promise<void>((resolve) => {
    const done = () => {
      req.removeListener("end", done);
      req.removeListener("close", done);
      req.removeListener("error", done);
      resolve();
    };
    req.once("end", done);
    req.once("close", done);
    req.once("error", done);
    req.resume();
  });
}

const EXPORT_COLUMNS = [
  "id",
  "firstName",
  "lastName",
  "companyName",
  "email",
  "normalizedEmail",
  "phone",
  "normalizedPhone",
  "status",
  "source",
  "score",
  "estimatedValue",
  "notes",
  "ownerId",
  "createdAt",
] as const;

export { sanitizeCsvCell };

function requestMeta(req: Request): RequestMeta {
  return {
    ipAddress: req.ip ?? null,
    userAgent: req.header("user-agent") ?? null,
    requestId: req.requestId,
  };
}

function createByteLimitTransform(maxBytes: number, message: string): Transform {
  let bytesRead = 0;
  return new Transform({
    highWaterMark: STREAM_BUFFER_BYTES,
    transform(chunk: Buffer | string, encoding, callback) {
      bytesRead += Buffer.isBuffer(chunk) ? chunk.length : Buffer.byteLength(chunk, encoding);
      if (bytesRead > maxBytes) {
        callback(new BadRequestError(message));
        return;
      }
      callback(null, chunk);
    },
  });
}

function createCsvParser() {
  return parse({
    columns: (headers: string[]) => {
      if (new Set(headers).size !== headers.length) {
        throw new BadRequestError("CSV headers must be unique");
      }
      return headers;
    },
    bom: true,
    skip_empty_lines: true,
    trim: true,
    max_record_size: MAX_CSV_RECORD_BYTES,
  });
}

function isCsvParseError(error: unknown): error is Error & { code: string } {
  return (
    error instanceof Error &&
    "code" in error &&
    typeof error.code === "string" &&
    error.code.startsWith("CSV_")
  );
}

function normalizeCsvRow(row: Record<string, unknown>): Record<string, unknown> {
  const normalized = { ...row };
  for (const metadataField of ["id", "normalizedEmail", "normalizedPhone", "createdAt"]) {
    delete normalized[metadataField];
  }
  for (const nullableField of [
    "jobTitle",
    "companyName",
    "email",
    "phone",
    "estimatedValue",
    "notes",
    "ownerId",
  ]) {
    if (normalized[nullableField] === "") normalized[nullableField] = null;
  }
  if (typeof normalized.status === "string") {
    const trimmed = normalized.status.trim();
    if (trimmed === "") {
      delete normalized.status;
    } else {
      normalized.status = trimmed.toUpperCase().replace(/\s+/g, "_");
    }
  }
  if (typeof normalized.source === "string") {
    const trimmed = normalized.source.trim();
    if (trimmed === "") {
      delete normalized.source;
    } else {
      normalized.source = trimmed.toUpperCase().replace(/\s+/g, "_");
    }
  }
  if (typeof normalized.score === "string") {
    if (normalized.score.trim() === "") {
      delete normalized.score;
    } else {
      normalized.score = Number(normalized.score);
    }
  }
  return normalized;
}

function makeRowError(row: number, message: string): { row: number; message: string } {
  return { row, message };
}

function createUploadMiddleware(maxCsvBytes: number): RequestHandler {
  const maxRequestBytes = maxCsvBytes + MAX_MULTIPART_OVERHEAD_BYTES;
  const upload = multer({
    storage: multer.diskStorage({
      destination: tmpdir(),
      filename: (_req, _file, callback) => callback(null, `lead-import-${randomUUID()}.csv`),
    }),
    limits: {
      fileSize: maxCsvBytes,
      files: 1,
      fields: 1,
      fieldSize: 16,
      fieldNameSize: 32,
      parts: MAX_MULTIPART_PARTS,
      headerPairs: 100,
    },
  }).single("file");

  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.is("multipart/form-data")) {
      upload(req, res, next);
      return;
    }

    const guardedRequest = Object.create(req) as Request;
    const wireLimit = createByteLimitTransform(
      maxRequestBytes,
      `Multipart request exceeds ${maxRequestBytes} bytes`,
    );
    guardedRequest.pipe = ((destination: NodeJS.WritableStream, options?: { end?: boolean }) => {
      const downstream = destination as NodeJS.WritableStream & NodeJS.EventEmitter;
      wireLimit.once("error", (error: Error) => {
        req.unpipe(wireLimit);
        if (!req.destroyed) req.resume();
        downstream.emit("error", error);
      });
      return wireLimit.pipe(destination, options);
    }) as Request["pipe"];
    guardedRequest.unpipe = ((destination?: NodeJS.WritableStream) => {
      wireLimit.unpipe(destination);
      return guardedRequest;
    }) as Request["unpipe"];
    const forwardRequestError = (error: Error) => wireLimit.destroy(error);
    req.once("error", forwardRequestError);

    upload(guardedRequest, res, (error: unknown) => {
      req.removeListener("error", forwardRequestError);
      req.unpipe(wireLimit);
      if (!wireLimit.destroyed) wireLimit.destroy();
      if (!error) {
        req.body = guardedRequest.body;
        req.file = guardedRequest.file;
        next();
        return;
      }
      const respondWithError = (err: unknown) => {
        void drainRequestStream(req).then(() => next(err));
      };
      if (error instanceof MulterError) {
        if (error.code === "LIMIT_FILE_SIZE") {
          respondWithError(new BadRequestError(`CSV file exceeds ${maxCsvBytes} bytes`));
          return;
        }
        if (error.code === "LIMIT_PART_COUNT") {
          respondWithError(
            new BadRequestError(
              `Invalid CSV upload: too many parts (maximum ${MAX_MULTIPART_PARTS})`,
            ),
          );
          return;
        }
        respondWithError(new BadRequestError(`Invalid CSV upload: ${error.message}`));
        return;
      }
      respondWithError(error);
    });
    req.pipe(wireLimit);
  };
}

async function stageRawCsv(req: Request, maxCsvBytes: number): Promise<string> {
  const filePath = path.join(tmpdir(), `lead-import-${randomUUID()}.csv`);
  const byteLimit = createByteLimitTransform(maxCsvBytes, `CSV file exceeds ${maxCsvBytes} bytes`);
  const output = createWriteStream(filePath, {
    flags: "wx",
    highWaterMark: STREAM_BUFFER_BYTES,
  });

  try {
    await new Promise<void>((resolve, reject) => {
      let settled = false;
      const cleanupListeners = () => {
        req.removeListener("error", fail);
        byteLimit.removeListener("error", fail);
        output.removeListener("error", fail);
        output.removeListener("finish", succeed);
      };
      const succeed = () => {
        if (settled) return;
        settled = true;
        cleanupListeners();
        resolve();
      };
      const fail = (error: Error) => {
        if (settled) return;
        settled = true;
        cleanupListeners();
        req.unpipe(byteLimit);
        byteLimit.unpipe(output);
        const outputClosed = finished(output).catch(() => undefined);
        output.destroy();
        if (!req.destroyed) req.resume();
        void outputClosed.then(() => reject(error));
      };

      req.once("error", fail);
      byteLimit.once("error", fail);
      output.once("error", fail);
      output.once("finish", succeed);
      req.pipe(byteLimit).pipe(output);
    });
    return filePath;
  } catch (error) {
    await rm(filePath, { force: true });
    throw error;
  }
}

async function assertCsvRowCountWithinLimit(filePath: string, maxCsvRows: number): Promise<void> {
  const source = createReadStream(filePath, { highWaterMark: STREAM_BUFFER_BYTES });
  const parser = createCsvParser();
  const forwardError = (error: Error) => parser.destroy(error);
  source.once("error", forwardError);
  source.pipe(parser);

  let rowsRead = 0;
  try {
    for await (const _row of parser) {
      rowsRead += 1;
      if (rowsRead > maxCsvRows) {
        throw new BadRequestError(`CSV exceeds the ${maxCsvRows}-row limit`);
      }
    }
  } catch (error) {
    if (isCsvParseError(error)) {
      throw new BadRequestError("CSV file is malformed", { parserCode: error.code }, error);
    }
    throw error;
  } finally {
    source.unpipe(parser);
    source.removeListener("error", forwardError);
    parser.destroy();
    if (!source.destroyed && source.readable) source.destroy();
  }
}

async function importCsvStream(
  source: Readable,
  actor: AuthContext,
  dedupPolicy: "SKIP" | "MERGE" | "ERROR",
  leadService: LeadService,
  meta: RequestMeta,
  limits: CsvImportLimits,
): Promise<{
  rowsRead: number;
  created: number;
  skipped: number;
  merged: number;
  failed: number;
  errors: Array<{ row: number; message: string }>;
  omittedErrors: number;
}> {
  const parser = createCsvParser();
  const byteLimit = createByteLimitTransform(
    limits.maxBytes,
    `CSV file exceeds ${limits.maxBytes} bytes`,
  );
  const forwardError = (error: Error) => parser.destroy(error);
  source.once("error", forwardError);
  byteLimit.once("error", forwardError);
  source.pipe(byteLimit).pipe(parser);

  let rowsRead = 0;
  let created = 0;
  let skipped = 0;
  let merged = 0;
  let failed = 0;
  let omittedErrors = 0;
  const errors: Array<{ row: number; message: string }> = [];
  const addError = (row: number, message: string) => {
    failed += 1;
    if (errors.length < MAX_REPORTED_ROW_ERRORS) {
      errors.push(makeRowError(row, message));
    } else {
      omittedErrors += 1;
    }
  };

  try {
    for await (const parsedRow of parser) {
      rowsRead += 1;
      if (rowsRead > limits.maxRows) {
        throw new BadRequestError(`CSV exceeds the ${limits.maxRows}-row limit`);
      }
      if (typeof parsedRow !== "object" || parsedRow === null || Array.isArray(parsedRow)) {
        throw new BadRequestError(`CSV row ${rowsRead + 1} is not a record`);
      }
      const validated = importLeadRowSchema.strict().safeParse({
        ...normalizeCsvRow(parsedRow as Record<string, unknown>),
        dedupPolicy,
      });
      if (!validated.success) {
        addError(
          rowsRead + 1,
          validated.error.issues
            .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
            .join("; "),
        );
        continue;
      }

      try {
        const result = await leadService.createLead(actor, validated.data, meta);
        if (result.dedupAction === "CREATED") created += 1;
        else if (result.dedupAction === "SKIPPED") skipped += 1;
        else merged += 1;
      } catch (error) {
        if (
          error instanceof BadRequestError ||
          error instanceof ConflictError ||
          error instanceof NotFoundError
        ) {
          addError(rowsRead + 1, error.message);
          continue;
        }
        throw error;
      }
    }
  } catch (error) {
    if (isCsvParseError(error)) {
      throw new BadRequestError("CSV file is malformed", { parserCode: error.code }, error);
    }
    throw error;
  } finally {
    source.unpipe(byteLimit);
    byteLimit.unpipe(parser);
    source.removeListener("error", forwardError);
    byteLimit.removeListener("error", forwardError);
    parser.destroy();
    byteLimit.destroy();
    if (!source.destroyed && source.readable) source.destroy();
  }

  return { rowsRead, created, skipped, merged, failed, errors, omittedErrors };
}

function buildExportWhere(
  organizationId: string,
  filters: LeadListFilters,
  visibilityWhere: { ownerId?: string },
): Prisma.LeadWhereInput {
  const where: Prisma.LeadWhereInput = {
    organizationId,
    deletedAt: null,
    ...visibilityWhere,
  };
  if (filters.status) where.status = filters.status;
  if (filters.source) where.source = filters.source;
  if (filters.ownerId) where.ownerId = visibilityWhere.ownerId ?? filters.ownerId;
  if (filters.search?.trim()) {
    const search = filters.search.trim();
    where.OR = [
      { firstName: { contains: search, mode: "insensitive" } },
      { lastName: { contains: search, mode: "insensitive" } },
      { companyName: { contains: search, mode: "insensitive" } },
      { email: { contains: search, mode: "insensitive" } },
      { normalizedEmail: { contains: search.toLowerCase(), mode: "insensitive" } },
      { phone: { contains: search, mode: "insensitive" } },
      { normalizedPhone: { contains: search, mode: "insensitive" } },
    ];
  }
  if (filters.createdAfter || filters.createdBefore) {
    where.createdAt = {
      gte: filters.createdAfter,
      lte: filters.createdBefore,
    };
  }
  if (filters.updatedAfter || filters.updatedBefore) {
    where.updatedAt = {
      gte: filters.updatedAfter,
      lte: filters.updatedBefore,
    };
  }
  if (filters.minScore !== undefined || filters.maxScore !== undefined) {
    where.score = {
      gte: filters.minScore,
      lte: filters.maxScore,
    };
  }
  return where;
}

async function* exportLeadRows(prisma: BizPilotPrismaClient, where: Prisma.LeadWhereInput) {
  let afterId: string | undefined;
  while (true) {
    const records = await prisma.lead.findMany({
      where: {
        ...where,
        ...(afterId ? { id: { gt: afterId } } : {}),
      },
      orderBy: { id: "asc" },
      take: EXPORT_BATCH_SIZE,
    });
    if (records.length === 0) return;

    for (const lead of records) {
      yield {
        id: sanitizeCsvCell(lead.id),
        firstName: sanitizeCsvCell(lead.firstName),
        lastName: sanitizeCsvCell(lead.lastName),
        companyName: sanitizeCsvCell(lead.companyName),
        email: sanitizeCsvCell(lead.email),
        normalizedEmail: sanitizeCsvCell(lead.normalizedEmail),
        phone: sanitizeCsvCell(lead.phone),
        normalizedPhone: sanitizeCsvCell(lead.normalizedPhone),
        status: sanitizeCsvCell(lead.status),
        source: sanitizeCsvCell(lead.source),
        score: sanitizeCsvCell(lead.score),
        estimatedValue: sanitizeCsvCell(lead.estimatedValue?.toString()),
        notes: sanitizeCsvCell(lead.notes),
        ownerId: sanitizeCsvCell(lead.ownerId),
        createdAt: sanitizeCsvCell(lead.createdAt.toISOString()),
      };
    }
    afterId = records[records.length - 1]!.id;
  }
}

export function createLeadCsvController(
  prisma: BizPilotPrismaClient,
  leadService: LeadService,
  storageProvider: StorageProvider,
  auditLogService: AuditLogService,
  limits: CsvImportLimits,
): LeadCsvController {
  const maxRequestBytes = limits.maxBytes + MAX_MULTIPART_OVERHEAD_BYTES;
  const importService = new LeadCsvImportService(
    prisma,
    storageProvider,
    leadService,
    auditLogService,
    limits,
  );
  return {
    uploadMiddleware: createUploadMiddleware(limits.maxBytes),

    importConfig(_req: Request, res: Response): void {
      res.status(200).json({
        maxBytes: limits.maxBytes,
        maxRows: limits.maxRows,
      });
    },

    async inspectCsv(req: Request, res: Response, next: NextFunction): Promise<void> {
      const filePath = req.file?.path;
      try {
        if (!req.is("multipart/form-data") || !req.file) {
          throw new BadRequestError("Multipart file field 'file' is required");
        }
        const result = await importService.inspect(req.auth!, {
          path: req.file.path,
          size: req.file.size,
          originalname: req.file.originalname,
        });
        await rm(req.file.path, { force: true });
        res.status(200).json(result);
      } catch (error) {
        if (filePath) {
          try {
            await rm(filePath, { force: true });
          } catch (cleanupError) {
            next(
              new AggregateError(
                [error, cleanupError],
                "CSV inspection failed and temporary upload cleanup failed",
              ),
            );
            return;
          }
        }
        next(error);
      }
    },

    async parseStoredCsv(req: Request, res: Response, next: NextFunction): Promise<void> {
      try {
        const input = csvImportParseSchema.parse(req.body);
        const result = await importService.parseStoredCsv(req.auth!, input);
        res.status(201).json(result);
      } catch (error) {
        next(error);
      }
    },

    async commitCsv(req: Request, res: Response, next: NextFunction): Promise<void> {
      try {
        const { id: jobId } = getLeadByIdSchema.parse({ id: req.params["jobId"] });
        const { resolutions, defaultDuplicateResolution } = csvImportCommitSchema.parse(
          req.body ?? {},
        );
        const result = await importService.commit(
          req.auth!,
          jobId,
          resolutions,
          requestMeta(req),
          defaultDuplicateResolution,
        );
        res.status(200).json(result);
      } catch (error) {
        next(error);
      }
    },

    async importErrors(req: Request, res: Response, next: NextFunction): Promise<void> {
      try {
        const { id: jobId } = getLeadByIdSchema.parse({ id: req.params["jobId"] });
        const errors = await importService.getErrorsStream(req.auth!, jobId);
        res.status(200);
        res.setHeader("Content-Type", "text/csv; charset=utf-8");
        res.setHeader(
          "Content-Disposition",
          `attachment; filename="lead-import-${jobId}-errors.csv"`,
        );
        res.setHeader("X-Content-Type-Options", "nosniff");
        await pipeline(errors, res);
      } catch (error) {
        if (res.destroyed) return;
        if (res.headersSent) {
          res.destroy(error instanceof Error ? error : new Error("CSV error download failed"));
          return;
        }
        next(error);
      }
    },

    async importCsv(req: Request, res: Response, next: NextFunction): Promise<void> {
      let stagedPath = req.file?.path;
      try {
        const isMultipart = req.is("multipart/form-data");
        const isRawCsv = req.is("text/csv") || req.is("application/csv");
        if (!isMultipart && !isRawCsv) {
          throw new BadRequestError("Send a CSV body or a multipart file in field 'file'");
        }
        if (isMultipart && !req.file) {
          throw new BadRequestError("Multipart file field 'file' is required");
        }

        const contentLength = Number(req.header("content-length"));
        if (
          Number.isFinite(contentLength) &&
          contentLength > (isMultipart ? maxRequestBytes : limits.maxBytes)
        ) {
          // Drain the incoming stream before responding so HTTP clients receive 400 instead of ECONNRESET.
          await drainRequestStream(req);
          throw new BadRequestError(`CSV request exceeds the ${limits.maxBytes}-byte file limit`);
        }

        if (!stagedPath) stagedPath = await stageRawCsv(req, limits.maxBytes);
        await assertCsvRowCountWithinLimit(stagedPath, limits.maxRows);

        const dedupPolicy = leadDedupPolicySchema.parse(
          req.query["dedupPolicy"] ?? req.body?.["dedupPolicy"] ?? "SKIP",
        );
        const source = createReadStream(stagedPath, { highWaterMark: STREAM_BUFFER_BYTES });
        const result = await importCsvStream(
          source,
          req.auth!,
          dedupPolicy,
          leadService,
          requestMeta(req),
          limits,
        );
        await rm(stagedPath, { force: true });
        stagedPath = undefined;
        res.status(200).json(result);
      } catch (error) {
        if (stagedPath) {
          try {
            await rm(stagedPath, { force: true });
          } catch (cleanupError) {
            next(
              new AggregateError(
                [error, cleanupError],
                "CSV import failed and temporary upload cleanup failed",
              ),
            );
            return;
          }
        }
        next(error);
      }
    },

    async exportCsv(req: Request, res: Response, next: NextFunction): Promise<void> {
      try {
        const {
          page: _page,
          pageSize: _pageSize,
          sortBy: _sortBy,
          sortDirection: _sortDirection,
          ...filters
        } = listLeadsSchema.parse(req.query);
        const visibilityWhere = await leadService.getLeadVisibilityWhere(req.auth!);
        const where = buildExportWhere(req.auth!.organizationId, filters, visibilityWhere);
        const csv = stringify({
          header: true,
          columns: [...EXPORT_COLUMNS],
        });
        res.status(200);
        res.setHeader("Content-Type", "text/csv; charset=utf-8");
        res.setHeader("Content-Disposition", 'attachment; filename="leads.csv"');
        res.setHeader("X-Content-Type-Options", "nosniff");
        await pipeline(
          Readable.from(exportLeadRows(prisma, where), {
            objectMode: true,
            highWaterMark: 1,
          }),
          csv,
          res,
        );
      } catch (error) {
        if (res.destroyed) return;
        if (res.headersSent) {
          res.destroy(
            error instanceof Error ? error : new Error("CSV export failed", { cause: error }),
          );
          return;
        }
        next(error);
      }
    },
  };
}
