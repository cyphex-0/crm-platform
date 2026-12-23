import { currencyCodeSchema, nonNegativeDecimalStringSchema, uuidSchema } from "@bizpilot/shared";
import { z } from "zod";

export const quotaScopeSchema = z.enum(["INDIVIDUAL", "TEAM"]);
export const quotaPeriodTypeSchema = z.enum(["MONTHLY", "QUARTERLY"]);

export const upsertSalesQuotaSchema = z
  .object({
    userId: uuidSchema.nullish(),
    scope: quotaScopeSchema,
    periodType: quotaPeriodTypeSchema,
    periodStart: z.coerce.date(),
    periodEnd: z.coerce.date(),
    targetAmount: nonNegativeDecimalStringSchema,
    currency: currencyCodeSchema.optional(),
  })
  .superRefine((data, ctx) => {
    if (data.scope === "INDIVIDUAL" && !data.userId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["userId"],
        message: "userId is required for INDIVIDUAL quota scope",
      });
    }
    if (data.scope === "TEAM" && data.userId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["userId"],
        message: "userId must be null for TEAM quota scope",
      });
    }
    if (data.periodEnd < data.periodStart) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["periodEnd"],
        message: "periodEnd must be on or after periodStart",
      });
    }
  });

export const deleteQuotaSchema = z.object({ id: uuidSchema });

export const listQuotasFilterSchema = z.object({
  periodType: quotaPeriodTypeSchema.optional(),
  scope: quotaScopeSchema.optional(),
  userId: uuidSchema.optional(),
});
