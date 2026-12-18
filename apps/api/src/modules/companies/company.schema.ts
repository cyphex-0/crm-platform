import { normalizePhone, nonEmptyStringSchema, uuidSchema } from "@bizpilot/shared";
import { z } from "zod";

const companyFields = z.object({
  name: nonEmptyStringSchema.max(160),
  website: z.string().trim().url().max(512).nullish(),
  industry: z.string().trim().max(100).nullish(),
  phone: z
    .string()
    .trim()
    .nullish()
    .transform((value, ctx) => {
      if (!value) return null;
      const normalized = normalizePhone(value);
      if (!normalized) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Invalid phone number format" });
        return z.NEVER;
      }
      return normalized;
    }),
  address: z.string().max(5000).nullish(),
  notes: z.string().max(50000).nullish(),
  ownerId: uuidSchema.nullish(),
});

export const createCompanySchema = companyFields;

export const updateCompanySchema = companyFields
  .partial()
  .extend({ version: z.number().int().min(1) })
  .refine((value) => Object.keys(value).some((key) => key !== "version"), {
    message: "At least one company field must be provided",
  });

export const companyIdSchema = z.object({ id: uuidSchema });
export const companyLinkSchema = z.object({ version: z.number().int().min(1) });

export const listCompaniesSchema = z.object({
  search: z.string().trim().max(200).optional(),
  ownerId: uuidSchema.optional(),
  page: z.coerce.number().int().min(1).optional(),
  pageSize: z.coerce.number().int().min(1).max(100).optional(),
});

export const companyContactIdSchema = z.object({
  id: uuidSchema,
  contactId: uuidSchema,
});

export const companyDealIdSchema = z.object({
  id: uuidSchema,
  dealId: uuidSchema,
});
