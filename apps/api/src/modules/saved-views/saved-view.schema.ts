import { SAVED_VIEW_ENTITY_TYPES, nonEmptyStringSchema, uuidSchema } from "@bizpilot/shared";
import { z } from "zod";

const jsonRecordSchema = z.record(z.string(), z.unknown());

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

export const createSavedViewSchema = z.object({
  entityType: z.enum(SAVED_VIEW_ENTITY_TYPES),
  name: nonEmptyStringSchema.max(160),
  filtersJson: jsonRecordSchema,
  sortJson: sortJsonSchema,
  columnsJson: columnsJsonSchema,
  isShared: z.boolean().optional().default(false),
});

export const updateSavedViewSchema = z
  .object({
    name: nonEmptyStringSchema.max(160).optional(),
    filtersJson: jsonRecordSchema.optional(),
    sortJson: sortJsonSchema.optional(),
    columnsJson: columnsJsonSchema,
    isShared: z.boolean().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: "At least one saved view field must be provided",
  });

export type CreateSavedViewInput = z.infer<typeof createSavedViewSchema>;
export type UpdateSavedViewInput = z.infer<typeof updateSavedViewSchema>;
