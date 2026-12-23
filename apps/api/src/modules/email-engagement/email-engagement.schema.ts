import {
  AI_SUMMARY_ENTITY_TYPES,
  isSafeHttpUrl,
  nonEmptyStringSchema,
  uuidSchema,
} from "@bizpilot/shared";
import { z } from "zod";

export const createEmailTemplateInputSchema = z.object({
  name: nonEmptyStringSchema.max(160),
  category: nonEmptyStringSchema.max(80).default("General"),
  subjectTemplate: nonEmptyStringSchema.max(300),
  bodyHtmlTemplate: nonEmptyStringSchema.max(30000),
  isShared: z.boolean().optional().default(false),
});

export const updateEmailTemplateInputSchema = z.object({
  name: nonEmptyStringSchema.max(160).optional(),
  category: nonEmptyStringSchema.max(80).optional(),
  subjectTemplate: nonEmptyStringSchema.max(300).optional(),
  bodyHtmlTemplate: nonEmptyStringSchema.max(30000).optional(),
  isShared: z.boolean().optional(),
});

export const previewRenderedTemplateInputSchema = z
  .object({
    templateId: uuidSchema.optional(),
    subjectTemplate: z.string().max(300).optional(),
    bodyHtmlTemplate: z.string().max(30000).optional(),
    entityType: z.enum(AI_SUMMARY_ENTITY_TYPES).optional(),
    entityId: uuidSchema.optional(),
    quotationId: uuidSchema.optional(),
    sampleVariables: z.record(z.string(), z.string()).optional(),
  })
  .refine(
    (data) =>
      Boolean(data.templateId) ||
      (data.subjectTemplate !== undefined && data.bodyHtmlTemplate !== undefined),
    {
      message: "Provide either templateId or both subjectTemplate and bodyHtmlTemplate",
    },
  );

export const trackedLinkInputSchema = z.object({
  url: nonEmptyStringSchema
    .max(2048)
    .refine((value) => isSafeHttpUrl(value), "Tracked link URL must use http:// or https://"),
  label: z.string().trim().max(160).optional(),
});

export const emailMessagesFilterSchema = z.object({
  entityType: z.enum(AI_SUMMARY_ENTITY_TYPES).optional(),
  entityId: uuidSchema.optional(),
  limit: z.number().int().min(1).max(100).optional().default(25),
});

export type CreateEmailTemplateInput = z.infer<typeof createEmailTemplateInputSchema>;
export type UpdateEmailTemplateInput = z.infer<typeof updateEmailTemplateInputSchema>;
export type PreviewRenderedTemplateInput = z.infer<typeof previewRenderedTemplateInputSchema>;
export type TrackedLinkInput = z.infer<typeof trackedLinkInputSchema>;
export type EmailMessagesFilter = z.infer<typeof emailMessagesFilterSchema>;
