import { nonEmptyStringSchema, uuidSchema } from "@bizpilot/shared";
import { z } from "zod";

const dealStatusSchema = z.enum(["OPEN", "WON", "LOST"]);
const decimalValueSchema = z
  .string()
  .trim()
  .regex(/^\d+(\.\d{1,2})?$/, "Value must be a non-negative decimal");
const dealFields = z.object({
  title: nonEmptyStringSchema.max(160),
  value: decimalValueSchema,
  currency: z
    .string()
    .trim()
    .length(3)
    .transform((value) => value.toUpperCase())
    .optional(),
  status: dealStatusSchema.optional(),
  expectedCloseDate: z.coerce.date().nullable().optional(),
  stageId: uuidSchema,
  companyId: uuidSchema.nullish(),
  contactId: uuidSchema.nullish(),
  ownerId: uuidSchema.nullish(),
});

export const createDealSchema = dealFields;

export const updateDealSchema = dealFields
  .partial()
  .extend({ version: z.number().int().min(1) })
  .refine((value) => Object.keys(value).some((key) => key !== "version"), {
    message: "At least one deal field must be provided",
  });

export const moveDealStageSchema = z.object({
  dealId: uuidSchema,
  toStageId: uuidSchema,
  beforeDealId: uuidSchema.nullish(),
  afterDealId: uuidSchema.nullish(),
  expectedVersion: z.number().int().min(1),
  winLossReasonId: uuidSchema.nullish(),
  winLossNote: z.string().trim().max(2000).nullish(),
});

export const pipelineBoardFiltersSchema = z.object({
  ownerId: uuidSchema.nullish(),
  search: z.string().trim().max(200).nullish(),
  isAtRisk: z.boolean().nullish(),
  status: dealStatusSchema.nullish(),
  limitPerStage: z.coerce.number().int().min(1).max(100).nullish(),
});

export const dealIdSchema = z.object({ id: uuidSchema });
export const dealDeleteSchema = z.object({ version: z.number().int().min(1) });

export const listDealsSchema = z.object({
  status: dealStatusSchema.optional(),
  stageId: uuidSchema.optional(),
  companyId: uuidSchema.optional(),
  contactId: uuidSchema.optional(),
  ownerId: uuidSchema.optional(),
  isAtRisk: z.boolean().optional(),
  search: z.string().trim().max(200).optional(),
  page: z.coerce.number().int().min(1).optional(),
  pageSize: z.coerce.number().int().min(1).max(100).optional(),
});
