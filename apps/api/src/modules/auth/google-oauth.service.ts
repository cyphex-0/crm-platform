import { createHash, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import {
  AppError,
  ConflictError,
  ErrorCode,
  currencyCodeSchema,
  ianaTimezoneSchema,
  nonEmptyStringSchema,
  normalizeEmail,
  slugSchema,
  UnauthorizedError,
} from "@bizpilot/shared";
import { Prisma, type BizPilotPrismaClient, type User } from "@bizpilot/database";
import { createRemoteJWKSet, jwtVerify, SignJWT } from "jose";
import { z } from "zod";
import type { AppEnv } from "../../config/env.js";
import type { RedisClient } from "../../infrastructure/redis.js";
import type { AuditLogService } from "../audit-recycle/audit-log.service.js";
import { isPrismaUniqueViolation, slugify, type RequestMeta } from "../common/request-meta.js";
import type { WorkspaceBootstrapService } from "../organizations/workspace-bootstrap.service.js";
import {
  generateOpaqueToken,
  sha256Hex,
  toAuthenticatedUserDto,
  type AuthService,
  type AuthSessionResult,
} from "./auth.service.js";

const GOOGLE_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";
const GOOGLE_JWKS_URL = "https://www.googleapis.com/oauth2/v3/certs";
const GOOGLE_ISSUERS = ["https://accounts.google.com", "accounts.google.com"];
const OAUTH_TTL_SECONDS = 10 * 60;
const TOKEN_EXCHANGE_TIMEOUT_MS = 10_000;

export const GOOGLE_OAUTH_INTENTS = ["login", "register", "invite"] as const;
export type GoogleOAuthIntent = (typeof GOOGLE_OAUTH_INTENTS)[number];

export type GoogleOAuthErrorCode =
  | "disabled"
  | "cancelled"
  | "invalid_state"
  | "unverified_email"
  | "deactivated"
  | "org_suspended"
  | "invite_required"
  | "invite_invalid"
  | "invite_email_mismatch"
  | "google_mismatch"
  | "account_exists"
  | "failed";

export interface VerifiedGoogleIdentity {
  sub: string;
  email: string;
  emailVerified: boolean;
  fullName?: string;
}

export interface GoogleOidcAdapter {
  exchangeCodeForIdToken(params: {
    code: string;
    codeVerifier: string;
    redirectUri: string;
    clientId: string;
    clientSecret: string;
  }): Promise<string>;
  verifyIdToken(params: {
    idToken: string;
    expectedAudience: string;
    expectedNonce: string;
  }): Promise<VerifiedGoogleIdentity>;
}

export interface OAuthReplayStore {
  has(jti: string): Promise<boolean>;
  consume(jti: string, ttlSeconds: number): Promise<boolean>;
}

const completeSignupSchema = z.object({
  organizationName: nonEmptyStringSchema
    .min(2, "Organization name must be at least 2 characters")
    .max(160),
  organizationSlug: z.string().trim().optional(),
  fullName: z.string().trim().min(2, "Full name must be at least 2 characters").max(160).optional(),
  defaultCurrency: currencyCodeSchema.optional(),
  timezone: ianaTimezoneSchema.optional(),
});

interface OAuthTxPayload {
  purpose: "google_oauth_tx";
  jti: string;
  state: string;
  nonce: string;
  codeVerifier: string;
  intent: GoogleOAuthIntent;
  inviteToken?: string;
  redirect?: string;
}

interface OnboardingPayload {
  purpose: "google_onboarding";
  jti: string;
  googleSub: string;
  email: string;
  fullName: string;
}

export type GoogleCallbackOutcome =
  | {
      kind: "session";
      redirectUrl: string;
      session: AuthSessionResult;
    }
  | {
      kind: "onboarding";
      redirectUrl: string;
      onboardingCookie: string;
    }
  | {
      kind: "error";
      redirectUrl: string;
      errorCode: GoogleOAuthErrorCode;
    };

export interface GoogleCompleteSignupOutcome {
  session: AuthSessionResult;
}

export class GoogleOnboardingConflictError extends ConflictError {
  readonly preserveOnboardingCookie: boolean;

  constructor(
    message: string,
    preserveOnboardingCookie: boolean,
    details?: Record<string, unknown>,
  ) {
    super(message, details);
    this.preserveOnboardingCookie = preserveOnboardingCookie;
  }
}

function constantTimeEqual(a: string, b: string): boolean {
  const hashA = createHash("sha256").update(a, "utf8").digest();
  const hashB = createHash("sha256").update(b, "utf8").digest();
  return timingSafeEqual(hashA, hashB);
}

function base64UrlSha256(input: string): string {
  return createHash("sha256").update(input, "utf8").digest("base64url");
}

function deriveOAuthSigningKey(jwtAccessSecret: string): Uint8Array {
  return createHash("sha256").update(`bizpilot:google-oauth:${jwtAccessSecret}`, "utf8").digest();
}

export function resolveSafeRedirect(raw: string | undefined | null): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//") || raw.startsWith("/\\")) {
    return "/dashboard";
  }
  return raw;
}

