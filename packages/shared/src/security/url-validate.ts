import { BadRequestError } from "../errors/app-error.js";

const ALLOWED_PROTOCOLS = new Set(["http:", "https:"]);

/**
 * Validates that a URL uses strictly `http:` or `https:` and carries no embedded credentials.
 * Blocks unsafe schemes such as `javascript:`, `data:`, `file:`, and `vbscript:`.
 */
export function validateSafeHttpUrl(rawUrl: string): URL {
  const trimmed = rawUrl.trim();
  if (trimmed.length === 0) {
    throw new BadRequestError("URL cannot be empty");
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch (error) {
    throw new BadRequestError("Invalid URL syntax", { url: rawUrl }, error);
  }

  if (!ALLOWED_PROTOCOLS.has(parsed.protocol)) {
    throw new BadRequestError("Unsupported or unsafe URL scheme", {
      protocol: parsed.protocol,
    });
  }

  if (!parsed.hostname) {
    throw new BadRequestError("URL must include a hostname");
  }

  if (parsed.username.length > 0 || parsed.password.length > 0) {
    throw new BadRequestError("URLs with embedded credentials are not allowed");
  }

  return parsed;
}

export function isSafeHttpUrl(rawUrl: string): boolean {
  try {
    validateSafeHttpUrl(rawUrl);
    return true;
  } catch {
    return false;
  }
}
