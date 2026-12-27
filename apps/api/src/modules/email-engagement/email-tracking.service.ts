import { randomBytes } from "node:crypto";
import {
  Permission,
  assertPermission,
  escapeHtml,
  isSafeHttpUrl,
  type AiSummaryEntityType,
} from "@bizpilot/shared";
import type { BizPilotPrismaClient, Prisma } from "@bizpilot/database";
import type { AuthContext } from "../../types/express.d.js";
import type { NotificationDto } from "../notifications/notification.interface.js";
import type { NotificationService } from "../notifications/notification.service.js";
import type { LeadScoringService } from "../scoring-risk/lead-scoring.service.js";

/**
 * Valid 43-byte transparent GIF89a image buffer for open-tracking pixels.
 */
export const TRACKING_PIXEL_GIF = Buffer.from(
  "R0lGODlhAQABAIAAAP///wAAACH5BAEAAAAALAAAAAABAAEAAAICRAEAOw==",
  "base64",
);

const TOKEN_FORMAT_PATTERN = /^[A-Za-z0-9_-]{16,64}$/;
const BOT_PREFETCH_WINDOW_MS = 10_000;
const NOTIFICATION_COOLDOWN_MS = 15 * 60_000;
const SCANNER_UA_PATTERN =
  /googleimageproxy|yahoomailproxy|safelinks|mimecast|barracuda|proofpoint|symantec|forcepoint|fortimail|headlesschrome|phantomjs|bot\b|crawler|spider|scanner|preview|fetch/i;

export function generateTrackingToken(): string {
  return randomBytes(24).toString("base64url");
}

export function isValidTrackingTokenFormat(token: string): boolean {
  return TOKEN_FORMAT_PATTERN.test(token);
}

export function isSuspectedBotOpen(sentAt: Date, now: Date, userAgent?: string | null): boolean {
  if (now.getTime() - sentAt.getTime() < BOT_PREFETCH_WINDOW_MS) {
    return true;
  }
  if (userAgent && SCANNER_UA_PATTERN.test(userAgent)) {
    return true;
  }
  return false;
}

function unescapeHrefEntities(rawHref: string): string {
  return rawHref.replaceAll("&amp;", "&").trim();
}

function isEmailAlertEnabled(prefs: unknown): boolean {
  if (!prefs || typeof prefs !== "object" || Array.isArray(prefs)) {
    return true;
  }
  const record = prefs as Record<string, unknown>;
  if (record.emailEngagement === false || record.inApp === false) {
    return false;
  }
  const channels = record.channels;
  if (channels && typeof channels === "object" && !Array.isArray(channels)) {
    if ((channels as Record<string, unknown>).inApp === false) {
      return false;
    }
  }
  return true;
}

export interface CreateTrackedEmailMessageInput {
  organizationId: string;
  senderId: string;
  dealId?: string | null;
  contactId?: string | null;
  companyId?: string | null;
  leadId?: string | null;
  quotationId?: string | null;
  templateId?: string | null;
  toEmail: string;
  subject: string;
  sanitizedBodyHtml: string;
  trackedLinks?: Array<{ url: string; label?: string }>;
  trackOpens?: boolean;
  sentAt?: Date;
}

export interface TrackedEmailMessageResult {
  emailMessageId: string;
  trackingToken: string;
  trackedLinksCount: number;
  outboxHtmlBody: string;
}

export interface EmailMessageSummaryDto {
  id: string;
  toEmail: string;
  subject: string;
  openCount: number;
  clickCount: number;
  firstOpenedAt: Date | null;
  lastOpenedAt: Date | null;
  firstClickedAt: Date | null;
  sentAt: Date;
  templateId: string | null;
  quotationId: string | null;
  dealId: string | null;
  contactId: string | null;
  leadId: string | null;
}

export interface TrackingRequestMeta {
  ipAddress?: string | null;
  userAgent?: string | null;
  now?: Date;
}

export class EmailTrackingService {
  private readonly apiBaseUrl: string;

