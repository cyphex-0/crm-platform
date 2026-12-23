import { LEAD_SOURCES, uuidSchema } from "@bizpilot/shared";
import { z } from "zod";

const isoDateStringSchema = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be formatted as YYYY-MM-DD");

export const salesAnalyticsFilterSchema = z.object({
  dateFrom: isoDateStringSchema.nullish(),
  dateTo: isoDateStringSchema.nullish(),
  ownerId: uuidSchema.nullish(),
  stageId: uuidSchema.nullish(),
  source: z.enum(LEAD_SOURCES).nullish(),
});

export type SalesAnalyticsFilterInput = z.infer<typeof salesAnalyticsFilterSchema>;

export const reportsExportQuerySchema = salesAnalyticsFilterSchema.extend({
  format: z.enum(["csv", "pdf"]),
});

export type ReportsExportQueryInput = z.infer<typeof reportsExportQuerySchema>;
