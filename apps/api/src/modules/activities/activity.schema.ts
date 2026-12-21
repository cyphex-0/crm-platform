import { ACTIVITY_TYPES, nonEmptyStringSchema, uuidSchema } from "@bizpilot/shared";
import { z } from "zod";

export const TIMELINE_ENTITY_TYPES = ["LEAD", "CONTACT", "COMPANY", "DEAL"] as const;

const activityFields = z.object({
  type: z.enum(ACTIVITY_TYPES),
  subject: nonEmptyStringSchema.max(200),
  outcome: z.string().trim().max(100).nullish(),
  body: z.string().max(50000).nullish(),
  occurredAt: z.coerce.date().optional(),
  dueAt: z.coerce.date().nullable().optional(),
  completedAt: z.coerce.date().nullable().optional(),
  leadId: uuidSchema.nullish(),
  contactId: uuidSchema.nullish(),
  companyId: uuidSchema.nullish(),
  dealId: uuidSchema.nullish(),
});

export const createActivitySchema = activityFields;

export const updateActivitySchema = activityFields
  .partial()
  .refine((value) => Object.keys(value).length > 0, {
    message: "At least one activity field must be provided",
  });

export const activityIdSchema = z.object({ id: uuidSchema });
export const listActivitiesSchema = z.object({
  type: z.enum(ACTIVITY_TYPES).optional(),
  leadId: uuidSchema.optional(),
  contactId: uuidSchema.optional(),
  companyId: uuidSchema.optional(),
  dealId: uuidSchema.optional(),
  actorId: uuidSchema.optional(),
  page: z.coerce.number().int().min(1).optional(),
  pageSize: z.coerce.number().int().min(1).max(100).optional(),
});

export const listActivityTimelineSchema = z.object({
  entityType: z.enum(TIMELINE_ENTITY_TYPES),
  entityId: uuidSchema,
  types: z.array(z.enum(ACTIVITY_TYPES)).optional(),
  cursor: z.string().max(512).nullish(),
  limit: z.coerce.number().int().min(1).max(100).nullish(),
});

export const updateActivityNoteSchema = z
  .object({
    subject: nonEmptyStringSchema.max(200).optional(),
    outcome: z.string().trim().max(100).nullish(),
    body: z.string().max(50000).nullish(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: "At least one note field must be provided",
  });
