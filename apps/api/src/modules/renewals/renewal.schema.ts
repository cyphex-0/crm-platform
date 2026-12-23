import {
  COMPANY_LIFECYCLE_STATUSES,
  currencyCodeSchema,
  nonEmptyStringSchema,
  nonNegativeDecimalStringSchema,
  uuidSchema,
} from "@bizpilot/shared";
import { z } from "zod";

export const upcomingRenewalsFilterSchema = z.object({
  withinDays: z.number().int().min(1).max(365).optional().default(90),
  includeOverdue: z.boolean().optional().default(true),
  limit: z.number().int().min(1).max(100).optional().default(25),
});

export const updateCompanyLifecycleInputSchema = z.object({
  companyId: uuidSchema,
  version: z.number().int().min(1),
  lifecycleStatus: z.enum(COMPANY_LIFECYCLE_STATUSES),
  contractStartDate: z.coerce.date().nullable().optional(),
  contractEndDate: z.coerce.date().nullable().optional(),
  expectedRenewalAmount: nonNegativeDecimalStringSchema.nullable().optional(),
});

export const createRenewalDealInputSchema = z.object({
  companyId: uuidSchema,
  sourceDealId: uuidSchema.optional(),
  contactId: uuidSchema.optional(),
  stageId: uuidSchema.optional(),
  title: nonEmptyStringSchema.max(160),
  value: nonNegativeDecimalStringSchema,
  currency: currencyCodeSchema.optional(),
  expectedCloseDate: z.coerce.date().optional(),
  ownerId: uuidSchema.optional(),
  notes: z.string().trim().max(2000).optional(),
});

export type UpcomingRenewalsFilter = z.infer<typeof upcomingRenewalsFilterSchema>;
export type UpdateCompanyLifecycleInput = z.infer<typeof updateCompanyLifecycleInputSchema>;
export type CreateRenewalDealInput = z.infer<typeof createRenewalDealInputSchema>;
