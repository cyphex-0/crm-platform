const MERGE_TAG_PATTERN = /\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g;

const HTML_ESCAPE_MAP: Readonly<Record<string, string>> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
  "/": "&#x2F;",
};

export const DEFAULT_ALLOWED_MERGE_TAGS = [
  "contact_name",
  "contact_first_name",
  "contact_email",
  "company_name",
  "deal_title",
  "deal_value",
  "deal_currency",
  "quotation_number",
  "quotation_total",
  "sender_name",
  "sender_email",
  "organization_name",
] as const;

export interface RenderSafeTemplateOptions {
  escapeValues?: boolean;
  allowedKeys?: readonly string[];
  missingFallback?: string;
}

/**
 * Escapes HTML metacharacters to prevent XSS injection when interpolating untrusted text.
 */
export function escapeHtml(input: string): string {
  return input.replace(/[&<>"'/]/g, (char) => HTML_ESCAPE_MAP[char] ?? char);
}

/**
 * Renders `{{key}}` merge tags using flat own-property lookup against an explicit allowlist
 * (defaulting to `DEFAULT_ALLOWED_MERGE_TAGS`), with zero `eval` or prototype traversal.
 */
export function renderSafeTemplate(
  template: string,
  variables: Readonly<Record<string, unknown>>,
  options: RenderSafeTemplateOptions = {},
): string {
  const escapeValues = options.escapeValues ?? true;
  const missingFallback = options.missingFallback ?? "";
  const allowedSet = new Set<string>(options.allowedKeys ?? DEFAULT_ALLOWED_MERGE_TAGS);

  return template.replace(MERGE_TAG_PATTERN, (_match, rawKey: string) => {
    if (!allowedSet.has(rawKey)) {
      return missingFallback;
    }
    if (!Object.prototype.hasOwnProperty.call(variables, rawKey)) {
      return missingFallback;
    }
    const rawValue = variables[rawKey];
    if (rawValue === null || rawValue === undefined) {
      return missingFallback;
    }
    const stringValue = String(rawValue);
    return escapeValues ? escapeHtml(stringValue) : stringValue;
  });
}
