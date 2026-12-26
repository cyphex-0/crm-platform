import { ExternalServiceError } from "@bizpilot/shared";
import type { BizPilotPrismaClient, Invitation } from "@bizpilot/database";
import nodemailer from "nodemailer";
import type { Logger } from "pino";
import { afterEach, describe, expect, it, vi } from "vitest";
import { parseEnv } from "../config/env.js";
import { BrevoEmailAdapter } from "../infrastructure/email/brevo.adapter.js";
import { createEmailProvider } from "../infrastructure/email/email.factory.js";
import type { EmailProviderAdapter } from "../infrastructure/email/email.interface.js";
import { NodemailerEmailAdapter } from "../infrastructure/email/nodemailer.adapter.js";
import type { AuditLogService } from "../modules/audit-recycle/audit-log.service.js";
import { AuthService, sha256Hex } from "../modules/auth/auth.service.js";
import type { WorkspaceBootstrapService } from "../modules/organizations/workspace-bootstrap.service.js";

function createMockLogger() {
  return {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    debug: vi.fn(),
    trace: vi.fn(),
    fatal: vi.fn(),
  } as unknown as Logger & {
    info: ReturnType<typeof vi.fn>;
    warn: ReturnType<typeof vi.fn>;
    error: ReturnType<typeof vi.fn>;
  };
}

function buildBaseEnv(overrides: Record<string, string | undefined> = {}): NodeJS.ProcessEnv {
  return {
    NODE_ENV: "test",
    API_PUBLIC_URL: "https://api.example.com",
    WEB_PUBLIC_URL: "https://crm.example.com///",
    CORS_ALLOWED_ORIGINS: "https://crm.example.com",
    DATABASE_URL: "postgresql://user:pass@localhost:5432/bizpilot",
    JWT_ACCESS_SECRET: "a".repeat(32),
    JWT_REFRESH_SECRET: "b".repeat(32),
    WEBHOOK_ENCRYPTION_KEY: "0".repeat(64),
    S3_ENDPOINT: "https://s3.example.com",
    S3_REGION: "us-east-1",
    S3_BUCKET: "bizpilot-test",
    S3_ACCESS_KEY_ID: "access-key",
    S3_SECRET_ACCESS_KEY: "secret-key",
    EMAIL_FROM_NAME: "BizPilot CRM",
    EMAIL_FROM_ADDRESS: "invites@bizpilot.example",
    METRICS_BEARER_TOKEN: "m".repeat(16),
    ...overrides,
  };
}

describe("Email config & factory", () => {
  it("requires BREVO_API_KEY when EMAIL_PROVIDER=brevo and instantiates BrevoEmailAdapter", () => {
    expect(() =>
      parseEnv(buildBaseEnv({ EMAIL_PROVIDER: "brevo", BREVO_API_KEY: undefined })),
    ).toThrow(/BREVO_API_KEY/);

    const env = parseEnv(
      buildBaseEnv({ EMAIL_PROVIDER: "brevo", BREVO_API_KEY: "test-brevo-key-secret" }),
    );
    expect(env.EMAIL_PROVIDER).toBe("brevo");
    expect(createEmailProvider(env)).toBeInstanceOf(BrevoEmailAdapter);
  });

  it("preserves smtp and resend provider factory selection", () => {
    const smtpEnv = parseEnv(
      buildBaseEnv({
        EMAIL_PROVIDER: "smtp",
        SMTP_HOST: "smtp-relay.brevo.com",
        SMTP_PORT: "587",
        SMTP_SECURE: "false",
      }),
    );
    expect(createEmailProvider(smtpEnv)).toBeInstanceOf(NodemailerEmailAdapter);

    const resendEnv = parseEnv(
      buildBaseEnv({
        EMAIL_PROVIDER: "resend",
        RESEND_API_KEY: "re_test_key",
      }),
    );
    expect(createEmailProvider(resendEnv)).toBeDefined();
  });
});