function fallbackNameFromEmail(email: string): string {
  const local = email.split("@")[0]?.trim() ?? "User";
  const cleaned = local.replace(/[._+-]+/g, " ").trim();
  if (cleaned.length === 0) {
    return "User";
  }
  return cleaned
    .split(/\s+/)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ")
    .slice(0, 160);
}

export function createOAuthReplayStore(redis: RedisClient | null): OAuthReplayStore {
  const memory = new Map<string, number>();

  const pruneMemory = (now: number): void => {
    if (memory.size < 1000) {
      return;
    }
    for (const [key, expiresAt] of memory.entries()) {
      if (expiresAt <= now) {
        memory.delete(key);
      }
    }
  };

  return {
    async has(jti: string): Promise<boolean> {
      if (redis) {
        const value = await redis.get(`oauth:consumed:${jti}`);
        return value !== null;
      }
      const now = Date.now();
      const expiresAt = memory.get(jti);
      if (expiresAt === undefined) {
        return false;
      }
      if (expiresAt <= now) {
        memory.delete(jti);
        return false;
      }
      return true;
    },
    async consume(jti: string, ttlSeconds: number): Promise<boolean> {
      if (redis) {
        const res = await redis.set(`oauth:consumed:${jti}`, "1", "EX", ttlSeconds, "NX");
        return res === "OK";
      }
      const now = Date.now();
      pruneMemory(now);
      const existing = memory.get(jti);
      if (existing !== undefined && existing > now) {
        return false;
      }
      memory.set(jti, now + ttlSeconds * 1000);
      return true;
    },
  };
}

export function createDefaultGoogleOidcAdapter(): GoogleOidcAdapter {
  const jwks = createRemoteJWKSet(new URL(GOOGLE_JWKS_URL));

  return {
    async exchangeCodeForIdToken({ code, codeVerifier, redirectUri, clientId, clientSecret }) {
      const body = new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
        code_verifier: codeVerifier,
      });

      const response = await fetch(GOOGLE_TOKEN_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          Accept: "application/json",
        },
        body: body.toString(),
        signal: AbortSignal.timeout(TOKEN_EXCHANGE_TIMEOUT_MS),
      });

      if (!response.ok) {
        throw new Error(`Google token exchange failed with status ${response.status}`);
      }

      const data = (await response.json()) as { id_token?: unknown };
      if (typeof data.id_token !== "string" || data.id_token.trim().length === 0) {
        throw new Error("Google token response did not include an id_token");
      }

      return data.id_token;
    },

    async verifyIdToken({ idToken, expectedAudience, expectedNonce }) {
      const { payload } = await jwtVerify(idToken, jwks, {
        issuer: GOOGLE_ISSUERS,
        audience: expectedAudience,
        algorithms: ["RS256"],
      });

      const sub = typeof payload.sub === "string" ? payload.sub.trim() : "";
      const email = typeof payload.email === "string" ? payload.email.trim() : "";
      const nonce = typeof payload.nonce === "string" ? payload.nonce : "";
      const emailVerified = payload.email_verified === true;
      const fullName =
        typeof payload.name === "string" && payload.name.trim().length > 0
          ? payload.name.trim().slice(0, 160)
          : undefined;

      if (!sub || sub.length > 255) {
        throw new Error("Google ID token missing valid sub claim");
      }
      if (!email || !email.includes("@")) {
        throw new Error("Google ID token missing valid email claim");
      }
      if (!nonce || !constantTimeEqual(nonce, expectedNonce)) {
        throw new Error("Google ID token nonce mismatch");
      }

      return { sub, email, emailVerified, fullName };
    },
  };
}

