import { createHash, randomBytes, randomUUID } from "node:crypto";
import {
  BadRequestError,
  ConflictError,
  ErrorCode,
  ExternalServiceError,
  ForbiddenError,
  NotFoundError,
  Permission,
  RateLimitedError,
  UnauthorizedError,
  USER_ROLES,
  assertPermission,
  emailSchema,
  nonEmptyStringSchema,
  normalizeEmail,
  passwordSchema,
  slugSchema,
  type UserRole,
} from "@bizpilot/shared";
import {
  Prisma,
  type BizPilotPrismaClient,
  type Invitation,
  type Organization,
  type User,
} from "@bizpilot/database";
import argon2 from "argon2";
import { SignJWT } from "jose";
import type { Logger } from "pino";
import { z } from "zod";
import type { AppEnv } from "../../config/env.js";
import {
  sanitizeEmailErrorText,
  type EmailProviderAdapter,
} from "../../infrastructure/email/email.interface.js";
import {
  buildPasswordResetEmail,
  buildWorkspaceInviteEmail,
} from "../../infrastructure/email/email-templates.js";
import type { AuthContext } from "../../types/express.d.js";
import type { AuditLogService } from "../audit-recycle/audit-log.service.js";
import { isPrismaUniqueViolation, slugify, type RequestMeta } from "../common/request-meta.js";
import type { WorkspaceBootstrapService } from "../organizations/workspace-bootstrap.service.js";

const registerWorkspaceSchema = z.object({
  organizationName: nonEmptyStringSchema.max(160),
  organizationSlug: z.string().trim().optional(),
  fullName: nonEmptyStringSchema.max(160),
  email: emailSchema,
  password: passwordSchema,
});

const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1).max(128),
});

const inviteUserSchema = z.object({
  email: emailSchema,
  role: z.enum(USER_ROLES),
});

const acceptInviteSchema = z.object({
  token: nonEmptyStringSchema.max(256),
  fullName: nonEmptyStringSchema.max(160),
  password: passwordSchema,
});

const forgotPasswordSchema = z.object({
  email: emailSchema,
});

const resetPasswordSchema = z.object({
  token: nonEmptyStringSchema.max(256),
  newPassword: passwordSchema,
});

export interface AuthenticatedUserDto {
  id: string;
  organizationId: string;
  email: string;
  fullName: string;
  role: UserRole;
}

export interface AuthSessionResult {
  accessToken: string;
  rawRefreshToken: string;
  user: AuthenticatedUserDto;
  organization: Pick<Organization, "id" | "name" | "slug" | "status">;
}

/**
 * Invitation paired with ephemeral post-commit email delivery metadata.
 * `inviteUrl` is never persisted to PostgreSQL, AuditLog, or Pino logs.
 */
export interface InvitationDispatchResult extends Invitation {
  emailSent: boolean;
  emailError: string | null;
  inviteUrl: string | null;
}

export function sha256Hex(raw: string): string {
  return createHash("sha256").update(raw, "utf8").digest("hex");
}

export function generateOpaqueToken(): string {
  return randomBytes(48).toString("base64url");
}

export function toAuthenticatedUserDto(
  user: Pick<User, "id" | "organizationId" | "email" | "fullName" | "role">,
): AuthenticatedUserDto {
  return {
    id: user.id,
    organizationId: user.organizationId,
    email: user.email,
    fullName: user.fullName,
    role: user.role,
  };
}

let cachedDummyHash: string | null = null;
async function getDummyArgon2Hash(): Promise<string> {
  if (!cachedDummyHash) {
    cachedDummyHash = await argon2.hash("bizpilot-timing-dummy-secret", {
      type: argon2.argon2id,
    });
  }
  return cachedDummyHash;
}

export class AuthService {
  private readonly jwtSecretKey: Uint8Array;

  constructor(
    private readonly prisma: BizPilotPrismaClient,
    private readonly env: Pick<
      AppEnv,
      | "JWT_ACCESS_SECRET"
      | "JWT_ACCESS_TTL_SECONDS"
      | "REFRESH_TOKEN_TTL_DAYS"
      | "INVITE_TOKEN_TTL_HOURS"
      | "PASSWORD_RESET_TTL_MINUTES"
      | "LOGIN_MAX_ATTEMPTS"
      | "LOGIN_LOCKOUT_MINUTES"
      | "WEB_PUBLIC_URL"
      | "EMAIL_FROM_NAME"
      | "EMAIL_FROM_ADDRESS"
    >,
    private readonly workspaceBootstrap: WorkspaceBootstrapService,
    private readonly auditLog: AuditLogService,
    private readonly emailProvider: EmailProviderAdapter,
    private readonly logger?: Logger,
  ) {
    this.jwtSecretKey = new TextEncoder().encode(env.JWT_ACCESS_SECRET);
  }

