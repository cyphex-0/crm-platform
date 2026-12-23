import {
  QUOTATION_STATUSES,
  currencyCodeSchema,
  isoDateStringSchema,
  nonEmptyStringSchema,
  nonNegativeDecimalStringSchema,
  percentageStringSchema,
  uuidSchema,
} from "@bizpilot/shared";
import { z } from "zod";

export const quotationLineItemInputSchema = z.object({
  catalogItemId: uuidSchema.nullable().optional(),
  sku: z.string().trim().max(64).nullable().optional(),
  name: nonEmptyStringSchema.max(160).optional(),
  description: z.string().trim().max(2000).nullable().optional(),
  unit: nonEmptyStringSchema.max(40).optional(),
  quantity: nonNegativeDecimalStringSchema.refine(
    (val) => Number(val) > 0,
    "Quantity must be greater than 0",
  ),
  unitPrice: nonNegativeDecimalStringSchema.optional(),
  discountPercent: percentageStringSchema.optional(),
  taxRate: percentageStringSchema.optional(),
});

export const createQuotationSchema = z.object({
  dealId: uuidSchema,
  contactId: uuidSchema.nullable().optional(),
  companyId: uuidSchema.nullable().optional(),
  currency: currencyCodeSchema.optional(),
  validUntil: isoDateStringSchema.nullable().optional(),
  paymentTerms: z.string().trim().max(4000).nullable().optional(),
  notes: z.string().trim().max(4000).nullable().optional(),
  syncDealAmount: z.boolean().optional(),
  overrideReason: z.string().trim().max(500).nullable().optional(),
  lineItems: z.array(quotationLineItemInputSchema).min(1).max(200),
});

export const reviseQuotationSchema = z.object({
  sourceQuotationId: uuidSchema,
  currency: currencyCodeSchema.optional(),
  validUntil: isoDateStringSchema.nullable().optional(),
  paymentTerms: z.string().trim().max(4000).nullable().optional(),
  notes: z.string().trim().max(4000).nullable().optional(),
  syncDealAmount: z.boolean().optional(),
  overrideReason: z.string().trim().max(500).nullable().optional(),
  lineItems: z.array(quotationLineItemInputSchema).min(1).max(200),
});

export const updateQuotationStatusSchema = z.object({
  id: uuidSchema,
  status: z.enum(QUOTATION_STATUSES),
});

export const quotationIdSchema = z.object({
  id: uuidSchema,
});

export type QuotationLineItemInput = z.infer<typeof quotationLineItemInputSchema>;
export type CreateQuotationInput = z.infer<typeof createQuotationSchema>;
export type ReviseQuotationInput = z.infer<typeof reviseQuotationSchema>;
