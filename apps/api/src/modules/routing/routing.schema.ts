import { LEAD_SOURCES, nonEmptyStringSchema, uuidSchema } from "@bizpilot/shared";
import { z } from "zod";

export const routingStrategySchema = z.enum(["ROUND_ROBIN", "LEAST_ACTIVE_LOAD"]);

export const routingMatchConditionsSchema = z
  .object({
    sources: z.array(z.enum(LEAD_SOURCES)).optional(),
  })
  .nullable()
  .optional();

export const upsertRoutingRuleSchema = z.object({
  id: uuidSchema.optional(),
  name: nonEmptyStringSchema.max(160),
  isActive: z.boolean().optional().default(true),
  priority: z.number().int().min(1).max(10000).optional().default(100),
  strategy: routingStrategySchema,
  matchConditionsJson: routingMatchConditionsSchema,
  eligibleUserIdsJson: z
    .array(uuidSchema)
    .min(1, "At least one eligible user is required")
    .max(200)
    .refine((ids) => new Set(ids).size === ids.length, "Eligible user IDs must be unique"),
  respectMaxActiveLeads: z.boolean().optional().default(true),
  fallbackManagerId: uuidSchema.nullish(),
});

export const reassignLeadOwnerSchema = z.object({
  leadId: uuidSchema,
  newOwnerId: uuidSchema,
  reason: z.string().trim().max(500).nullish(),
});

export const toggleRoutingAvailabilitySchema = z.object({
  isAvailable: z.boolean(),
});