  private async dispatchAuthEmail(params: {
    emailType: "workspace_invite" | "password_reset";
    organizationId: string;
    entityId: string;
    to: string;
    subject: string;
    html: string;
    text: string;
    redactSecrets: ReadonlyArray<string | undefined>;
  }): Promise<
    { ok: true; providerMessageId: string } | { ok: false; errorMessage: string; cause: unknown }
  > {
    try {
      const result = await this.emailProvider.send({
        to: params.to,
        fromName: this.env.EMAIL_FROM_NAME,
        fromAddress: this.env.EMAIL_FROM_ADDRESS,
        subject: params.subject,
        html: params.html,
        text: params.text,
      });
      this.logger?.info(
        {
          emailType: params.emailType,
          organizationId: params.organizationId,
          entityId: params.entityId,
          providerMessageId: result.providerMessageId,
        },
        "Auth email dispatched",
      );
      return { ok: true, providerMessageId: result.providerMessageId };
    } catch (error) {
      const rawMessage = error instanceof Error ? error.message : String(error);
      const errorCode =
        error && typeof error === "object" && "code" in error && typeof error.code === "string"
          ? error.code
          : undefined;
      const sanitizedMessage = sanitizeEmailErrorText(rawMessage, params.redactSecrets, 240);
      this.logger?.error(
        {
          emailType: params.emailType,
          organizationId: params.organizationId,
          entityId: params.entityId,
          errorCode,
          errorMessage: sanitizedMessage,
        },
        "Auth email dispatch failed",
      );
      return { ok: false, errorMessage: sanitizedMessage, cause: error };
    }
  }

  async signAccessToken(user: AuthenticatedUserDto): Promise<string> {
    return new SignJWT({
      organizationId: user.organizationId,
      role: user.role,
      email: user.email,
    })
      .setProtectedHeader({ alg: "HS256" })
      .setSubject(user.id)
      .setIssuedAt()
      .setExpirationTime(`${this.env.JWT_ACCESS_TTL_SECONDS}s`)
      .sign(this.jwtSecretKey);
  }

  computeRefreshExpiresAt(now: Date): Date {
    return new Date(now.getTime() + this.env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000);
  }