describe("BrevoEmailAdapter", () => {
  it("posts HTTPS v3 payload with api-key header and logs messageId without leaking secret", async () => {
    const logger = createMockLogger();
    const apiKey = "test-brevo-key-value-123";
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify({ messageId: "<brevo-msg-1@example.com>" }), {
        status: 201,
        headers: { "content-type": "application/json" },
      }),
    );

    const adapter = new BrevoEmailAdapter(apiKey, logger, fetchMock);
    const result = await adapter.send({
      to: "rep@company.com",
      fromName: "BizPilot CRM",
      fromAddress: "invites@bizpilot.example",
      replyTo: "admin@company.com",
      subject: "Invite",
      html: "<p>Hello</p>",
      text: "Hello",
      headers: { "X-Test": "1" },
    });

    expect(result).toEqual({ providerMessageId: "<brevo-msg-1@example.com>" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe("https://api.brevo.com/v3/smtp/email");
    expect(init?.method).toBe("POST");
    expect(init?.signal).toBeDefined();
    expect(init?.headers).toMatchObject({
      accept: "application/json",
      "content-type": "application/json",
      "api-key": apiKey,
    });
    expect(JSON.parse(String(init?.body))).toEqual({
      sender: { name: "BizPilot CRM", email: "invites@bizpilot.example" },
      to: [{ email: "rep@company.com" }],
      replyTo: { email: "admin@company.com" },
      subject: "Invite",
      htmlContent: "<p>Hello</p>",
      textContent: "Hello",
      headers: { "X-Test": "1" },
    });
    expect(JSON.stringify(logger.info.mock.calls)).not.toContain(apiKey);
    expect(logger.info).toHaveBeenCalledWith(
      expect.objectContaining({
        provider: "brevo",
        statusCode: 201,
        providerMessageId: "<brevo-msg-1@example.com>",
      }),
      expect.any(String),
    );
  });

  it("throws ExternalServiceError and redacts api-key on HTTP error, missing messageId, and network error", async () => {
    const logger = createMockLogger();
    const apiKey = "test-brevo-key-leak-guard-999";

    const rejectFetch = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify({ code: "unauthorized", message: `Bad key ${apiKey}` }), {
        status: 401,
      }),
    );
    const adapter = new BrevoEmailAdapter(apiKey, logger, rejectFetch);
    await expect(
      adapter.send({
        to: "rep@company.com",
        fromName: "BizPilot",
        fromAddress: "invites@bizpilot.example",
        subject: "Invite",
        html: "<p>Hi</p>",
      }),
    ).rejects.toThrow(ExternalServiceError);
    expect(JSON.stringify(logger.error.mock.calls)).not.toContain(apiKey);
    expect(JSON.stringify(logger.error.mock.calls)).toContain("[REDACTED]");

    const missingIdFetch = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response(JSON.stringify({}), { status: 201 }));
    const missingIdAdapter = new BrevoEmailAdapter(apiKey, logger, missingIdFetch);
    await expect(
      missingIdAdapter.send({
        to: "rep@company.com",
        fromName: "BizPilot",
        fromAddress: "invites@bizpilot.example",
        subject: "Invite",
        html: "<p>Hi</p>",
      }),
    ).rejects.toThrow(/message identifier/);

    const timeoutFetch = vi
      .fn<typeof fetch>()
      .mockRejectedValue(new Error(`Timeout using ${apiKey}`));
    const timeoutAdapter = new BrevoEmailAdapter(apiKey, logger, timeoutFetch);
    await expect(
      timeoutAdapter.send({
        to: "rep@company.com",
        fromName: "BizPilot",
        fromAddress: "invites@bizpilot.example",
        subject: "Invite",
        html: "<p>Hi</p>",
      }),
    ).rejects.toThrow(/\[REDACTED\]/);
  });
});

describe("NodemailerEmailAdapter", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("configures explicit SMTP timeouts, rejects rejected recipients, and redacts credentials on error", async () => {
    const logger = createMockLogger();
    const sendMail = vi.fn();
    const createTransportSpy = vi.spyOn(nodemailer, "createTransport").mockReturnValue({
      sendMail,
    } as unknown as ReturnType<typeof nodemailer.createTransport>);

    const smtpPass = "test-smtp-pass-value";
    const smtpUser = "123456@smtp-brevo.com";
    const adapter = new NodemailerEmailAdapter(
      {
        SMTP_HOST: "smtp-relay.brevo.com",
        SMTP_PORT: 587,
        SMTP_SECURE: false,
        SMTP_USER: smtpUser,
        SMTP_PASS: smtpPass,
      },
      logger,
    );

    expect(createTransportSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        host: "smtp-relay.brevo.com",
        port: 587,
        secure: false,
        connectionTimeout: 10_000,
        greetingTimeout: 10_000,
        socketTimeout: 15_000,
      }),
    );

    sendMail.mockResolvedValueOnce({
      messageId: "<smtp-1@brevo>",
      accepted: ["rep@company.com"],
      rejected: [],
      response: "250 OK",
    });
    const ok = await adapter.send({
      to: "rep@company.com",
      fromName: "BizPilot CRM",
      fromAddress: "invites@bizpilot.example",
      subject: "Invite",
      html: "<p>Hi</p>",
      text: "Hi",
    });
    expect(ok.providerMessageId).toBe("<smtp-1@brevo>");

    sendMail.mockResolvedValueOnce({
      messageId: "<smtp-2@brevo>",
      accepted: [],
      rejected: ["bad@company.com"],
      response: "550 Rejected",
    });
    await expect(
      adapter.send({
        to: "bad@company.com",
        fromName: "BizPilot CRM",
        fromAddress: "invites@bizpilot.example",
        subject: "Invite",
        html: "<p>Hi</p>",
      }),
    ).rejects.toThrow(ExternalServiceError);

    sendMail.mockRejectedValueOnce(
      Object.assign(new Error(`535 auth failed for ${smtpUser} with ${smtpPass}`), {
        code: "EAUTH",
        responseCode: 535,
        command: "AUTH LOGIN",
        response: `535 Invalid credentials ${smtpPass}`,
      }),
    );
    await expect(
      adapter.send({
        to: "rep@company.com",
        fromName: "BizPilot CRM",
        fromAddress: "invites@bizpilot.example",
        subject: "Invite",
        html: "<p>Hi</p>",
      }),
    ).rejects.toThrow(/EAUTH/);

    const serializedLogs = JSON.stringify(logger.error.mock.calls);
    expect(serializedLogs).not.toContain(smtpPass);
    expect(serializedLogs).not.toContain(smtpUser);
    expect(serializedLogs).toContain("[REDACTED]");
  });
});

