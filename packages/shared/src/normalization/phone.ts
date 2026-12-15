import { parsePhoneNumberFromString, type CountryCode } from "libphonenumber-js";
import { BadRequestError } from "../errors/app-error.js";

/**
 * Parses and normalizes a phone number into canonical E.164 format (e.g., `+8801712345678`).
 * Returns `null` when the input is blank or cannot be parsed as a valid phone number.
 */
export function normalizePhone(
  raw: string | null | undefined,
  defaultCountry?: CountryCode,
): string | null {
  if (raw === null || raw === undefined) {
    return null;
  }
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return null;
  }

  const parsed = parsePhoneNumberFromString(trimmed, defaultCountry);
  if (!parsed || !parsed.isValid()) {
    return null;
  }

  return parsed.number;
}

/**
 * Strictly parses a phone number to canonical E.164 or throws `BadRequestError`.
 */
export function normalizePhoneOrThrow(raw: string, defaultCountry?: CountryCode): string {
  const normalized = normalizePhone(raw, defaultCountry);
  if (normalized === null) {
    throw new BadRequestError("Invalid phone number format", {
      defaultCountry: defaultCountry ?? null,
    });
  }
  return normalized;
}
