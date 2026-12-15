import { z } from "zod";
import { MAX_PAGE_SIZE, DEFAULT_PAGE_SIZE } from "../contracts/pagination.js";
import { isSafeHttpUrl } from "../security/url-validate.js";

export const uuidSchema = z.string().uuid();

export const nonEmptyStringSchema = z.string().trim().min(1);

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
