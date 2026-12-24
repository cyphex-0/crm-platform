import type { CookieOptions, Response } from "express";
import type { AppEnv } from "../../config/env.js";

export const REFRESH_COOKIE_NAME = "bp_refresh_token";
export const SESSION_INDICATOR_COOKIE_NAME = "bp_has_session";
export const GOOGLE_OAUTH_TX_COOKIE_NAME = "bp_google_oauth_tx";
export const GOOGLE_ONBOARDING_COOKIE_NAME = "bp_google_onboarding";
const GOOGLE_OAUTH_COOKIE_TTL_MS = 10 * 60 * 1000;

export function resolveCookieDomain(
  env: Pick<AppEnv, "COOKIE_DOMAIN" | "NODE_ENV">,
): string | undefined {
  if (!env.COOKIE_DOMAIN) {
    return undefined;
  }
  const trimmed = env.COOKIE_DOMAIN.trim();
  if (trimmed.length === 0 || trimmed.toLowerCase() === "localhost") {
    return undefined;
  }
  return trimmed;
}

export function buildRefreshCookieOptions(
  env: Pick<
    AppEnv,
    "COOKIE_DOMAIN" | "COOKIE_SECURE" | "COOKIE_SAME_SITE" | "REFRESH_TOKEN_TTL_DAYS" | "NODE_ENV"
  >,
): CookieOptions {
  const domain = resolveCookieDomain(env);
  return {
    httpOnly: true,
    secure: env.COOKIE_SECURE,
    sameSite: env.COOKIE_SAME_SITE,
    path: "/api/v1/auth",
    maxAge: env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000,
    ...(domain ? { domain } : {}),
  };
}

export function buildSessionIndicatorCookieOptions(
  env: Pick<
    AppEnv,
    "COOKIE_DOMAIN" | "COOKIE_SECURE" | "COOKIE_SAME_SITE" | "REFRESH_TOKEN_TTL_DAYS" | "NODE_ENV"
  >,
): CookieOptions {
  const domain = resolveCookieDomain(env);
  return {
    httpOnly: false,
    secure: env.COOKIE_SECURE,
    sameSite: env.COOKIE_SAME_SITE,
    path: "/",
    maxAge: env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000,
    ...(domain ? { domain } : {}),
  };
}

export function setAuthCookies(
  res: Response,
  rawRefreshToken: string,
  env: Pick<
    AppEnv,
    "COOKIE_DOMAIN" | "COOKIE_SECURE" | "COOKIE_SAME_SITE" | "REFRESH_TOKEN_TTL_DAYS" | "NODE_ENV"
  >,
): void {
  res.cookie(REFRESH_COOKIE_NAME, rawRefreshToken, buildRefreshCookieOptions(env));
  res.cookie(SESSION_INDICATOR_COOKIE_NAME, "1", buildSessionIndicatorCookieOptions(env));
}

export function clearAuthCookies(
  res: Response,
  env: Pick<
    AppEnv,
    "COOKIE_DOMAIN" | "COOKIE_SECURE" | "COOKIE_SAME_SITE" | "REFRESH_TOKEN_TTL_DAYS" | "NODE_ENV"
  >,
): void {
  const refreshOpts = buildRefreshCookieOptions(env);
  const indicatorOpts = buildSessionIndicatorCookieOptions(env);
  res.clearCookie(REFRESH_COOKIE_NAME, {
    httpOnly: refreshOpts.httpOnly,
    secure: refreshOpts.secure,
    sameSite: refreshOpts.sameSite,
    path: refreshOpts.path,
    ...(refreshOpts.domain ? { domain: refreshOpts.domain } : {}),
  });
  res.clearCookie(SESSION_INDICATOR_COOKIE_NAME, {
    httpOnly: indicatorOpts.httpOnly,
    secure: indicatorOpts.secure,
    sameSite: indicatorOpts.sameSite,
    path: indicatorOpts.path,
    ...(indicatorOpts.domain ? { domain: indicatorOpts.domain } : {}),
  });
}

export function buildGoogleOAuthCookieOptions(
  env: Pick<AppEnv, "COOKIE_DOMAIN" | "COOKIE_SECURE" | "NODE_ENV">,
): CookieOptions {
  const domain = resolveCookieDomain(env);
  return {
    httpOnly: true,
    secure: env.COOKIE_SECURE,
    sameSite: "lax",
    path: "/api/v1/auth/google",
    maxAge: GOOGLE_OAUTH_COOKIE_TTL_MS,
    ...(domain ? { domain } : {}),
  };
}

export function setGoogleOAuthCookie(
  res: Response,
  name: string,
  value: string,
  env: Pick<AppEnv, "COOKIE_DOMAIN" | "COOKIE_SECURE" | "NODE_ENV">,
): void {
  res.cookie(name, value, buildGoogleOAuthCookieOptions(env));
}

export function clearGoogleOAuthCookie(
  res: Response,
  name: string,
  env: Pick<AppEnv, "COOKIE_DOMAIN" | "COOKIE_SECURE" | "NODE_ENV">,
): void {
  const opts = buildGoogleOAuthCookieOptions(env);
  res.clearCookie(name, {
    httpOnly: opts.httpOnly,
    secure: opts.secure,
    sameSite: opts.sameSite,
    path: opts.path,
    ...(opts.domain ? { domain: opts.domain } : {}),
  });
}
