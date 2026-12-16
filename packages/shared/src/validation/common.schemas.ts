import { z } from "zod";
import { MAX_PAGE_SIZE, DEFAULT_PAGE_SIZE } from "../contracts/pagination.js";
import { toDecimal } from "../money/decimal-money.js";
import { isSafeHttpUrl } from "../security/url-validate.js";

export const uuidSchema = z.string().uuid();

export const nonEmptyStringSchema = z.string().trim().min(1);

export const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(2, "Slug must be at least 2 characters")
  .max(80, "Slug must be at most 80 characters")
  .regex(
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
    "Slug may only contain lowercase letters, numbers, and hyphens",
  );

export const hexColorSchema = z
  .string()
  .trim()
  .regex(/^#[0-9A-Fa-f]{6}$/, "Color must be a 6-digit hex code (e.g. #3B82F6)");

export const countryCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z]{2}$/, "Must be a 2-letter ISO-3166 country code");

export const ianaTimezoneSchema = z
  .string()
  .trim()
  .min(1)
  .max(64)
  .refine((tz) => {
    try {
      Intl.DateTimeFormat(undefined, { timeZone: tz });
      return true;
    } catch {
      return false;
    }
  }, "Must be a valid IANA timezone identifier");

export const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(128, "Password must be at most 128 characters");

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .email("Must be a valid email address")
  .max(320);

export const decimalStringSchema = z
  .string()
  .trim()
  .regex(/^-?\d+(\.\d{1,6})?$/, "Must be a valid decimal number string");

export const nonNegativeDecimalStringSchema = z
  .string()
  .trim()
  .regex(/^\d+(\.\d{1,6})?$/, "Must be a valid non-negative decimal string");

export const percentageStringSchema = nonNegativeDecimalStringSchema.refine((val) => {
  try {
    const dec = toDecimal(val);
    return dec.greaterThanOrEqualTo(0) && dec.lessThanOrEqualTo(100);
  } catch {
    return false;
  }
}, "Percentage must be between 0 and 100");

export const positiveRateStringSchema = nonNegativeDecimalStringSchema.refine((val) => {
  try {
    return toDecimal(val).greaterThan(0);
  } catch {
    return false;
  }
}, "Rate must be greater than 0");

export const rolePoliciesSchema = z.object({
  repMaxDiscountPercent: percentageStringSchema,
  managerMaxDiscountPercent: percentageStringSchema,
  repCanReopenClosedDeals: z.boolean(),
});

export const currencyCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z]{3}$/, "Must be a 3-letter ISO-4217 currency code");

export const isoDateStringSchema = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Must be an ISO date string (YYYY-MM-DD)");

export const isoDateTimeStringSchema = z.string().datetime({ offset: true });

export const safeHttpUrlSchema = z
  .string()
  .trim()
  .refine(isSafeHttpUrl, "Must be a valid http or https URL without embedded credentials");

export const offsetPaginationSchema = z.object({
  page: z.number().int().min(1).default(1),
  pageSize: z.number().int().min(1).max(MAX_PAGE_SIZE).default(DEFAULT_PAGE_SIZE),
});

export const cursorPaginationSchema = z.object({
  cursor: z.string().min(1).optional(),
  limit: z.number().int().min(1).max(MAX_PAGE_SIZE).default(DEFAULT_PAGE_SIZE),
});
