import {
  currencyCodeSchema,
  nonEmptyStringSchema,
  nonNegativeDecimalStringSchema,
  offsetPaginationSchema,
  percentageStringSchema,
  uuidSchema,
} from "@bizpilot/shared";
import { z } from "zod";

export const catalogItemIdSchema = z.object({
  id: uuidSchema,
});

export const listCatalogItemsSchema = offsetPaginationSchema.extend({
  search: z.string().trim().max(160).optional(),
  category: z.string().trim().max(100).optional(),
  isActive: z.boolean().optional(),
});

export const createCatalogItemSchema = z.object({
  sku: nonEmptyStringSchema.max(64).transform((val) => val.toUpperCase()),
  name: nonEmptyStringSchema.max(160),
  description: z.string().trim().max(2000).nullable().optional(),
  category: z.string().trim().max(100).nullable().optional(),
  unit: nonEmptyStringSchema.max(40),
  unitPrice: nonNegativeDecimalStringSchema,
  currency: currencyCodeSchema.optional(),
  defaultTaxRate: percentageStringSchema.optional(),
  maxDiscountPercent: percentageStringSchema.optional(),
  isActive: z.boolean().optional(),
});

export const updateCatalogItemSchema = z.object({
  sku: nonEmptyStringSchema
    .max(64)
    .transform((val) => val.toUpperCase())
    .optional(),
  name: nonEmptyStringSchema.max(160).optional(),
  description: z.string().trim().max(2000).nullable().optional(),
  category: z.string().trim().max(100).nullable().optional(),
  unit: nonEmptyStringSchema.max(40).optional(),
  unitPrice: nonNegativeDecimalStringSchema.optional(),
  currency: currencyCodeSchema.optional(),
  defaultTaxRate: percentageStringSchema.optional(),
  maxDiscountPercent: percentageStringSchema.optional(),
  isActive: z.boolean().optional(),
  version: z.number().int().min(1),
});

export const deleteCatalogItemSchema = z.object({
  id: uuidSchema,
  version: z.number().int().min(1),
});

export type CreateCatalogItemInput = z.infer<typeof createCatalogItemSchema>;
export type UpdateCatalogItemInput = z.infer<typeof updateCatalogItemSchema>;
export type ListCatalogItemsFilter = z.infer<typeof listCatalogItemsSchema>;
