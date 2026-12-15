/**
 * Normalizes an email address for case-insensitive deduplication and lookups.
 */
export function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

/**
 * Normalizes a nullable/optional email string, returning `null` when blank.
 */
export function normalizeOptionalEmail(raw: string | null | undefined): string | null {
  if (raw === null || raw === undefined) {
    return null;
  }
  const normalized = normalizeEmail(raw);
  return normalized.length > 0 ? normalized : null;
}
