import {
  LEAD_SOURCES,
  LEAD_STATUSES,
  emailSchema,
  normalizeOptionalEmail,
  nonEmptyStringSchema,
  uuidSchema,
} from "@bizpilot/shared";
import { z } from "zod";

export const normalizedEmailSchema = z
  .union([emailSchema, z.literal("").transform(() => null), z.null()])
  .optional()
  .transform((value) => normalizeOptionalEmail(value));

export const normalizedPhoneSchema = z
  .string()
  .trim()
  .optional()
  .transform((value) => (value ? value : null));

const leadIdentitySchema = z.object({
  firstName: nonEmptyStringSchema.max(100),
  lastName: nonEmptyStringSchema.max(100),
  jobTitle: z.string().trim().max(160).nullish(),
  companyName: z.string().trim().max(160).nullish(),
  customSourceLabel: z.string().trim().max(160).nullish(),
  email: emailSchema.nullish(),
  phone: z
    .string()
    .trim()
    .transform((value) => (value ? value : null))
    .nullish(),
  status: z.enum(["NEW", "CONTACTED", "QUALIFIED", "UNQUALIFIED"]),
  source: z.enum(LEAD_SOURCES),
  score: z.number().int().min(0).max(100).optional(),
  estimatedValue: z
    .string()
    .trim()
    .regex(/^\d+(\.\d{1,2})?$/, "Estimated value must be a non-negative decimal")
    .nullish(),
  notes: z.string().max(50000).nullish(),
  notesSummary: z.string().max(5000).nullish(),
  tags: z.array(nonEmptyStringSchema.max(64)).max(50).optional(),
  ownerId: uuidSchema.nullish(),
});

export const leadDedupPolicySchema = z.enum(["SKIP", "MERGE", "ERROR"]);

export const createLeadSchema = leadIdentitySchema.extend({
  dedupPolicy: leadDedupPolicySchema.optional().default("SKIP"),
  autoAssign: z.boolean().optional().default(false),
  routingRuleId: uuidSchema.nullish(),
});

export const checkLeadDuplicateSchema = z.object({
  email: normalizedEmailSchema,
  phone: normalizedPhoneSchema,
});

export const importLeadRowSchema = leadIdentitySchema.extend({
  status: z.enum(["NEW", "CONTACTED", "QUALIFIED", "UNQUALIFIED"]).optional().default("NEW"),
  source: z.enum(LEAD_SOURCES).optional().default("OTHER"),
  dedupPolicy: leadDedupPolicySchema.optional().default("SKIP"),
  autoAssign: z.boolean().optional().default(false),
  routingRuleId: uuidSchema.nullish(),
});

export const updateLeadSchema = leadIdentitySchema
  .partial()
  .extend({ version: z.number().int().min(1) })
  .refine((value) => Object.keys(value).some((key) => key !== "version"), {
    message: "At least one lead field must be provided",
  });

export const getLeadByIdSchema = z.object({ id: uuidSchema });

export const deleteLeadSchema = z.object({ version: z.number().int().min(1) });

const uniqueLeadIdsSchema = z
  .array(uuidSchema)
  .min(1)
  .max(500)
  .refine((ids) => new Set(ids).size === ids.length, "leadIds must be unique");

export const bulkAssignLeadsSchema = z.object({
  leadIds: uniqueLeadIdsSchema,
  ownerId: uuidSchema,
});

export const bulkTagLeadsSchema = z.object({
  leadIds: uniqueLeadIdsSchema,
  tags: z.array(nonEmptyStringSchema.max(64)).max(50),
  mode: z.enum(["ADD", "REMOVE"]).optional().default("ADD"),
});

export const bulkSoftDeleteLeadsSchema = z.object({
  leadIds: uniqueLeadIdsSchema,
});

export const csvImportJobQuerySchema = z.object({
  jobId: uuidSchema,
  statusFilter: z
    .enum(["PENDING", "READY", "INVALID", "INSERTED", "SKIPPED", "MERGED", "FAILED"])
    .optional(),
  page: z.number().int().min(1).optional().default(1),
  pageSize: z.number().int().min(1).max(100).optional().default(25),
});

export const csvImportParseSchema = z.object({
  storageKey: z.string().trim().min(1).max(512),
  originalFilename: z.string().trim().max(255).optional(),
  columnMapping: z.record(z.string().trim().min(1).max(255)).optional(),
});

export const csvImportCommitSchema = z.object({
  defaultDuplicateResolution: z.enum(["SKIP", "MERGE"]).optional().default("SKIP"),
  resolutions: z
    .array(
      z.object({
        rowNumber: z.number().int().min(2),
        resolution: z.enum(["INSERT", "SKIP", "MERGE"]),
      }),
    )
    .max(50_000)
    .default([]),
});

export const convertLeadSchema = z.object({
  stageId: uuidSchema.optional(),
  version: z.number().int().min(1).optional(),
  title: nonEmptyStringSchema.max(160).optional(),
  value: z
    .string()
    .trim()
    .regex(/^\d+(\.\d{1,2})?$/, "Deal value must be a non-negative decimal")
    .optional(),
  currency: z
    .string()
    .trim()
    .length(3)
    .transform((value) => value.toUpperCase())
    .optional(),
  expectedCloseDate: z.coerce.date().optional(),
  ownerId: uuidSchema.nullish(),
  existingCompanyId: uuidSchema.nullish(),
  existingContactId: uuidSchema.nullish(),
});

const dateSchema = z.coerce.date();

export const listLeadsSchema = z
  .object({
    status: z.enum(LEAD_STATUSES).optional(),
    source: z.enum(LEAD_SOURCES).optional(),
    ownerId: uuidSchema.optional(),
    search: z.string().trim().max(200).optional(),
    createdAfter: dateSchema.optional(),
    createdBefore: dateSchema.optional(),
    updatedAfter: dateSchema.optional(),
    updatedBefore: dateSchema.optional(),
    minScore: z.coerce.number().int().min(0).max(100).optional(),
    maxScore: z.coerce.number().int().min(0).max(100).optional(),
    sortBy: z
      .enum(["createdAt", "updatedAt", "firstName", "lastName", "companyName", "score", "status"])
      .optional(),
    sortDirection: z.enum(["asc", "desc"]).optional(),
    page: z.coerce.number().int().min(1).optional(),
    pageSize: z.coerce.number().int().min(1).max(100).optional(),
  })
  .refine(
    (value) =>
      value.minScore === undefined ||
      value.maxScore === undefined ||
      value.minScore <= value.maxScore,
    {
      message: "minScore must be less than or equal to maxScore",
    },
  )
  .refine(
    (value) =>
      value.createdAfter === undefined ||
      value.createdBefore === undefined ||
      value.createdAfter <= value.createdBefore,
    {
      message: "createdAfter must be before or equal to createdBefore",
    },
  )
  .refine(
    (value) =>
      value.updatedAfter === undefined ||
      value.updatedBefore === undefined ||
      value.updatedAfter <= value.updatedBefore,
    {
      message: "updatedAfter must be before or equal to updatedBefore",
    },
  );
