import { emailSchema, normalizePhone, nonEmptyStringSchema, uuidSchema } from "@bizpilot/shared";
import { z } from "zod";

const contactFields = z.object({
  firstName: nonEmptyStringSchema.max(100),
  lastName: nonEmptyStringSchema.max(100),
  email: emailSchema.nullish(),
  phone: z
    .string()
    .trim()
    .nullish()
    .transform((value, ctx) => {
      if (!value) return null;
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
  jobTitle: z.string().trim().max(160).nullish(),
  companyId: uuidSchema.nullish(),
  ownerId: uuidSchema.nullish(),
});

export const createContactSchema = contactFields;

export const updateContactSchema = contactFields
  .partial()
  .extend({ version: z.number().int().min(1) })
  .refine((value) => Object.keys(value).some((key) => key !== "version"), {
    message: "At least one contact field must be provided",
  });

export const contactIdSchema = z.object({ id: uuidSchema });
export const contactDeleteSchema = z.object({ version: z.number().int().min(1) });
export const contactCompanyLinkSchema = z.object({
  companyId: uuidSchema.nullable(),
  version: z.number().int().min(1),
});

export const listContactsSchema = z.object({
  search: z.string().trim().max(200).optional(),
  companyId: uuidSchema.optional(),
  ownerId: uuidSchema.optional(),
  page: z.coerce.number().int().min(1).optional(),
  pageSize: z.coerce.number().int().min(1).max(100).optional(),
});
