import { ACTIVITY_TYPES, nonEmptyStringSchema, uuidSchema } from "@bizpilot/shared";
import { z } from "zod";

const activityFields = z.object({
  type: z.enum(ACTIVITY_TYPES),
  subject: nonEmptyStringSchema.max(200),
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
