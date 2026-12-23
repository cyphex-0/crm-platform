import {
  DUPLICATE_POLICIES,
  LEAD_SOURCES,
  hexColorSchema,
  nonEmptyStringSchema,
  safeHttpUrlSchema,
  uuidSchema,
} from "@bizpilot/shared";
import { z } from "zod";

export const WEB_FORM_FIELD_TYPES = ["text", "email", "phone", "textarea"] as const;

export const webFormFieldSchema = z.object({
  key: z
    .string()
    .trim()
    .min(1)
    .max(64)
    .regex(
      /^[a-zA-Z][a-zA-Z0-9_]*$/,
      "Field key must start with a letter and use alphanumeric/underscore",
    ),
  label: nonEmptyStringSchema.max(120),
  type: z.enum(WEB_FORM_FIELD_TYPES),
  required: z.boolean().default(false),
  placeholder: z.string().trim().max(160).nullable().optional(),
  enabled: z.boolean().default(true),
});

export const webFormStylingSchema = z.object({
  heading: z.string().trim().max(160).default("Get in touch"),
  subheading: z
    .string()
    .trim()
    .max(400)
    .default("Share your details and our team will reach out shortly."),
  buttonLabel: z.string().trim().min(1).max(60).default("Submit Inquiry"),
  accentColor: hexColorSchema.default("#2563EB"),
  thankYouMessage: z
    .string()
    .trim()
    .min(1)
    .max(500)
    .default("Thank you! Your inquiry has been received and our team will contact you soon."),
});

const originSchema = safeHttpUrlSchema.transform((url) => new URL(url).origin);

export const createWebLeadFormSchema = z.object({
  name: nonEmptyStringSchema.max(160),
  fieldsSchemaJson: z.array(webFormFieldSchema).min(1).max(20),
  stylingJson: webFormStylingSchema.optional(),
  allowedOriginsJson: z.array(originSchema).max(25).default([]),
  defaultSource: z.enum(LEAD_SOURCES).default("WEBSITE"),
  routingRuleId: uuidSchema.nullable().optional(),
  autoAssign: z.boolean().default(true),
  duplicatePolicy: z.enum(DUPLICATE_POLICIES).default("ATTACH_NOTE_AND_NOTIFY"),
  honeypotFieldName: z
    .string()
    .trim()
    .min(2)
    .max(64)
    .regex(/^[a-zA-Z][a-zA-Z0-9_]*$/)
    .default("website_url"),
  isActive: z.boolean().default(true),
});

export const updateWebLeadFormSchema = z.object({
  name: nonEmptyStringSchema.max(160).optional(),
  fieldsSchemaJson: z.array(webFormFieldSchema).min(1).max(20).optional(),
  stylingJson: webFormStylingSchema.optional(),
  allowedOriginsJson: z.array(originSchema).max(25).optional(),
  defaultSource: z.enum(LEAD_SOURCES).optional(),
  routingRuleId: uuidSchema.nullable().optional(),
  autoAssign: z.boolean().optional(),
  duplicatePolicy: z.enum(DUPLICATE_POLICIES).optional(),
  honeypotFieldName: z
    .string()
    .trim()
    .min(2)
    .max(64)
    .regex(/^[a-zA-Z][a-zA-Z0-9_]*$/)
    .optional(),
  isActive: z.boolean().optional(),
});

export const webLeadFormIdSchema = z.object({
  id: uuidSchema,
});

export type WebFormFieldConfig = z.infer<typeof webFormFieldSchema>;
export type WebFormStylingConfig = z.infer<typeof webFormStylingSchema>;
export type CreateWebLeadFormInput = z.infer<typeof createWebLeadFormSchema>;
export type UpdateWebLeadFormInput = z.infer<typeof updateWebLeadFormSchema>;