describe("AuthService invite & password reset email dispatch", () => {
  const actor = {
    userId: "11111111-1111-4111-8111-111111111111",
    organizationId: "22222222-2222-4222-8222-222222222222",
    role: "ADMIN" as const,
    email: "admin@company.com",
  };

  function createAuthHarness(emailSend: EmailProviderAdapter["send"]) {
    const invitations = new Map<string, Invitation>();
    const auditRecords: Array<Record<string, unknown>> = [];
    const emailOutboxEnqueue = vi.fn();
    const logger = createMockLogger();

    const tx = {
      $queryRaw: vi.fn(async () => [{ id: "33333333-3333-4333-8333-333333333333" }]),
      organization: {
        findUnique: vi.fn(async () => ({
          id: actor.organizationId,
          name: "Acme Corp",
          status: "ACTIVE",
        })),
      },
      user: {
        findUnique: vi.fn(async (args: { where: { id?: string; normalizedEmail?: string } }) => {
          if (args.where.id === actor.userId) {
            return {
              id: actor.userId,
              organizationId: actor.organizationId,
              email: actor.email,
              fullName: "Admin User",
              role: "ADMIN",
              status: "ACTIVE",
              organization: { id: actor.organizationId, name: "Acme Corp", status: "ACTIVE" },
            };
          }
          if (args.where.normalizedEmail === "active@company.com") {
            return {
              id: "44444444-4444-4444-8444-444444444444",
              organizationId: actor.organizationId,
              email: "active@company.com",
              fullName: "Active User",
              role: "REP",
              status: "ACTIVE",
              organization: { id: actor.organizationId, name: "Acme Corp", status: "ACTIVE" },
            };
          }
          return null;
        }),
      },
      invitation: {
        findFirst: vi.fn(async () => null),
        findUnique: vi.fn(
          async (args: { where: { id: string } }) => invitations.get(args.where.id) ?? null,
        ),
        create: vi.fn(
          async (args: {
            data: Omit<Invitation, "id" | "acceptedAt" | "revokedAt" | "createdAt">;
          }) => {
            const row: Invitation = {
              id: "33333333-3333-4333-8333-333333333333",
              acceptedAt: null,
              revokedAt: null,
              createdAt: new Date(),
              ...args.data,
            };
            invitations.set(row.id, row);
            return row;
          },
        ),
        update: vi.fn(async (args: { where: { id: string }; data: Partial<Invitation> }) => {
          const current = invitations.get(args.where.id)!;
          const next = { ...current, ...args.data };
          invitations.set(args.where.id, next);
          return next;
        }),
      },
      passwordResetToken: {
        updateMany: vi.fn(async () => ({ count: 0 })),
        create: vi.fn(async (args: { data: Record<string, unknown> }) => args.data),
      },
      emailOutbox: {
        create: emailOutboxEnqueue,
      },
    };

    const prisma = {
      $transaction: vi.fn(async (cb: (client: typeof tx) => Promise<unknown>) => cb(tx)),
      user: tx.user,
    } as unknown as BizPilotPrismaClient;

    const auditLog = {
      record: vi.fn(async (_tx: unknown, payload: Record<string, unknown>) => {
        auditRecords.push(payload);
      }),
    } as unknown as AuditLogService;

    const env = parseEnv(
      buildBaseEnv({
        EMAIL_PROVIDER: "brevo",
        BREVO_API_KEY: "test-brevo-key-auth",
      }),
    );

    const authService = new AuthService(
      prisma,
      env,
      {} as WorkspaceBootstrapService,
      auditLog,
      { send: emailSend },
      logger,
    );

    return { authService, invitations, auditRecords, emailOutboxEnqueue, logger };
  }

  it("dispatches inviteUser directly post-commit with clean WEB_PUBLIC_URL and strict token hygiene", async () => {
    const sendSpy = vi.fn<EmailProviderAdapter["send"]>().mockResolvedValue({
      providerMessageId: "<msg-ok>",
    });
    const { authService, invitations, auditRecords, emailOutboxEnqueue, logger } =
      createAuthHarness(sendSpy);

    const result = await authService.inviteUser(actor, {
      email: "newrep@company.com",
      role: "REP",
    });

    expect(result.emailSent).toBe(true);
    expect(result.emailError).toBeNull();
    expect(result.inviteUrl).toMatch(/^https:\/\/crm\.example\.com\/accept-invite\?token=/);
    expect(result.inviteUrl).not.toContain("//accept-invite");
    expect(emailOutboxEnqueue).not.toHaveBeenCalled();

    const rawToken = decodeURIComponent(new URL(result.inviteUrl!).searchParams.get("token")!);
    const stored = invitations.get(result.id)!;
    expect(stored.tokenHash).toBe(sha256Hex(rawToken));
    expect(JSON.stringify(stored)).not.toContain(rawToken);
    expect(JSON.stringify(auditRecords)).not.toContain(rawToken);
    expect(JSON.stringify(auditRecords)).not.toContain(result.inviteUrl!);
    expect(JSON.stringify(logger.info.mock.calls)).not.toContain(rawToken);
    expect(JSON.stringify(logger.info.mock.calls)).not.toContain(result.inviteUrl!);
  });

  it("returns saved invite with emailSent=false and ephemeral inviteUrl when provider fails, redacting tokens", async () => {
    const sendSpy = vi.fn<EmailProviderAdapter["send"]>().mockImplementation(async (input) => {
      const leakedUrl = input.text?.match(/https:\/\/[^\s]+/)?.[0] ?? "";
      throw new ExternalServiceError(`SMTP ETIMEDOUT for ${leakedUrl}`);
    });
    const { authService, auditRecords, logger } = createAuthHarness(sendSpy);

    const result = await authService.inviteUser(actor, {
      email: "failed@company.com",
      role: "REP",
    });

    expect(result.emailSent).toBe(false);
    expect(result.emailError).toContain("ETIMEDOUT");
    expect(result.inviteUrl).toMatch(/^https:\/\/crm\.example\.com\/accept-invite\?token=/);

    const rawToken = decodeURIComponent(new URL(result.inviteUrl!).searchParams.get("token")!);
    expect(result.emailError).not.toContain(rawToken);
    expect(result.emailError).not.toContain(result.inviteUrl!);
    expect(JSON.stringify(logger.error.mock.calls)).not.toContain(rawToken);
    expect(JSON.stringify(logger.error.mock.calls)).not.toContain(result.inviteUrl!);
    expect(JSON.stringify(auditRecords)).not.toContain(rawToken);
  });

  it("rotates tokenHash on resendInvitation and logs INVITATION_RESENT without raw token", async () => {
    const sendSpy = vi.fn<EmailProviderAdapter["send"]>().mockResolvedValue({
      providerMessageId: "<msg-resend>",
    });
    const { authService, invitations, auditRecords, logger } = createAuthHarness(sendSpy);

    const first = await authService.inviteUser(actor, {
      email: "resend@company.com",
      role: "MANAGER",
    });
    const firstHash = invitations.get(first.id)!.tokenHash;

    const resent = await authService.resendInvitation(actor, first.id);
    const secondHash = invitations.get(first.id)!.tokenHash;

    expect(resent.emailSent).toBe(true);
    expect(secondHash).not.toBe(firstHash);
    expect(resent.inviteUrl).not.toBe(first.inviteUrl);
    expect(auditRecords.some((r) => r.action === "INVITATION_RESENT")).toBe(true);

    const secondToken = decodeURIComponent(new URL(resent.inviteUrl!).searchParams.get("token")!);
    expect(JSON.stringify(auditRecords)).not.toContain(secondToken);
    expect(JSON.stringify(logger.info.mock.calls)).not.toContain(secondToken);
  });

  it("keeps forgotPassword throwing ExternalServiceError while emitting structured redacted logs", async () => {
    const sendSpy = vi
      .fn<EmailProviderAdapter["send"]>()
      .mockRejectedValue(new ExternalServiceError("Provider unreachable"));
    const { authService, logger } = createAuthHarness(sendSpy);

    await expect(authService.forgotPassword({ email: "active@company.com" })).rejects.toThrow(
      /Unable to dispatch password reset email/,
    );
    expect(logger.error).toHaveBeenCalledWith(
      expect.objectContaining({
        emailType: "password_reset",
        organizationId: actor.organizationId,
      }),
      expect.any(String),
    );
  });
});