export class GoogleOAuthService {
  private readonly signingKey: Uint8Array;
  private readonly oidcAdapter: GoogleOidcAdapter;
  private readonly replayStore: OAuthReplayStore;

  constructor(
    private readonly prisma: BizPilotPrismaClient,
    private readonly env: Pick<
      AppEnv,
      | "GOOGLE_CLIENT_ID"
      | "GOOGLE_CLIENT_SECRET"
      | "GOOGLE_CALLBACK_URL"
      | "WEB_PUBLIC_URL"
      | "JWT_ACCESS_SECRET"
    >,
    private readonly authService: AuthService,
    private readonly workspaceBootstrap: WorkspaceBootstrapService,
    private readonly auditLog: AuditLogService,
    options?: {
      oidcAdapter?: GoogleOidcAdapter;
      replayStore?: OAuthReplayStore;
      redis?: RedisClient | null;
    },
  ) {
    this.signingKey = deriveOAuthSigningKey(env.JWT_ACCESS_SECRET);
    this.oidcAdapter = options?.oidcAdapter ?? createDefaultGoogleOidcAdapter();
    this.replayStore = options?.replayStore ?? createOAuthReplayStore(options?.redis ?? null);
  }

  isEnabled(): boolean {
    return Boolean(this.env.GOOGLE_CLIENT_ID && this.env.GOOGLE_CLIENT_SECRET);
  }

  assertEnabled(): { clientId: string; clientSecret: string; redirectUri: string } {
    if (!this.env.GOOGLE_CLIENT_ID || !this.env.GOOGLE_CLIENT_SECRET) {
      throw new AppError("Google sign-in is not configured for this environment", {
        statusCode: 503,
        code: ErrorCode.EXTERNAL_SERVICE_ERROR,
      });
    }
    return {
      clientId: this.env.GOOGLE_CLIENT_ID,
      clientSecret: this.env.GOOGLE_CLIENT_SECRET,
      redirectUri: this.getCallbackUrl(),
    };
  }

  getCallbackUrl(): string {
    return this.env.GOOGLE_CALLBACK_URL ?? `${this.env.WEB_PUBLIC_URL}/api/v1/auth/google/callback`;
  }

  private buildErrorRedirect(
    errorCode: GoogleOAuthErrorCode,
    intent?: GoogleOAuthIntent,
    inviteToken?: string,
  ): string {
    const base = this.env.WEB_PUBLIC_URL;
    if (
      intent === "invite" &&
      inviteToken &&
      (errorCode === "invite_email_mismatch" || errorCode === "invite_invalid")
    ) {
      const params = new URLSearchParams({ token: inviteToken, oauthError: errorCode });
      return `${base}/accept-invite?${params.toString()}`;
    }
    const path = intent === "register" ? "/register" : "/login";
    return `${base}${path}?oauthError=${encodeURIComponent(errorCode)}`;
  }