  constructor(
    private readonly prisma: BizPilotPrismaClient,
    private readonly notificationService: NotificationService,
    apiPublicUrl: string,
    private readonly leadScoringService?: LeadScoringService,
  ) {
    this.apiBaseUrl = apiPublicUrl.replace(/\/+$/, "");
  }

  /**
   * Persists `EmailMessage` + `TrackedLink` records and injects tracked click URLs +
   * optional 1x1 open pixel AFTER HTML sanitization so `sanitize-html` never strips them.
   */
  async createTrackedMessage(
    tx: Prisma.TransactionClient,
    input: CreateTrackedEmailMessageInput,
  ): Promise<TrackedEmailMessageResult> {
    const trackingToken = generateTrackingToken();
    const linkRows: Array<{
      token: string;
      destinationUrl: string;
      label: string | null;
    }> = [];
    const urlToToken = new Map<string, string>();

    const registerLink = (rawUrl: string, label?: string): string | null => {
      const normalized = unescapeHrefEntities(rawUrl);
      if (!isSafeHttpUrl(normalized)) {
        return null;
      }
      // Avoid double-wrapping our own tracking URLs.
      if (normalized.startsWith(`${this.apiBaseUrl}/api/v1/track/`)) {
        return null;
      }
      const existing = urlToToken.get(normalized);
      if (existing) {
        return existing;
      }
      const token = generateTrackingToken();
      urlToToken.set(normalized, token);
      linkRows.push({
        token,
        destinationUrl: normalized.slice(0, 2048),
        label: label?.trim().slice(0, 160) || null,
      });
      return token;
    };

    // Pre-register explicit tracked links (e.g. Quotation public PDF link, custom CTA).
    const appendedLinks: Array<{ url: string; trackingUrl: string; label: string }> = [];
    for (const link of input.trackedLinks ?? []) {
      const token = registerLink(link.url, link.label);
      if (token) {
        appendedLinks.push({
          url: unescapeHrefEntities(link.url),
          trackingUrl: `${this.apiBaseUrl}/api/v1/track/click/${token}`,
          label: link.label?.trim() || link.url,
        });
      }
    }

    // Rewrite existing <a href="..."> tags inside already-sanitized HTML (handling &amp; cleanly).
    let htmlWithTrackedLinks = input.sanitizedBodyHtml.replace(
      /<a\b([^>]*?)\bhref=(["'])(.*?)\2([^>]*)>/gi,
      (fullMatch, before: string, quote: string, rawHref: string, after: string) => {
        const token = registerLink(rawHref);
        if (!token) {
          return fullMatch;
        }
        const clickUrl = `${this.apiBaseUrl}/api/v1/track/click/${token}`;
        return `<a${before}href=${quote}${clickUrl}${quote}${after}>`;
      },
    );

    // Append explicit tracked links that were not already embedded inline in the body.
    const missingInlineLinks = appendedLinks.filter(
      (item) =>
        !htmlWithTrackedLinks.includes(item.trackingUrl) &&
        !input.sanitizedBodyHtml.includes(item.url),
    );
    if (missingInlineLinks.length > 0) {
      const linkMarkup = missingInlineLinks
        .map(
          (item) =>
            `<p><a href="${item.trackingUrl}" target="_blank" rel="noopener noreferrer">${escapeHtml(item.label)}</a></p>`,
        )
        .join("");
      htmlWithTrackedLinks = `${htmlWithTrackedLinks}${linkMarkup}`;
    }

    const emailMessage = await tx.emailMessage.create({
      data: {
        organizationId: input.organizationId,
        senderId: input.senderId,
        dealId: input.dealId ?? null,
        contactId: input.contactId ?? null,
        companyId: input.companyId ?? null,
        leadId: input.leadId ?? null,
        quotationId: input.quotationId ?? null,
        templateId: input.templateId ?? null,
        toEmail: input.toEmail,
        subject: input.subject.slice(0, 500),
        bodyHtml: input.sanitizedBodyHtml,
        trackingToken,
        sentAt: input.sentAt ?? new Date(),
      },
    });

    if (linkRows.length > 0) {
      await tx.trackedLink.createMany({
        data: linkRows.map((row) => ({
          emailMessageId: emailMessage.id,
          organizationId: input.organizationId,
          token: row.token,
          destinationUrl: row.destinationUrl,
          label: row.label,
        })),
      });
    }

    const pixelMarkup =
      input.trackOpens === false
        ? ""
        : `<img src="${this.apiBaseUrl}/api/v1/track/open/${trackingToken}.gif" width="1" height="1" alt="" style="display:block;width:1px;height:1px;border:0;opacity:0;" />`;

    return {
      emailMessageId: emailMessage.id,
      trackingToken,
      trackedLinksCount: linkRows.length,
      outboxHtmlBody: `${htmlWithTrackedLinks}${pixelMarkup}`,
    };
  }

  async recordOpen(token: string, meta: TrackingRequestMeta = {}): Promise<boolean> {
    if (!isValidTrackingTokenFormat(token)) {
      return false;
    }

    const now = meta.now ?? new Date();
    const message = await this.prisma.emailMessage.findUnique({
      where: { trackingToken: token },
      include: {
        sender: { select: { id: true, status: true, notificationPrefsJson: true } },
        contact: { select: { firstName: true, lastName: true } },
        company: { select: { name: true } },
      },
    });
    if (!message) {
      return false;
    }

    const suspectedBot = isSuspectedBotOpen(message.sentAt, now, meta.userAgent);
    const cooldownCutoff = new Date(now.getTime() - NOTIFICATION_COOLDOWN_MS);
    const nextOpenCount = message.openCount + 1;

    const notificationsToEmit = await this.prisma.$transaction(async (tx) => {
      await tx.emailEngagementEvent.create({
        data: {
          organizationId: message.organizationId,
          emailMessageId: message.id,
          eventType: "OPEN",
          ipAddress: meta.ipAddress?.slice(0, 64) ?? null,
          userAgent: meta.userAgent?.slice(0, 512) ?? null,
          isSuspectedBot: suspectedBot,
          occurredAt: now,
        },
      });

      await tx.emailMessage.update({
        where: { id: message.id },
        data: {
          openCount: { increment: 1 },
          lastOpenedAt: now,
          ...(message.firstOpenedAt ? {} : { firstOpenedAt: now }),
        },
      });

      if (suspectedBot) {
        return [] as NotificationDto[];
      }

      await tx.activity.create({
        data: {
          organizationId: message.organizationId,
          type: "EMAIL_ENGAGEMENT",
          outcome: "Email Opened",
          subject: `Email opened: ${message.subject}`.slice(0, 200),
          body: `${message.toEmail} opened your email (open #${nextOpenCount}).`,
          metadataJson: {
            eventType: "OPEN",
            emailMessageId: message.id,
            toEmail: message.toEmail,
            openCount: nextOpenCount,
            clickCount: message.clickCount,
            isSuspectedBot: false,
            occurredAt: now.toISOString(),
          } as Prisma.InputJsonValue,
          occurredAt: now,
          actorId: message.senderId,
          authorId: message.senderId,
          leadId: message.leadId,
          contactId: message.contactId,
          companyId: message.companyId,
          dealId: message.dealId,
        },
      });

      if (message.leadId) {
        await tx.lead.updateMany({
          where: { id: message.leadId, organizationId: message.organizationId, deletedAt: null },
          data: { lastActivityAt: now },
        });
        if (this.leadScoringService) {
          await this.leadScoringService.scoreLeadInTransaction(
            tx,
            message.leadId,
            message.organizationId,
          );
        }
      }

      const claimed = await tx.emailMessage.updateMany({
        where: {
          id: message.id,
          OR: [{ lastNotifiedAt: null }, { lastNotifiedAt: { lte: cooldownCutoff } }],
        },
        data: { lastNotifiedAt: now },
      });

      if (
        claimed.count !== 1 ||
        message.sender.status !== "ACTIVE" ||
        !isEmailAlertEnabled(message.sender.notificationPrefsJson)
      ) {
        return [] as NotificationDto[];
      }

      const recipientLabel = message.contact
        ? `${message.contact.firstName} ${message.contact.lastName}`.trim()
        : message.toEmail;
      const companySuffix = message.company?.name ? ` from ${message.company.name}` : "";
      const entityType = message.dealId
        ? "DEAL"
        : message.contactId
          ? "CONTACT"
          : message.leadId
            ? "LEAD"
            : null;
      const entityId = message.dealId ?? message.contactId ?? message.leadId ?? null;
      const actionUrl = message.dealId
        ? `/deals/${message.dealId}`
        : message.contactId
          ? `/contacts/${message.contactId}`
          : message.leadId
            ? `/leads/${message.leadId}`
            : null;

      const notification = await this.notificationService.create(tx, {
        organizationId: message.organizationId,
        recipientId: message.senderId,
        actorId: null,
        type: "EMAIL_OPENED",
        title: "Email opened",
        body: `${recipientLabel}${companySuffix} just opened "${message.subject}".`,
        entityType,
        entityId,
        actionUrl,
        metadataJson: {
          emailMessageId: message.id,
          openCount: nextOpenCount,
        },
      });
      return [notification];
    });

    if (notificationsToEmit.length > 0) {
      await this.notificationService.emitPostCommit(notificationsToEmit);
    }

    return true;
  }

  /**
   * Records a click event and returns ONLY the DB-stored verified `destinationUrl`.
   * Returns `null` for unknown/tampered/unsafe tokens so the route responds with `404`.
   */
  async recordClick(token: string, meta: TrackingRequestMeta = {}): Promise<string | null> {
    if (!isValidTrackingTokenFormat(token)) {
      return null;
    }

    const now = meta.now ?? new Date();
    const trackedLink = await this.prisma.trackedLink.findUnique({
      where: { token },
      include: {
        emailMessage: {
          include: {
            sender: { select: { id: true, status: true, notificationPrefsJson: true } },
            contact: { select: { firstName: true, lastName: true } },
            company: { select: { name: true } },
          },
        },
      },
    });
    if (!trackedLink || !isSafeHttpUrl(trackedLink.destinationUrl)) {
      return null;
    }

    const message = trackedLink.emailMessage;
    const suspectedBot = meta.userAgent ? SCANNER_UA_PATTERN.test(meta.userAgent) : false;
    const cooldownCutoff = new Date(now.getTime() - NOTIFICATION_COOLDOWN_MS);
    const nextClickCount = message.clickCount + 1;

    const notificationsToEmit = await this.prisma.$transaction(async (tx) => {
      await tx.emailEngagementEvent.create({
        data: {
          organizationId: message.organizationId,
          emailMessageId: message.id,
          trackedLinkId: trackedLink.id,
          eventType: "CLICK",
          ipAddress: meta.ipAddress?.slice(0, 64) ?? null,
          userAgent: meta.userAgent?.slice(0, 512) ?? null,
          isSuspectedBot: suspectedBot,
          occurredAt: now,
        },
      });

      await tx.trackedLink.update({
        where: { id: trackedLink.id },
        data: { clickCount: { increment: 1 } },
      });

      await tx.emailMessage.update({
        where: { id: message.id },
        data: {
          clickCount: { increment: 1 },
          ...(message.firstClickedAt ? {} : { firstClickedAt: now }),
        },
      });

      if (suspectedBot) {
        return [] as NotificationDto[];
      }

      const linkLabel = trackedLink.label ?? trackedLink.destinationUrl;
      await tx.activity.create({
        data: {
          organizationId: message.organizationId,
          type: "EMAIL_ENGAGEMENT",
          outcome: "Link Clicked",
          subject: `Link clicked: ${message.subject}`.slice(0, 200),
          body: `${message.toEmail} clicked "${linkLabel}" (click #${nextClickCount}).`,
          metadataJson: {
            eventType: "CLICK",
            emailMessageId: message.id,
            trackedLinkId: trackedLink.id,
            linkLabel,
            toEmail: message.toEmail,
            openCount: message.openCount,
            clickCount: nextClickCount,
            isSuspectedBot: false,
            occurredAt: now.toISOString(),
          } as Prisma.InputJsonValue,
          occurredAt: now,
          actorId: message.senderId,
          authorId: message.senderId,
          leadId: message.leadId,
          contactId: message.contactId,
          companyId: message.companyId,
          dealId: message.dealId,
        },
      });

      if (message.leadId) {
        await tx.lead.updateMany({
          where: { id: message.leadId, organizationId: message.organizationId, deletedAt: null },
          data: { lastActivityAt: now },
        });
        if (this.leadScoringService) {
          await this.leadScoringService.scoreLeadInTransaction(
            tx,
            message.leadId,
            message.organizationId,
          );
        }
      }

      const claimed = await tx.emailMessage.updateMany({
        where: {
          id: message.id,
          OR: [{ lastNotifiedAt: null }, { lastNotifiedAt: { lte: cooldownCutoff } }],
        },
        data: { lastNotifiedAt: now },
      });

      if (
        claimed.count !== 1 ||
        message.sender.status !== "ACTIVE" ||
        !isEmailAlertEnabled(message.sender.notificationPrefsJson)
      ) {
        return [] as NotificationDto[];
      }

      const recipientLabel = message.contact
        ? `${message.contact.firstName} ${message.contact.lastName}`.trim()
        : message.toEmail;
      const companySuffix = message.company?.name ? ` from ${message.company.name}` : "";
      const entityType = message.dealId
        ? "DEAL"
        : message.contactId
          ? "CONTACT"
          : message.leadId
            ? "LEAD"
            : null;
      const entityId = message.dealId ?? message.contactId ?? message.leadId ?? null;
      const actionUrl = message.dealId
        ? `/deals/${message.dealId}`
        : message.contactId
          ? `/contacts/${message.contactId}`
          : message.leadId
            ? `/leads/${message.leadId}`
            : null;

      const notification = await this.notificationService.create(tx, {
        organizationId: message.organizationId,
        recipientId: message.senderId,
        actorId: null,
        type: "EMAIL_CLICKED",
        title: "Email link clicked",
        body: `${recipientLabel}${companySuffix} clicked "${linkLabel}" in "${message.subject}".`,
        entityType,
        entityId,
        actionUrl,
        metadataJson: {
          emailMessageId: message.id,
          trackedLinkId: trackedLink.id,
          clickCount: nextClickCount,
        },
      });
      return [notification];
    });

    if (notificationsToEmit.length > 0) {
      await this.notificationService.emitPostCommit(notificationsToEmit);
    }

    return trackedLink.destinationUrl;
  }

  async listMessages(
    actor: AuthContext,
    entityType?: AiSummaryEntityType,
    entityId?: string,
    limit = 25,
  ): Promise<EmailMessageSummaryDto[]> {
    assertPermission(actor.role, Permission.ACTIVITIES_READ);

    const rows = await this.prisma.emailMessage.findMany({
      where: {
        organizationId: actor.organizationId,
        ...(entityType === "DEAL" && entityId ? { dealId: entityId } : {}),
        ...(entityType === "CONTACT" && entityId ? { contactId: entityId } : {}),
        ...(entityType === "LEAD" && entityId ? { leadId: entityId } : {}),
      },
      orderBy: [{ sentAt: "desc" }],
      take: Math.min(Math.max(limit, 1), 100),
      select: {
        id: true,
        toEmail: true,
        subject: true,
        openCount: true,
        clickCount: true,
        firstOpenedAt: true,
        lastOpenedAt: true,
        firstClickedAt: true,
        sentAt: true,
        templateId: true,
        quotationId: true,
        dealId: true,
        contactId: true,
        leadId: true,
      },
    });
    return rows;
  }
}