  async registerWorkspace(rawInput: unknown, meta: RequestMeta = {}): Promise<AuthSessionResult> {
    const input = registerWorkspaceSchema.parse(rawInput);
    const derivedSlug =
      input.organizationSlug && input.organizationSlug.length > 0
        ? input.organizationSlug
        : slugify(input.organizationName);
    const slug = slugSchema.parse(derivedSlug);
    const email = input.email.trim();
    const normalizedEmail = normalizeEmail(email);

    const passwordHash = await argon2.hash(input.password, { type: argon2.argon2id });
    const rawRefreshToken = generateOpaqueToken();
    const refreshTokenHash = sha256Hex(rawRefreshToken);
    const now = new Date();

    try {
      const created = await this.prisma.$transaction(async (tx) => {
        const existingOrg = await tx.organization.findUnique({ where: { slug } });
        if (existingOrg) {
          throw new ConflictError("Organization slug is already taken", { slug });
        }

        const existingUser = await tx.user.findUnique({ where: { normalizedEmail } });
        if (existingUser) {
          throw new ConflictError("An account with this email already exists");
        }

        const organization = await tx.organization.create({
          data: {
            name: input.organizationName,
            slug,
            status: "ACTIVE",
          },
        });

        await this.workspaceBootstrap.bootstrap(tx, organization.id);

        const user = await tx.user.create({
          data: {
            organizationId: organization.id,
            email,
            normalizedEmail,
            passwordHash,
            fullName: input.fullName,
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
            expiresAt: this.computeRefreshExpiresAt(now),
            ipAddress: meta.ipAddress ? meta.ipAddress.slice(0, 64) : null,
            userAgent: meta.userAgent ? meta.userAgent.slice(0, 512) : null,
          },
        });

        await this.auditLog.record(tx, {
          organizationId: organization.id,
          actorId: user.id,
          actorRole: user.role,
          action: "WORKSPACE_REGISTERED",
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

      const userDto = toAuthenticatedUserDto(created.user);
      const accessToken = await this.signAccessToken(userDto);

      return {
        accessToken,
        rawRefreshToken,
        user: userDto,
        organization: {
          id: created.organization.id,
          name: created.organization.name,
          slug: created.organization.slug,
          status: created.organization.status,
        },
      };
    } catch (error) {
      if (isPrismaUniqueViolation(error, "slug")) {
        throw new ConflictError("Organization slug is already taken", { slug });
      }
      if (isPrismaUniqueViolation(error, "normalizedEmail")) {
        throw new ConflictError("An account with this email already exists");
      }
      throw error;
    }
  }

  async login(rawInput: unknown, meta: RequestMeta = {}): Promise<AuthSessionResult> {
    const input = loginSchema.parse(rawInput);
    const normalizedEmail = normalizeEmail(input.email);
    const now = new Date();

    const user = await this.prisma.user.findUnique({
      where: { normalizedEmail },
      include: { organization: true },
    });

    if (!user) {
      await argon2.verify(await getDummyArgon2Hash(), input.password).catch(() => false);
      throw new UnauthorizedError("Invalid email or password");
    }

    if (user.organization.status === "SUSPENDED") {
      throw new ForbiddenError("Organization workspace is suspended");
    }

    if (user.status === "INVITED") {
      throw new UnauthorizedError("Invitation has not been accepted yet");
    }

    if (user.status === "DEACTIVATED") {
      throw new ForbiddenError("User account has been deactivated");
    }

    if (user.lockedUntil && user.lockedUntil > now) {
      const retryAfterSeconds = Math.max(
        1,
        Math.ceil((user.lockedUntil.getTime() - now.getTime()) / 1000),
      );
      throw new RateLimitedError(
        "Account is temporarily locked due to too many failed login attempts",
        retryAfterSeconds,
      );
    }

    let passwordMatches = false;
    if (user.passwordHash !== null) {
      passwordMatches = await argon2.verify(user.passwordHash, input.password).catch(() => false);
    } else {
      await argon2.verify(await getDummyArgon2Hash(), input.password).catch(() => false);
    }

    if (!passwordMatches) {
      const failureOutcome = await this.prisma.$transaction(async (tx) => {
        const rows = await tx.$queryRaw<
          Array<{ failedLoginAttempts: number; lockedUntil: Date | null }>
        >(Prisma.sql`
          SELECT "failedLoginAttempts", "lockedUntil"
          FROM "User"
          WHERE id = ${user.id}::uuid
          FOR UPDATE
        `);
        const lockedRow = rows[0];
        if (!lockedRow) {
          return { locked: false as const, retryAfterSeconds: 0 };
        }

        const wasExpiredLock = lockedRow.lockedUntil !== null && lockedRow.lockedUntil <= now;
        const previousAttempts = wasExpiredLock ? 0 : lockedRow.failedLoginAttempts;
        const nextAttempts = previousAttempts + 1;

        if (nextAttempts >= this.env.LOGIN_MAX_ATTEMPTS) {
          const lockedUntil = new Date(now.getTime() + this.env.LOGIN_LOCKOUT_MINUTES * 60 * 1000);
          await tx.user.update({
            where: { id: user.id },
            data: { failedLoginAttempts: nextAttempts, lockedUntil },
          });
          await this.auditLog.record(tx, {
            organizationId: user.organizationId,
            actorId: user.id,
            actorRole: user.role,
            action: "LOGIN_LOCKED",
            entityType: "USER",
            entityId: user.id,
            afterJson: {
              failedLoginAttempts: nextAttempts,
              lockedUntil: lockedUntil.toISOString(),
            },
            ...meta,
          });
          return {
            locked: true as const,
            retryAfterSeconds: this.env.LOGIN_LOCKOUT_MINUTES * 60,
          };
        }

        await tx.user.update({
          where: { id: user.id },
          data: { failedLoginAttempts: nextAttempts, lockedUntil: null },
        });
        await this.auditLog.record(tx, {
          organizationId: user.organizationId,
          actorId: user.id,
          actorRole: user.role,
          action: "LOGIN_FAILED",
          entityType: "USER",
          entityId: user.id,
          afterJson: { failedLoginAttempts: nextAttempts },
          ...meta,
        });
        return { locked: false as const, retryAfterSeconds: 0 };
      });

      if (failureOutcome.locked) {
        throw new RateLimitedError(
          "Account is temporarily locked due to too many failed login attempts",
          failureOutcome.retryAfterSeconds,
        );
      }
      throw new UnauthorizedError("Invalid email or password");
    }

    const rawRefreshToken = generateOpaqueToken();
    const refreshTokenHash = sha256Hex(rawRefreshToken);

    const updatedUser = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.user.update({
        where: { id: user.id },
        data: {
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
          expiresAt: this.computeRefreshExpiresAt(now),
          ipAddress: meta.ipAddress ? meta.ipAddress.slice(0, 64) : null,
          userAgent: meta.userAgent ? meta.userAgent.slice(0, 512) : null,
        },
      });

      await this.auditLog.record(tx, {
        organizationId: user.organizationId,
        actorId: user.id,
        actorRole: user.role,
        action: "USER_LOGGED_IN",
        entityType: "USER",
        entityId: user.id,
        afterJson: { email: user.email },
        ...meta,
      });

      return updated;
    });

    const userDto = toAuthenticatedUserDto(updatedUser);
    const accessToken = await this.signAccessToken(userDto);

    return {
      accessToken,
      rawRefreshToken,
      user: userDto,
      organization: {
        id: user.organization.id,
        name: user.organization.name,
        slug: user.organization.slug,
        status: user.organization.status,
      },
    };
  }

  async refresh(
    rawRefreshToken: string | undefined,
    meta: RequestMeta = {},
  ): Promise<AuthSessionResult> {
    if (!rawRefreshToken || rawRefreshToken.trim().length === 0) {
      throw new UnauthorizedError("Refresh token is missing");
    }

    const tokenHash = sha256Hex(rawRefreshToken);
    const now = new Date();
    const newRawRefreshToken = generateOpaqueToken();
    const newTokenHash = sha256Hex(newRawRefreshToken);

    const outcome = await this.prisma.$transaction(async (tx) => {
      const locked = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
        SELECT id FROM "RefreshSession" WHERE "tokenHash" = ${tokenHash} FOR UPDATE
      `);
      const sessionId = locked[0]?.id;
      if (!sessionId) {
        return { status: "INVALID" as const };
      }

      const session = await tx.refreshSession.findUnique({
        where: { id: sessionId },
        include: { user: true, organization: true },
      });
      if (!session) {
        return { status: "INVALID" as const };
      }

      if (session.revokedAt !== null || session.replacedBySessionId !== null) {
        await tx.refreshSession.updateMany({
          where: { tokenFamilyId: session.tokenFamilyId, revokedAt: null },
          data: { revokedAt: now },
        });
        await this.auditLog.record(tx, {
          organizationId: session.organizationId,
          actorId: session.userId,
          actorRole: session.user.role,
          action: "REFRESH_TOKEN_REUSE_DETECTED",
          entityType: "REFRESH_SESSION",
          entityId: session.id,
          afterJson: {
            tokenFamilyId: session.tokenFamilyId,
            reusedSessionId: session.id,
          },
          ...meta,
        });
        return { status: "REUSE_DETECTED" as const };
      }

      if (session.expiresAt <= now) {
        await tx.refreshSession.update({
          where: { id: session.id },
          data: { revokedAt: now },
        });
        return { status: "EXPIRED" as const };
      }

      if (session.user.status !== "ACTIVE" || session.organization.status !== "ACTIVE") {
        await tx.refreshSession.updateMany({
          where: { tokenFamilyId: session.tokenFamilyId, revokedAt: null },
          data: { revokedAt: now },
        });
        return { status: "INACTIVE" as const };
      }

      const nextSession = await tx.refreshSession.create({
        data: {
          userId: session.userId,
          organizationId: session.organizationId,
          tokenFamilyId: session.tokenFamilyId,
          tokenHash: newTokenHash,
          expiresAt: this.computeRefreshExpiresAt(now),
          ipAddress: meta.ipAddress ? meta.ipAddress.slice(0, 64) : null,
          userAgent: meta.userAgent ? meta.userAgent.slice(0, 512) : null,
        },
      });

      await tx.refreshSession.update({
        where: { id: session.id },
        data: {
          revokedAt: now,
          replacedBySessionId: nextSession.id,
        },
      });

      return {
        status: "OK" as const,
        user: session.user,
        organization: session.organization,
      };
    });

    if (outcome.status === "REUSE_DETECTED") {
      throw new UnauthorizedError(
        "Refresh token reuse detected; session family revoked",
        ErrorCode.REFRESH_TOKEN_REUSED,
      );
    }
    if (outcome.status === "EXPIRED") {
      throw new UnauthorizedError("Refresh session expired", ErrorCode.TOKEN_EXPIRED);
    }
    if (outcome.status === "INVALID") {
      throw new UnauthorizedError("Invalid refresh session");
    }
    if (outcome.status === "INACTIVE") {
      throw new UnauthorizedError("Account or workspace is no longer active");
    }

    const userDto = toAuthenticatedUserDto(outcome.user);
    const accessToken = await this.signAccessToken(userDto);

    return {
      accessToken,
      rawRefreshToken: newRawRefreshToken,
      user: userDto,
      organization: {
        id: outcome.organization.id,
        name: outcome.organization.name,
        slug: outcome.organization.slug,
        status: outcome.organization.status,
      },
    };
  }

  async logout(rawRefreshToken: string | undefined, meta: RequestMeta = {}): Promise<void> {
    if (!rawRefreshToken || rawRefreshToken.trim().length === 0) {
      return;
    }

    const tokenHash = sha256Hex(rawRefreshToken);
    const now = new Date();

    await this.prisma.$transaction(async (tx) => {
      const session = await tx.refreshSession.findUnique({
        where: { tokenHash },
        include: { user: true },
      });
      if (!session) {
        return;
      }

      await tx.refreshSession.updateMany({
        where: { tokenFamilyId: session.tokenFamilyId, revokedAt: null },
        data: { revokedAt: now },
      });

      await this.auditLog.record(tx, {
        organizationId: session.organizationId,
        actorId: session.userId,
        actorRole: session.user.role,
        action: "USER_LOGGED_OUT",
        entityType: "REFRESH_SESSION",
        entityId: session.id,
        afterJson: { tokenFamilyId: session.tokenFamilyId },
        ...meta,
      });
    });
  }

  async inviteUser(
    actor: AuthContext,
    rawInput: unknown,
    meta: RequestMeta = {},
  ): Promise<InvitationDispatchResult> {
    assertPermission(actor.role, Permission.USERS_MANAGE);
    const input = inviteUserSchema.parse(rawInput);
    const email = input.email.trim();
    const normalizedEmail = normalizeEmail(email);
    const now = new Date();
    const rawInviteToken = generateOpaqueToken();
    const tokenHash = sha256Hex(rawInviteToken);
    const expiresAt = new Date(now.getTime() + this.env.INVITE_TOKEN_TTL_HOURS * 60 * 60 * 1000);

    const { invitation, inviterName, organizationName } = await this.prisma.$transaction(
      async (tx) => {
        const [org, inviter] = await Promise.all([
          tx.organization.findUnique({ where: { id: actor.organizationId } }),
          tx.user.findUnique({ where: { id: actor.userId } }),
        ]);

        if (!org || org.status !== "ACTIVE") {
          throw new ForbiddenError("Organization workspace is not active");
        }
        if (!inviter || inviter.organizationId !== actor.organizationId) {
          throw new UnauthorizedError("Inviting user not found");
        }

        const existingUser = await tx.user.findUnique({ where: { normalizedEmail } });
        if (existingUser) {
          throw new ConflictError("A user with this email already exists");
        }

        const activePendingInvite = await tx.invitation.findFirst({
          where: {
            organizationId: actor.organizationId,
            normalizedEmail,
            acceptedAt: null,
            revokedAt: null,
            expiresAt: { gt: now },
          },
        });
        if (activePendingInvite) {
          throw new ConflictError("An active pending invitation already exists for this email");
        }

        const createdInvite = await tx.invitation.create({
          data: {
            organizationId: actor.organizationId,
            email,
            normalizedEmail,
            role: input.role,
            tokenHash,
            invitedById: actor.userId,
            expiresAt,
          },
        });

        await this.auditLog.record(tx, {
          organizationId: actor.organizationId,
          actorId: actor.userId,
          actorRole: actor.role,
          action: "USER_INVITED",
          entityType: "INVITATION",
          entityId: createdInvite.id,
          afterJson: {
            email: createdInvite.email,
            role: createdInvite.role,
            expiresAt: createdInvite.expiresAt.toISOString(),
          },
          ...meta,
        });

        return {
          invitation: createdInvite,
          inviterName: inviter.fullName,
          organizationName: org.name,
        };
      },
    );

    const inviteUrl = `${this.env.WEB_PUBLIC_URL.replace(/\/$/, "")}/accept-invite?token=${encodeURIComponent(rawInviteToken)}`;
    const emailPayload = buildWorkspaceInviteEmail({
      organizationName,
      inviterName,
      role: invitation.role,
      inviteUrl,
      expiresHours: this.env.INVITE_TOKEN_TTL_HOURS,
    });

    const dispatch = await this.dispatchAuthEmail({
      emailType: "workspace_invite",
      organizationId: actor.organizationId,
      entityId: invitation.id,
      to: invitation.email,
      subject: emailPayload.subject,
      html: emailPayload.html,
      text: emailPayload.text,
      redactSecrets: [rawInviteToken, inviteUrl],
    });

    return {
      ...invitation,
      emailSent: dispatch.ok,
      emailError: dispatch.ok ? null : dispatch.errorMessage,
      inviteUrl,
    };
  }

  async resendInvitation(
    actor: AuthContext,
    invitationId: string,
    meta: RequestMeta = {},
  ): Promise<InvitationDispatchResult> {
    assertPermission(actor.role, Permission.USERS_MANAGE);
    const now = new Date();
    const rawInviteToken = generateOpaqueToken();
    const tokenHash = sha256Hex(rawInviteToken);
    const expiresAt = new Date(now.getTime() + this.env.INVITE_TOKEN_TTL_HOURS * 60 * 60 * 1000);

    const { invitation, inviterName, organizationName } = await this.prisma.$transaction(
      async (tx) => {
        const lockedRows = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
          SELECT id FROM "Invitation"
          WHERE id = ${invitationId}::uuid AND "organizationId" = ${actor.organizationId}::uuid
          FOR UPDATE
        `);
        if (!lockedRows[0]) {
          throw new NotFoundError("Invitation not found", { invitationId });
        }

        const [org, inviter, existingInvite] = await Promise.all([
          tx.organization.findUnique({ where: { id: actor.organizationId } }),
          tx.user.findUnique({ where: { id: actor.userId } }),
          tx.invitation.findUnique({ where: { id: invitationId } }),
        ]);

        if (!org || org.status !== "ACTIVE") {
          throw new ForbiddenError("Organization workspace is not active");
        }
        if (!inviter || inviter.organizationId !== actor.organizationId) {
          throw new UnauthorizedError("Inviting user not found");
        }
        if (!existingInvite || existingInvite.organizationId !== actor.organizationId) {
          throw new NotFoundError("Invitation not found", { invitationId });
        }
        if (existingInvite.acceptedAt !== null) {
          throw new ConflictError("Invitation has already been accepted");
        }
        if (existingInvite.revokedAt !== null) {
          throw new ConflictError("Invitation has already been revoked");
        }

        const existingUser = await tx.user.findUnique({
          where: { normalizedEmail: existingInvite.normalizedEmail },
        });
        if (existingUser) {
          throw new ConflictError("A user with this email already exists");
        }

        const updatedInvite = await tx.invitation.update({
          where: { id: existingInvite.id },
          data: {
            tokenHash,
            expiresAt,
          },
        });

        await this.auditLog.record(tx, {
          organizationId: actor.organizationId,
          actorId: actor.userId,
          actorRole: actor.role,
          action: "INVITATION_RESENT",
          entityType: "INVITATION",
          entityId: updatedInvite.id,
          afterJson: {
            email: updatedInvite.email,
            role: updatedInvite.role,
            expiresAt: updatedInvite.expiresAt.toISOString(),
          },
          ...meta,
        });

        return {
          invitation: updatedInvite,
          inviterName: inviter.fullName,
          organizationName: org.name,
        };
      },
    );

    const inviteUrl = `${this.env.WEB_PUBLIC_URL.replace(/\/$/, "")}/accept-invite?token=${encodeURIComponent(rawInviteToken)}`;
    const emailPayload = buildWorkspaceInviteEmail({
      organizationName,
      inviterName,
      role: invitation.role,
      inviteUrl,
      expiresHours: this.env.INVITE_TOKEN_TTL_HOURS,
    });

    const dispatch = await this.dispatchAuthEmail({
      emailType: "workspace_invite",
      organizationId: actor.organizationId,
      entityId: invitation.id,
      to: invitation.email,
      subject: emailPayload.subject,
      html: emailPayload.html,
      text: emailPayload.text,
      redactSecrets: [rawInviteToken, inviteUrl],
    });

    return {
      ...invitation,
      emailSent: dispatch.ok,
      emailError: dispatch.ok ? null : dispatch.errorMessage,
      inviteUrl,
    };
  }

  async revokeInvitation(
    actor: AuthContext,
    invitationId: string,
    meta: RequestMeta = {},
  ): Promise<Invitation> {
    assertPermission(actor.role, Permission.USERS_MANAGE);
    const now = new Date();

    return this.prisma.$transaction(async (tx) => {
      const invitation = await tx.invitation.findFirst({
        where: {
          id: invitationId,
          organizationId: actor.organizationId,
        },
      });
      if (!invitation) {
        throw new NotFoundError("Invitation not found", { invitationId });
      }
      if (invitation.acceptedAt !== null) {
        throw new ConflictError("Invitation has already been accepted");
      }
      if (invitation.revokedAt !== null) {
        throw new ConflictError("Invitation has already been revoked");
      }

      const revoked = await tx.invitation.update({
        where: { id: invitation.id },
        data: { revokedAt: now },
      });

      await this.auditLog.record(tx, {
        organizationId: actor.organizationId,
        actorId: actor.userId,
        actorRole: actor.role,
        action: "INVITATION_REVOKED",
        entityType: "INVITATION",
        entityId: invitation.id,
        beforeJson: { email: invitation.email, role: invitation.role, revokedAt: null },
        afterJson: { email: invitation.email, role: invitation.role, revokedAt: now.toISOString() },
        ...meta,
      });

      return revoked;
    });
  }

  async acceptInvite(rawInput: unknown, meta: RequestMeta = {}): Promise<AuthSessionResult> {
    const input = acceptInviteSchema.parse(rawInput);
    const tokenHash = sha256Hex(input.token);
    const passwordHash = await argon2.hash(input.password, { type: argon2.argon2id });
    const rawRefreshToken = generateOpaqueToken();
    const refreshTokenHash = sha256Hex(rawRefreshToken);
    const now = new Date();

    try {
      const outcome = await this.prisma.$transaction(async (tx) => {
        const lockedRows = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
          SELECT id FROM "Invitation" WHERE "tokenHash" = ${tokenHash} FOR UPDATE
        `);
        const lockedId = lockedRows[0]?.id;
        if (!lockedId) {
          throw new BadRequestError("Invalid or expired invitation token");
        }

        const invitation = await tx.invitation.findUnique({
          where: { id: lockedId },
          include: { organization: true },
        });
        if (!invitation) {
          throw new BadRequestError("Invalid or expired invitation token");
        }
        if (invitation.revokedAt !== null) {
          throw new ConflictError("Invitation has been revoked");
        }
        if (invitation.acceptedAt !== null) {
          throw new ConflictError("Invitation has already been accepted");
        }
        if (invitation.expiresAt <= now) {
          throw new BadRequestError("Invitation has expired");
        }
        if (invitation.organization.status !== "ACTIVE") {
          throw new ForbiddenError("Organization workspace is suspended");
        }

        const existingUser = await tx.user.findUnique({
          where: { normalizedEmail: invitation.normalizedEmail },
        });

        let activatedUser: User;
        if (existingUser) {
          if (
            existingUser.organizationId !== invitation.organizationId ||
            existingUser.status !== "INVITED"
          ) {
            throw new ConflictError("An account with this email already exists");
          }
          activatedUser = await tx.user.update({
            where: { id: existingUser.id },
            data: {
              fullName: input.fullName,
              passwordHash,
              role: invitation.role,
              status: "ACTIVE",
              lastLoginAt: now,
            },
          });
        } else {
          activatedUser = await tx.user.create({
            data: {
              organizationId: invitation.organizationId,
              email: invitation.email,
              normalizedEmail: invitation.normalizedEmail,
              passwordHash,
              fullName: input.fullName,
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
            expiresAt: this.computeRefreshExpiresAt(now),
            ipAddress: meta.ipAddress ? meta.ipAddress.slice(0, 64) : null,
            userAgent: meta.userAgent ? meta.userAgent.slice(0, 512) : null,
          },
        });

        await this.auditLog.record(tx, {
          organizationId: invitation.organizationId,
          actorId: activatedUser.id,
          actorRole: activatedUser.role,
          action: "INVITATION_ACCEPTED",
          entityType: "USER",
          entityId: activatedUser.id,
          afterJson: {
            email: activatedUser.email,
            fullName: activatedUser.fullName,
            role: activatedUser.role,
            invitationId: invitation.id,
          },
          ...meta,
        });

        return {
          user: activatedUser,
          organization: invitation.organization,
        };
      });

      const userDto = toAuthenticatedUserDto(outcome.user);
      const accessToken = await this.signAccessToken(userDto);

      return {
        accessToken,
        rawRefreshToken,
        user: userDto,
        organization: {
          id: outcome.organization.id,
          name: outcome.organization.name,
          slug: outcome.organization.slug,
          status: outcome.organization.status,
        },
      };
    } catch (error) {
      if (isPrismaUniqueViolation(error, "normalizedEmail")) {
        throw new ConflictError("An account with this email already exists");
      }
      throw error;
    }
  }

  async forgotPassword(
    rawInput: unknown,
    meta: RequestMeta = {},
  ): Promise<{ ok: true; message: string }> {
    const input = forgotPasswordSchema.parse(rawInput);
    const normalizedEmail = normalizeEmail(input.email);
    const neutralResponse = {
      ok: true as const,
      message: "If an account exists for that email, password reset instructions have been sent.",
    };

    const user = await this.prisma.user.findUnique({
      where: { normalizedEmail },
      include: { organization: true },
    });

    if (!user || user.status !== "ACTIVE" || user.organization.status !== "ACTIVE") {
      return neutralResponse;
    }

    const rawResetToken = generateOpaqueToken();
    const tokenHash = sha256Hex(rawResetToken);
    const now = new Date();
    const expiresAt = new Date(now.getTime() + this.env.PASSWORD_RESET_TTL_MINUTES * 60 * 1000);

    await this.prisma.$transaction(async (tx) => {
      await tx.passwordResetToken.updateMany({
        where: { userId: user.id, usedAt: null },
        data: { usedAt: now },
      });

      await tx.passwordResetToken.create({
        data: {
          userId: user.id,
          tokenHash,
          expiresAt,
        },
      });

      await this.auditLog.record(tx, {
        organizationId: user.organizationId,
        actorId: user.id,
        actorRole: user.role,
        action: "PASSWORD_RESET_REQUESTED",
        entityType: "USER",
        entityId: user.id,
        afterJson: { email: user.email },
        ...meta,
      });
    });

    const resetUrl = `${this.env.WEB_PUBLIC_URL.replace(/\/$/, "")}/reset-password?token=${encodeURIComponent(rawResetToken)}`;
    const emailPayload = buildPasswordResetEmail({
      fullName: user.fullName,
      resetUrl,
      expiresMinutes: this.env.PASSWORD_RESET_TTL_MINUTES,
    });

    const dispatch = await this.dispatchAuthEmail({
      emailType: "password_reset",
      organizationId: user.organizationId,
      entityId: user.id,
      to: user.email,
      subject: emailPayload.subject,
      html: emailPayload.html,
      text: emailPayload.text,
      redactSecrets: [rawResetToken, resetUrl],
    });
    if (!dispatch.ok) {
      throw new ExternalServiceError(
        "Unable to dispatch password reset email",
        undefined,
        dispatch.cause,
      );
    }

    return neutralResponse;
  }

  async resetPassword(rawInput: unknown, meta: RequestMeta = {}): Promise<{ ok: true }> {
    const input = resetPasswordSchema.parse(rawInput);
    const tokenHash = sha256Hex(input.token);
    const newPasswordHash = await argon2.hash(input.newPassword, { type: argon2.argon2id });
    const now = new Date();

    await this.prisma.$transaction(async (tx) => {
      const locked = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
        SELECT id FROM "PasswordResetToken" WHERE "tokenHash" = ${tokenHash} FOR UPDATE
      `);
      const resetId = locked[0]?.id;
      if (!resetId) {
        throw new BadRequestError("Invalid or expired password reset token");
      }

      const resetRecord = await tx.passwordResetToken.findUnique({
        where: { id: resetId },
        include: {
          user: {
            include: { organization: true },
          },
        },
      });
      if (!resetRecord || resetRecord.usedAt !== null || resetRecord.expiresAt <= now) {
        throw new BadRequestError("Invalid or expired password reset token");
      }

      if (
        resetRecord.user.status !== "ACTIVE" ||
        resetRecord.user.organization.status !== "ACTIVE"
      ) {
        throw new ForbiddenError("Account or organization is not active");
      }

      await tx.user.update({
        where: { id: resetRecord.userId },
        data: {
          passwordHash: newPasswordHash,
          failedLoginAttempts: 0,
          lockedUntil: null,
        },
      });

      await tx.passwordResetToken.update({
        where: { id: resetRecord.id },
        data: { usedAt: now },
      });

      await tx.refreshSession.updateMany({
        where: { userId: resetRecord.userId, revokedAt: null },
        data: { revokedAt: now },
      });

      await this.auditLog.record(tx, {
        organizationId: resetRecord.user.organizationId,
        actorId: resetRecord.userId,
        actorRole: resetRecord.user.role,
        action: "PASSWORD_RESET_COMPLETED",
        entityType: "USER",
        entityId: resetRecord.userId,
        afterJson: { email: resetRecord.user.email },
        ...meta,
      });
    });

    return { ok: true };
  }
}