  async createAuthorizationRequest(params: {
    intent?: string;
    inviteToken?: string;
    redirect?: string;
  }): Promise<{ authorizationUrl: string; txCookie: string }> {
    const { clientId, redirectUri } = this.assertEnabled();

    const intent: GoogleOAuthIntent =
      params.intent === "register" || params.intent === "invite" ? params.intent : "login";
    const inviteToken =
      intent === "invite" && params.inviteToken && params.inviteToken.trim().length > 0
        ? params.inviteToken.trim().slice(0, 256)
        : undefined;
    const redirect = resolveSafeRedirect(params.redirect);

    const state = randomBytes(32).toString("base64url");
    const nonce = randomBytes(32).toString("base64url");
    const codeVerifier = randomBytes(32).toString("base64url");
    const codeChallenge = base64UrlSha256(codeVerifier);
    const jti = randomUUID();

    const txPayload: OAuthTxPayload = {
      purpose: "google_oauth_tx",
      jti,
      state,
      nonce,
      codeVerifier,
      intent,
      ...(inviteToken ? { inviteToken } : {}),
      redirect,
    };

    const txCookie = await new SignJWT({ ...txPayload })
      .setProtectedHeader({ alg: "HS256" })
      .setIssuedAt()
      .setExpirationTime(`${OAUTH_TTL_SECONDS}s`)
      .sign(this.signingKey);

    const authParams = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      response_type: "code",
      scope: "openid email profile",
      state,
      nonce,
      code_challenge: codeChallenge,
      code_challenge_method: "S256",
      prompt: "select_account",
    });

    return {
      authorizationUrl: `${GOOGLE_AUTH_URL}?${authParams.toString()}`,
      txCookie,
    };
  }

  private async verifyTxCookie(rawCookie: string | undefined): Promise<OAuthTxPayload | null> {
    if (!rawCookie) {
      return null;
    }
    try {
      const { payload } = await jwtVerify(rawCookie, this.signingKey, {
        algorithms: ["HS256"],
      });
      if (
        payload["purpose"] !== "google_oauth_tx" ||
        typeof payload["jti"] !== "string" ||
        typeof payload["state"] !== "string" ||
        typeof payload["nonce"] !== "string" ||
        typeof payload["codeVerifier"] !== "string"
      ) {
        return null;
      }
      const intentRaw = payload["intent"];
      const intent: GoogleOAuthIntent =
        intentRaw === "register" || intentRaw === "invite" ? intentRaw : "login";
      return {
        purpose: "google_oauth_tx",
        jti: payload["jti"],
        state: payload["state"],
        nonce: payload["nonce"],
        codeVerifier: payload["codeVerifier"],
        intent,
        inviteToken:
          typeof payload["inviteToken"] === "string" ? payload["inviteToken"] : undefined,
        redirect: typeof payload["redirect"] === "string" ? payload["redirect"] : "/dashboard",
      };
    } catch {
      return null;
    }
  }

  private async signOnboardingCookie(identity: {
    googleSub: string;
    email: string;
    fullName: string;
  }): Promise<string> {
    const payload: OnboardingPayload = {
      purpose: "google_onboarding",
      jti: randomUUID(),
      googleSub: identity.googleSub,
      email: identity.email,
      fullName: identity.fullName,
    };
    return new SignJWT({ ...payload })
      .setProtectedHeader({ alg: "HS256" })
      .setIssuedAt()
      .setExpirationTime(`${OAUTH_TTL_SECONDS}s`)
      .sign(this.signingKey);
  }

  private async verifyOnboardingCookie(
    rawCookie: string | undefined,
  ): Promise<OnboardingPayload | null> {
    if (!rawCookie) {
      return null;
    }
    try {
      const { payload } = await jwtVerify(rawCookie, this.signingKey, {
        algorithms: ["HS256"],
      });
      if (
        payload["purpose"] !== "google_onboarding" ||
        typeof payload["jti"] !== "string" ||
        typeof payload["googleSub"] !== "string" ||
        typeof payload["email"] !== "string" ||
        typeof payload["fullName"] !== "string"
      ) {
        return null;
      }
      return {
        purpose: "google_onboarding",
        jti: payload["jti"],
        googleSub: payload["googleSub"],
        email: payload["email"],
        fullName: payload["fullName"],
      };
    } catch {
      return null;
    }
  }

  async handleCallback(
    params: {
      code?: string;
      state?: string;
      error?: string;
      txCookie?: string;
    },
    meta: RequestMeta = {},
  ): Promise<GoogleCallbackOutcome> {
    if (!this.isEnabled()) {
      return {
        kind: "error",
        redirectUrl: this.buildErrorRedirect("disabled"),
        errorCode: "disabled",
      };
    }

    const tx = await this.verifyTxCookie(params.txCookie);
    if (params.error) {
      return {
        kind: "error",
        redirectUrl: this.buildErrorRedirect("cancelled", tx?.intent, tx?.inviteToken),
        errorCode: "cancelled",
      };
    }

    if (!tx || !params.state || !params.code) {
      return {
        kind: "error",
        redirectUrl: this.buildErrorRedirect("invalid_state", tx?.intent, tx?.inviteToken),
        errorCode: "invalid_state",
      };
    }

    if (!constantTimeEqual(params.state, tx.state)) {
      return {
        kind: "error",
        redirectUrl: this.buildErrorRedirect("invalid_state", tx.intent, tx.inviteToken),
        errorCode: "invalid_state",
      };
    }

    const consumed = await this.replayStore.consume(tx.jti, OAUTH_TTL_SECONDS);
    if (!consumed) {
      return {
        kind: "error",
        redirectUrl: this.buildErrorRedirect("invalid_state", tx.intent, tx.inviteToken),
        errorCode: "invalid_state",
      };
    }

    const { clientId, clientSecret, redirectUri } = this.assertEnabled();

    let idToken: string;
    try {
      idToken = await this.oidcAdapter.exchangeCodeForIdToken({
        code: params.code,
        codeVerifier: tx.codeVerifier,
        redirectUri,
        clientId,
        clientSecret,
      });
    } catch {
      return {
        kind: "error",
        redirectUrl: this.buildErrorRedirect("failed", tx.intent, tx.inviteToken),
        errorCode: "failed",
      };
    }

    let identity: VerifiedGoogleIdentity;
    try {
      identity = await this.oidcAdapter.verifyIdToken({
        idToken,
        expectedAudience: clientId,
        expectedNonce: tx.nonce,
      });
    } catch {
      return {
        kind: "error",
        redirectUrl: this.buildErrorRedirect("invalid_state", tx.intent, tx.inviteToken),
        errorCode: "invalid_state",
      };
    }

    if (!identity.emailVerified) {
      return {
        kind: "error",
        redirectUrl: this.buildErrorRedirect("unverified_email", tx.intent, tx.inviteToken),
        errorCode: "unverified_email",
      };
    }

    const normalizedEmail = normalizeEmail(identity.email);
    const email = identity.email.trim();
    const resolvedFullName = identity.fullName ?? fallbackNameFromEmail(email);
    const safeRedirect = resolveSafeRedirect(tx.redirect);

    if (tx.intent === "invite") {
      return this.handleInviteCallback({
        inviteToken: tx.inviteToken,
        googleSub: identity.sub,
        email,
        normalizedEmail,
        fullName: resolvedFullName,
        meta,
      });
    }

    const existingBySub = await this.prisma.user.findUnique({
      where: { googleSub: identity.sub },
      include: { organization: true },
    });

    if (existingBySub) {
      if (existingBySub.organization.status === "SUSPENDED") {
        return {
          kind: "error",
          redirectUrl: this.buildErrorRedirect("org_suspended", tx.intent),
          errorCode: "org_suspended",
        };
      }
      if (existingBySub.status === "DEACTIVATED") {
        return {
          kind: "error",
          redirectUrl: this.buildErrorRedirect("deactivated", tx.intent),
          errorCode: "deactivated",
        };
      }
      if (existingBySub.status === "INVITED") {
        return {
          kind: "error",
          redirectUrl: this.buildErrorRedirect("invite_required", tx.intent),
          errorCode: "invite_required",
        };
      }

      const session = await this.issueLoginSession(existingBySub, existingBySub.organization, {
        auditAction: "USER_LOGIN_GOOGLE",
        linkGoogleSub: null,
        meta,
      });

      return {
        kind: "session",
        redirectUrl: `${this.env.WEB_PUBLIC_URL}${safeRedirect}`,
        session,
      };
    }

    const existingByEmail = await this.prisma.user.findUnique({
      where: { normalizedEmail },
      include: { organization: true },
    });

    if (existingByEmail) {
      if (existingByEmail.googleSub !== null && existingByEmail.googleSub !== identity.sub) {
        return {
          kind: "error",
          redirectUrl: this.buildErrorRedirect("google_mismatch", tx.intent),
          errorCode: "google_mismatch",
        };
      }
      if (existingByEmail.organization.status === "SUSPENDED") {
        return {
          kind: "error",
          redirectUrl: this.buildErrorRedirect("org_suspended", tx.intent),
          errorCode: "org_suspended",
        };
      }
      if (existingByEmail.status === "DEACTIVATED") {
        return {
          kind: "error",
          redirectUrl: this.buildErrorRedirect("deactivated", tx.intent),
          errorCode: "deactivated",
        };
      }
      if (existingByEmail.status === "INVITED") {
        return {
          kind: "error",
          redirectUrl: this.buildErrorRedirect("invite_required", tx.intent),
          errorCode: "invite_required",
        };
      }

      const session = await this.issueLoginSession(existingByEmail, existingByEmail.organization, {
        auditAction: "USER_GOOGLE_LINKED",
        linkGoogleSub: identity.sub,
        meta,
      });

      return {
        kind: "session",
        redirectUrl: `${this.env.WEB_PUBLIC_URL}${safeRedirect}`,
        session,
      };
    }

    const onboardingCookie = await this.signOnboardingCookie({
      googleSub: identity.sub,
      email,
      fullName: resolvedFullName,
    });

    return {
      kind: "onboarding",
      redirectUrl: `${this.env.WEB_PUBLIC_URL}/auth/google-setup`,
      onboardingCookie,
    };
  }

  private async handleInviteCallback(params: {
    inviteToken?: string;
    googleSub: string;
    email: string;
    normalizedEmail: string;
    fullName: string;
    meta: RequestMeta;
  }): Promise<GoogleCallbackOutcome> {
    if (!params.inviteToken) {
      return {
        kind: "error",
        redirectUrl: this.buildErrorRedirect("invite_invalid", "invite"),
        errorCode: "invite_invalid",
      };
    }

    const tokenHash = sha256Hex(params.inviteToken);
    const rawRefreshToken = generateOpaqueToken();
    const refreshTokenHash = sha256Hex(rawRefreshToken);
    const now = new Date();

    const result = await this.prisma.$transaction(async (tx) => {
      const lockedRows = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
        SELECT id FROM "Invitation" WHERE "tokenHash" = ${tokenHash} FOR UPDATE
      `);
      const lockedId = lockedRows[0]?.id;
      if (!lockedId) {
        return { ok: false as const, errorCode: "invite_invalid" as const };
      }

      const invitation = await tx.invitation.findUnique({
        where: { id: lockedId },
        include: { organization: true },
      });
      if (
        !invitation ||
        invitation.revokedAt !== null ||
        invitation.acceptedAt !== null ||
        invitation.expiresAt <= now
      ) {
        return { ok: false as const, errorCode: "invite_invalid" as const };
      }
      if (invitation.organization.status !== "ACTIVE") {
        return { ok: false as const, errorCode: "org_suspended" as const };
      }
      if (invitation.normalizedEmail !== params.normalizedEmail) {
        return { ok: false as const, errorCode: "invite_email_mismatch" as const };
      }

      const existingBySub = await tx.user.findUnique({ where: { googleSub: params.googleSub } });
      if (existingBySub && existingBySub.normalizedEmail !== params.normalizedEmail) {
        return { ok: false as const, errorCode: "google_mismatch" as const };
      }

      const existingByEmail = await tx.user.findUnique({
        where: { normalizedEmail: invitation.normalizedEmail },
      });

      let activatedUser: User;
      if (existingByEmail) {
        if (
          existingByEmail.organizationId !== invitation.organizationId ||
          existingByEmail.status !== "INVITED"
        ) {
          return { ok: false as const, errorCode: "account_exists" as const };
        }
        activatedUser = await tx.user.update({
          where: { id: existingByEmail.id },
          data: {
            fullName: existingByEmail.fullName || params.fullName,
            googleSub: params.googleSub,
            role: invitation.role,
            status: "ACTIVE",
            failedLoginAttempts: 0,
            lockedUntil: null,
            lastLoginAt: now,
          },
        });
      } else {
        activatedUser = await tx.user.create({
          data: {
            organizationId: invitation.organizationId,
            email: invitation.email,
            normalizedEmail: invitation.normalizedEmail,
            passwordHash: null,
            googleSub: params.googleSub,
            fullName: params.fullName,
            role: invitation.role,
            status: "ACTIVE",
            lastLoginAt: now,
          },
        });
      }

      await tx.invitation.update({
        where: { id: invitation.id },
        data: { acceptedAt: now },
      });

      await tx.refreshSession.create({
        data: {
          userId: activatedUser.id,
          organizationId: invitation.organizationId,
          tokenFamilyId: randomUUID(),
          tokenHash: refreshTokenHash,
          expiresAt: this.authService.computeRefreshExpiresAt(now),
          ipAddress: params.meta.ipAddress ? params.meta.ipAddress.slice(0, 64) : null,
          userAgent: params.meta.userAgent ? params.meta.userAgent.slice(0, 512) : null,
        },
      });

      await this.auditLog.record(tx, {
        organizationId: invitation.organizationId,
        actorId: activatedUser.id,
        actorRole: activatedUser.role,
        action: "INVITATION_ACCEPTED_GOOGLE",
        entityType: "USER",
        entityId: activatedUser.id,
        afterJson: {
          email: activatedUser.email,
          fullName: activatedUser.fullName,
          role: activatedUser.role,
          invitationId: invitation.id,
        },
        ...params.meta,
      });

      return {
        ok: true as const,
        user: activatedUser,
        organization: invitation.organization,
      };
    });

    if (!result.ok) {
      return {
        kind: "error",
        redirectUrl: this.buildErrorRedirect(result.errorCode, "invite", params.inviteToken),
        errorCode: result.errorCode,
      };
    }

    const userDto = toAuthenticatedUserDto(result.user);
    const accessToken = await this.authService.signAccessToken(userDto);

    return {
      kind: "session",
      redirectUrl: `${this.env.WEB_PUBLIC_URL}/dashboard`,
      session: {
        accessToken,
        rawRefreshToken,
        user: userDto,
        organization: {
          id: result.organization.id,
          name: result.organization.name,
          slug: result.organization.slug,
          status: result.organization.status,
        },
      },
    };
  }

  private async issueLoginSession(
    user: User,
    organization: { id: string; name: string; slug: string; status: "ACTIVE" | "SUSPENDED" },
    options: {
      auditAction: "USER_LOGIN_GOOGLE" | "USER_GOOGLE_LINKED";
      linkGoogleSub: string | null;
      meta: RequestMeta;
    },
  ): Promise<AuthSessionResult> {
    const rawRefreshToken = generateOpaqueToken();
    const refreshTokenHash = sha256Hex(rawRefreshToken);
    const now = new Date();

    const updatedUser = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.user.update({
        where: { id: user.id },
        data: {
          ...(options.linkGoogleSub ? { googleSub: options.linkGoogleSub } : {}),
          failedLoginAttempts: 0,
          lockedUntil: null,
          lastLoginAt: now,
        },
      });

      await tx.refreshSession.create({
        data: {
          userId: user.id,
          organizationId: user.organizationId,
          tokenFamilyId: randomUUID(),
          tokenHash: refreshTokenHash,
          expiresAt: this.authService.computeRefreshExpiresAt(now),
          ipAddress: options.meta.ipAddress ? options.meta.ipAddress.slice(0, 64) : null,
          userAgent: options.meta.userAgent ? options.meta.userAgent.slice(0, 512) : null,
        },
      });

      await this.auditLog.record(tx, {
        organizationId: user.organizationId,
        actorId: user.id,
        actorRole: user.role,
        action: options.auditAction,
        entityType: "USER",
        entityId: user.id,
        afterJson: {
          email: user.email,
          ...(options.linkGoogleSub ? { googleLinked: true } : {}),
        },
        ...options.meta,
      });

      return updated;
    });

    const userDto = toAuthenticatedUserDto(updatedUser);
    const accessToken = await this.authService.signAccessToken(userDto);

    return {
      accessToken,
      rawRefreshToken,
      user: userDto,
      organization: {
        id: organization.id,
        name: organization.name,
        slug: organization.slug,
        status: organization.status,
      },
    };
  }

  async getOnboardingContext(
    rawCookie: string | undefined,
  ): Promise<{ email: string; fullName: string }> {
    this.assertEnabled();
    const payload = await this.verifyOnboardingCookie(rawCookie);
    if (!payload) {
      throw new UnauthorizedError("Google sign-up session is missing or expired");
    }
    const alreadyConsumed = await this.replayStore.has(payload.jti);
    if (alreadyConsumed) {
      throw new UnauthorizedError("Google sign-up session has already been used");
    }
    return {
      email: payload.email,
      fullName: payload.fullName,
    };
  }

  async completeSignup(
    rawCookie: string | undefined,
    rawBody: unknown,
    meta: RequestMeta = {},
  ): Promise<GoogleCompleteSignupOutcome> {
    this.assertEnabled();
    const payload = await this.verifyOnboardingCookie(rawCookie);
    if (!payload) {
      throw new UnauthorizedError("Google sign-up session is missing or expired");
    }
    if (await this.replayStore.has(payload.jti)) {
      throw new UnauthorizedError("Google sign-up session has already been used");
    }

    const input = completeSignupSchema.parse(rawBody);
    const derivedSlug =
      input.organizationSlug && input.organizationSlug.length > 0
        ? input.organizationSlug
        : slugify(input.organizationName);
    const slug = slugSchema.parse(derivedSlug);
    const normalizedEmail = normalizeEmail(payload.email);
    const fullName = input.fullName ?? payload.fullName;

    const rawRefreshToken = generateOpaqueToken();
    const refreshTokenHash = sha256Hex(rawRefreshToken);
    const now = new Date();

    try {
      const created = await this.prisma.$transaction(async (tx) => {
        const existingOrg = await tx.organization.findUnique({ where: { slug } });
        if (existingOrg) {
          throw new GoogleOnboardingConflictError("Organization slug is already taken", true, {
            slug,
          });
        }

        const existingByEmail = await tx.user.findUnique({ where: { normalizedEmail } });
        if (existingByEmail) {
          throw new GoogleOnboardingConflictError(
            "An account with this email already exists",
            false,
          );
        }

        const existingBySub = await tx.user.findUnique({
          where: { googleSub: payload.googleSub },
        });
        if (existingBySub) {
          throw new GoogleOnboardingConflictError(
            "This Google account is already registered",
            false,
          );
        }

        const organization = await tx.organization.create({
          data: {
            name: input.organizationName,
            slug,
            status: "ACTIVE",
          },
        });

        await this.workspaceBootstrap.bootstrap(tx, organization.id);

        if (input.defaultCurrency || input.timezone) {
          await tx.organizationSettings.update({
            where: { organizationId: organization.id },
            data: {
              ...(input.defaultCurrency ? { defaultCurrency: input.defaultCurrency } : {}),
              ...(input.timezone ? { timezone: input.timezone } : {}),
            },
          });
        }

        const user = await tx.user.create({
          data: {
            organizationId: organization.id,
            email: payload.email,
            normalizedEmail,
            passwordHash: null,
            googleSub: payload.googleSub,
            fullName,
            role: "ADMIN",
            status: "ACTIVE",
            lastLoginAt: now,
          },
        });

        await this.workspaceBootstrap.ensureDefaultSavedViews(tx, organization.id, user.id);

        await tx.refreshSession.create({
          data: {
            userId: user.id,
            organizationId: organization.id,
            tokenFamilyId: randomUUID(),
            tokenHash: refreshTokenHash,
            expiresAt: this.authService.computeRefreshExpiresAt(now),
            ipAddress: meta.ipAddress ? meta.ipAddress.slice(0, 64) : null,
            userAgent: meta.userAgent ? meta.userAgent.slice(0, 512) : null,
          },
        });

        await this.auditLog.record(tx, {
          organizationId: organization.id,
          actorId: user.id,
          actorRole: user.role,
          action: "WORKSPACE_REGISTERED_GOOGLE",
          entityType: "ORGANIZATION",
          entityId: organization.id,
          afterJson: {
            name: organization.name,
            slug: organization.slug,
            adminEmail: normalizedEmail,
          },
          ...meta,
        });

        return { organization, user };
      });

      await this.replayStore.consume(payload.jti, OAUTH_TTL_SECONDS);

      const userDto = toAuthenticatedUserDto(created.user);
      const accessToken = await this.authService.signAccessToken(userDto);

      return {
        session: {
          accessToken,
          rawRefreshToken,
          user: userDto,
          organization: {
            id: created.organization.id,
            name: created.organization.name,
            slug: created.organization.slug,
            status: created.organization.status,
          },
        },
      };
    } catch (error) {
      if (error instanceof GoogleOnboardingConflictError) {
        if (!error.preserveOnboardingCookie) {
          await this.replayStore.consume(payload.jti, OAUTH_TTL_SECONDS);
        }
        throw error;
      }
      if (isPrismaUniqueViolation(error, "slug")) {
        throw new GoogleOnboardingConflictError("Organization slug is already taken", true, {
          slug,
        });
      }
      if (isPrismaUniqueViolation(error, "normalizedEmail")) {
        await this.replayStore.consume(payload.jti, OAUTH_TTL_SECONDS);
        throw new GoogleOnboardingConflictError("An account with this email already exists", false);
      }
      if (isPrismaUniqueViolation(error, "googleSub")) {
        await this.replayStore.consume(payload.jti, OAUTH_TTL_SECONDS);
        throw new GoogleOnboardingConflictError("This Google account is already registered", false);
      }
      throw error;
    }
  }
}
