const FORMULA_TRIGGER_PATTERN = /^[=+\-@\t\r]/;
const LEADING_WS_FORMULA_PATTERN = /^\s+[=+\-@\t\r]/;

/**
 * Neutralizes spreadsheet formula injection in exported CSV cells by prefixing
 * dangerous leading triggers (`=`, `+`, `-`, `@`, `\t`, `\r`) with a single quote.
 */
export function sanitizeCsvCell(value: unknown): string {
  if (value === null || value === undefined) {
    return "";
  }
  const str = String(value);
  if (str.length === 0) {
    return "";
  }
  if (FORMULA_TRIGGER_PATTERN.test(str) || LEADING_WS_FORMULA_PATTERN.test(str)) {
    return `'${str}`;
  }
  return str;
}
