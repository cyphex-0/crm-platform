import {
  LEAD_SCORING_RULE_TYPES,
  LEAD_SOURCES,
  nonEmptyStringSchema,
  uuidSchema,
  type LeadScoringRuleType,
} from "@bizpilot/shared";
import { z } from "zod";

export const SCORABLE_LEAD_FIELDS = [
  "email",
  "phone",
  "companyName",
  "jobTitle",
  "estimatedValue",
  "notes",
  "notesSummary",
] as const;

export type ScorableLeadField = (typeof SCORABLE_LEAD_FIELDS)[number];

export const fieldPresentConditionSchema = z.object({
  field: z.enum(SCORABLE_LEAD_FIELDS),
});

export const sourceEqualsConditionSchema = z.object({
  source: z.enum(LEAD_SOURCES),
});

export const activityCountGteConditionSchema = z.object({
  minActivities: z.number().int().min(1).max(1000),
});

export const emailEngagedConditionSchema = z.object({
  minEngagements: z.number().int().min(1).max(100),
});

export const inactivityPenaltyConditionSchema = z.object({
  inactiveDays: z.number().int().min(1).max(365),
});

export function validateRuleCondition(
  ruleType: LeadScoringRuleType,
  conditionJson: unknown,
): Record<string, unknown> {
  switch (ruleType) {
    case "FIELD_PRESENT":
      return fieldPresentConditionSchema.parse(conditionJson);
    case "SOURCE_EQUALS":
      return sourceEqualsConditionSchema.parse(conditionJson);
    case "ACTIVITY_COUNT_GTE":
      return activityCountGteConditionSchema.parse(conditionJson);
    case "EMAIL_ENGAGED":
      return emailEngagedConditionSchema.parse(conditionJson);
    case "INACTIVITY_PENALTY":
      return inactivityPenaltyConditionSchema.parse(conditionJson);
  }
}

export const upsertLeadScoringRuleSchema = z
  .object({
    id: uuidSchema.optional(),
    name: nonEmptyStringSchema.max(160),
    ruleType: z.enum(LEAD_SCORING_RULE_TYPES),
    conditionJson: z.record(z.string(), z.unknown()),
    points: z.number().int().min(-100).max(100),
    isActive: z.boolean().optional().default(true),
  })
  .superRefine((data, ctx) => {
    try {
      validateRuleCondition(data.ruleType, data.conditionJson);
    } catch (error) {
      if (error instanceof z.ZodError) {
        for (const issue of error.issues) {
          ctx.addIssue({
            ...issue,
            path: ["conditionJson", ...issue.path],
          });
        }
      } else {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["conditionJson"],
          message: "Invalid rule condition",
        });
      }
    }
  });

export const deleteLeadScoringRuleSchema = z.object({
  id: uuidSchema,
});

export type UpsertLeadScoringRuleInput = z.infer<typeof upsertLeadScoringRuleSchema>;
