import {
  LEAD_SOURCES,
  LEAD_STATUSES,
  emailSchema,
  normalizeOptionalEmail,
  nonEmptyStringSchema,
  normalizePhone,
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
  .transform((value, ctx) => {
    if (value === undefined || value.length === 0) {
      return null;
    }
    const normalized = normalizePhone(value);
    if (!normalized) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Invalid phone number format" });
      return z.NEVER;
    }
    return normalized;
  });

const leadIdentitySchema = z.object({
  firstName: nonEmptyStringSchema.max(100),
  lastName: nonEmptyStringSchema.max(100),
  companyName: z.string().trim().max(160).nullish(),
  email: emailSchema.nullish(),
  phone: z
    .union([
      z
        .string()
        .trim()
        .min(1)
        .transform((value, ctx) => {
          const normalized = normalizePhone(value);
          if (!normalized) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              message: "Phone must be a valid E.164 number",
            });
            return z.NEVER;
          }
          return normalized;
        }),
      z.literal("").transform(() => null),
      z.null(),
    ])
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
  ownerId: uuidSchema.nullish(),
});

export const leadDedupPolicySchema = z.enum(["SKIP", "MERGE", "ERROR"]);

export const createLeadSchema = leadIdentitySchema.extend({
  dedupPolicy: leadDedupPolicySchema.optional().default("SKIP"),
});

export const checkLeadDuplicateSchema = z.object({
  email: normalizedEmailSchema,
  phone: normalizedPhoneSchema,
});

export const importLeadRowSchema = createLeadSchema;

export const updateLeadSchema = leadIdentitySchema
  .partial()
  .extend({ version: z.number().int().min(1) })
  .refine((value) => Object.keys(value).some((key) => key !== "version"), {
    message: "At least one lead field must be provided",
  });

export const getLeadByIdSchema = z.object({ id: uuidSchema });

export const deleteLeadSchema = z.object({ version: z.number().int().min(1) });

export const convertLeadSchema = z.object({
  stageId: uuidSchema,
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
