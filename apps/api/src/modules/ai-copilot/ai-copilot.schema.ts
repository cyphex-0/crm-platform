import {
  AI_SUMMARY_ENTITY_TYPES,
  EMAIL_DRAFT_INTENTS,
  EMAIL_DRAFT_TONES,
  TASK_PRIORITIES,
  TASK_TYPES,
  emailSchema,
  isSafeHttpUrl,
  nonEmptyStringSchema,
  uuidSchema,
} from "@bizpilot/shared";
import { z } from "zod";

export const draftSalesEmailInputSchema = z.object({
  entityType: z.enum(AI_SUMMARY_ENTITY_TYPES),
  entityId: uuidSchema,
  intent: z.enum(EMAIL_DRAFT_INTENTS),
  customIntent: z.string().trim().max(300).optional(),
  tone: z.enum(EMAIL_DRAFT_TONES).default("PROFESSIONAL"),
  additionalNotes: z.string().trim().max(500).optional(),
});

export const draftSalesEmailOutputSchema = z.object({
  subject: nonEmptyStringSchema.max(300),
  bodyText: nonEmptyStringSchema.max(8000),
  bodyHtml: z.string().trim().max(12000).optional(),
});

export const sendSalesEmailInputSchema = z.object({
  entityType: z.enum(AI_SUMMARY_ENTITY_TYPES),
  entityId: uuidSchema,
  toEmail: emailSchema,
  subject: nonEmptyStringSchema.max(300),
  bodyText: nonEmptyStringSchema.max(10000),
  bodyHtml: z.string().trim().max(30000).optional(),
  templateId: uuidSchema.optional(),
  quotationId: uuidSchema.optional(),
  includeQuotationLink: z.boolean().optional().default(false),
  trackedLinks: z
    .array(
      z.object({
        url: nonEmptyStringSchema
          .max(2048)
          .refine((value) => isSafeHttpUrl(value), "Tracked link URL must use http:// or https://"),
        label: z.string().trim().max(160).optional(),
      }),
    )
    .max(10)
    .optional(),
  trackOpens: z.boolean().optional().default(true),
});

export const summarizeInteractionsInputSchema = z.object({
  entityType: z.enum(AI_SUMMARY_ENTITY_TYPES),
  entityId: uuidSchema,
  forceRefresh: z.boolean().optional().default(false),
});

export const aiRecommendedActionSchema = z.object({
  title: nonEmptyStringSchema.max(160),
  description: z.string().trim().max(500).default(""),
  taskType: z.enum(TASK_TYPES).default("FOLLOW_UP"),
  priority: z.enum(TASK_PRIORITIES).default("MEDIUM"),
  suggestedDueInDays: z.number().int().min(0).max(90).default(2),
});

export const interactionSummaryOutputSchema = z.object({
  currentStatus: nonEmptyStringSchema.max(1000),
  keyNeedsAndObjections: z.array(nonEmptyStringSchema.max(300)).min(1).max(8),
  recommendedNextActions: z.array(aiRecommendedActionSchema).min(1).max(5),
});

export const createTaskFromAiActionInputSchema = z.object({
  entityType: z.enum(AI_SUMMARY_ENTITY_TYPES),
  entityId: uuidSchema,
  title: nonEmptyStringSchema.max(200),
  description: z.string().trim().max(2000).optional(),
  type: z.enum(TASK_TYPES).default("FOLLOW_UP"),
  priority: z.enum(TASK_PRIORITIES).default("MEDIUM"),
  dueAt: z.coerce.date().optional(),
  suggestedDueInDays: z.number().int().min(0).max(90).optional(),
});

export type DraftSalesEmailInput = z.infer<typeof draftSalesEmailInputSchema>;
export type DraftSalesEmailOutput = z.infer<typeof draftSalesEmailOutputSchema>;
export type SendSalesEmailInput = z.infer<typeof sendSalesEmailInputSchema>;
export type SummarizeInteractionsInput = z.infer<typeof summarizeInteractionsInputSchema>;
export type InteractionSummaryOutput = z.output<typeof interactionSummaryOutputSchema>;
export type AiRecommendedAction = z.output<typeof aiRecommendedActionSchema>;
export type CreateTaskFromAiActionInput = z.infer<typeof createTaskFromAiActionInputSchema>;
