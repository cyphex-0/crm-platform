import {
  LEAD_SOURCES,
  LEAD_STATUSES,
  SAVED_VIEW_ENTITY_TYPES,
  nonEmptyStringSchema,
  uuidSchema,
  type SavedViewEntityType,
} from "@bizpilot/shared";
import { z } from "zod";

const leadFiltersSchema = z
  .object({
    search: z.string().max(200).optional(),
    status: z.enum(LEAD_STATUSES).optional(),
    source: z.enum(LEAD_SOURCES).optional(),
    ownerId: uuidSchema.optional(),
    minScore: z.number().int().min(0).max(100).optional(),
    maxScore: z.number().int().min(0).max(100).optional(),
  })
  .strict();

const contactFiltersSchema = z
  .object({
    search: z.string().max(200).optional(),
    companyId: uuidSchema.optional(),
    ownerId: uuidSchema.optional(),
  })
  .strict();

const companyFiltersSchema = z
  .object({
    search: z.string().max(200).optional(),
    ownerId: uuidSchema.optional(),
  })
  .strict();

const dealFiltersSchema = z
  .object({
    search: z.string().max(200).optional(),
    status: z.enum(["OPEN", "WON", "LOST"]).optional(),
    stageId: uuidSchema.optional(),
    companyId: uuidSchema.optional(),
    contactId: uuidSchema.optional(),
    ownerId: uuidSchema.optional(),
    isAtRisk: z.boolean().optional(),
  })
  .strict();

const taskFiltersSchema = z
  .object({
    bucket: z.enum(["OVERDUE", "DUE_TODAY", "UPCOMING", "COMPLETED"]).optional(),
    assignee: z.enum(["ME", "ALL"]).optional(),
    assigneeId: uuidSchema.optional(),
  })
  .strict();

export const FILTERS_SCHEMA_BY_ENTITY: Record<
  SavedViewEntityType,
  z.ZodType<Record<string, unknown>>
> = {
  LEAD: leadFiltersSchema,
  CONTACT: contactFiltersSchema,
  COMPANY: companyFiltersSchema,
  DEAL: dealFiltersSchema,
  TASK: taskFiltersSchema,
};

export function validateFiltersForEntity(
  entityType: SavedViewEntityType,
  filtersJson: unknown,
): Record<string, unknown> {
  return FILTERS_SCHEMA_BY_ENTITY[entityType].parse(filtersJson);
}

const sortJsonSchema = z.object({
  field: nonEmptyStringSchema.max(64),
  direction: z.enum(["asc", "desc"]).default("desc"),
});

const columnsJsonSchema = z.array(nonEmptyStringSchema.max(64)).max(50).nullable().optional();

export const savedViewEntityTypeSchema = z.object({
  entityType: z.enum(SAVED_VIEW_ENTITY_TYPES),
});

export const savedViewIdSchema = z.object({
  id: uuidSchema,
});

export const createSavedViewSchema = z
  .object({
    entityType: z.enum(SAVED_VIEW_ENTITY_TYPES),
    name: nonEmptyStringSchema.max(160),
    filtersJson: z.record(z.string(), z.unknown()),
    sortJson: sortJsonSchema,
    columnsJson: columnsJsonSchema,
    isShared: z.boolean().optional().default(false),
  })
  .superRefine((data, ctx) => {
    const result = FILTERS_SCHEMA_BY_ENTITY[data.entityType].safeParse(data.filtersJson);
    if (!result.success) {
      for (const issue of result.error.issues) {
        ctx.addIssue({
          ...issue,
          path: ["filtersJson", ...issue.path],
        });
      }
    }
  });

export const updateSavedViewSchema = z
  .object({
    name: nonEmptyStringSchema.max(160).optional(),
    filtersJson: z.record(z.string(), z.unknown()).optional(),
    sortJson: sortJsonSchema.optional(),
    columnsJson: columnsJsonSchema,
    isShared: z.boolean().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: "At least one saved view field must be provided",
  });

export type CreateSavedViewInput = z.infer<typeof createSavedViewSchema>;
export type UpdateSavedViewInput = z.infer<typeof updateSavedViewSchema>;
