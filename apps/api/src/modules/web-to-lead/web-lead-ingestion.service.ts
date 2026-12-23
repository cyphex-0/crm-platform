import {
  BadRequestError,
  NotFoundError,
  UnauthorizedError,
  normalizeOptionalEmail,
} from "@bizpilot/shared";
import { Prisma, type BizPilotPrismaClient, type WebLeadForm } from "@bizpilot/database";
import sanitizeHtml from "sanitize-html";
import {
  normalizeOrganizationPhone,
  parseDefaultPhoneCountry,
} from "../common/phone-normalization.js";
import type { RequestMeta } from "../common/request-meta.js";
import type { NotificationDto } from "../notifications/notification.interface.js";
import type { NotificationService } from "../notifications/notification.service.js";
import type { RoutingService } from "../routing/routing.service.js";
import { decryptWebhookSecret, verifyWebhookSignature } from "./secret-crypto.js";
import {
  webFormStylingSchema,
  type WebFormFieldConfig,
  type WebFormStylingConfig,
} from "./web-lead-form.schema.js";

/**
 * Clean extension seam for Phase 7 `LeadScoringService` without coupling Phase 6 to Phase 7.
 */
export interface LeadScoringHook {
  scoreLeadInTransaction(
    tx: Prisma.TransactionClient,
    leadId: string,
    organizationId: string,
  ): Promise<void>;
}

export interface PublicWebFormSchemaDto {
  publicKey: string;
  name: string;
  organizationName: string;
  fields: WebFormFieldConfig[];
  styling: WebFormStylingConfig;
  honeypotFieldName: string;
}

export interface IngestWebLeadResult {
  accepted: boolean;
  deduplicated: boolean;
  leadId?: string | null;
  message: string;
}

function stripHtml(raw: string): string {
  return sanitizeHtml(raw, { allowedTags: [], allowedAttributes: {} }).trim();
}

function splitName(fullName: string): { firstName: string; lastName: string } {
  const cleaned = fullName.replace(/\s+/g, " ").trim();
  const parts = cleaned.split(" ");
  if (parts.length <= 1) {
    return { firstName: cleaned || "Inquiry", lastName: "Lead" };
  }
  return {
    firstName: parts[0]!.slice(0, 100),
    lastName: parts.slice(1).join(" ").slice(0, 100),
  };
}

export class WebLeadIngestionService {
  constructor(
    private readonly prisma: BizPilotPrismaClient,
    private readonly routingService: RoutingService,
    private readonly notificationService: NotificationService,
    private readonly webhookEncryptionKey: string,
    private readonly leadScoringHook?: LeadScoringHook,
  ) {}

  async findActiveFormByPublicKey(publicKey: string): Promise<WebLeadForm> {
    const form = await this.prisma.webLeadForm.findFirst({
      where: { publicKey: publicKey.trim(), isActive: true },
    });
    if (!form) {
      throw new NotFoundError("Web-to-lead form not found or inactive");
    }
    return form;
  }

  async getPublicFormSchema(publicKey: string): Promise<PublicWebFormSchemaDto> {
    const form = await this.prisma.webLeadForm.findFirst({
      where: { publicKey: publicKey.trim(), isActive: true },
      include: { organization: { select: { name: true } } },
    });
    if (!form) {
      throw new NotFoundError("Web-to-lead form not found or inactive");
    }
    const fields = (
      Array.isArray(form.fieldsSchemaJson)
        ? (form.fieldsSchemaJson as unknown as WebFormFieldConfig[])
        : []
    ).filter((f) => f.enabled !== false);
    const styling = webFormStylingSchema.parse(form.stylingJson ?? {});

    return {
      publicKey: form.publicKey,
      name: form.name,
      organizationName: form.organization.name,
      fields,
      styling,
      honeypotFieldName: form.honeypotFieldName,
    };
  }

  verifyWebhookRequest(params: {
    form: WebLeadForm;
    rawBody: Buffer | undefined;
    timestampHeader: string | undefined;
    signatureHeader: string | undefined;
  }): void {
    const secret = decryptWebhookSecret(
      {
        encrypted: params.form.webhookSecretEncrypted,
        iv: params.form.webhookSecretIv,
        authTag: params.form.webhookSecretAuthTag,
      },
      this.webhookEncryptionKey,
    );

    const check = verifyWebhookSignature({
      rawBody: params.rawBody,
      timestampHeader: params.timestampHeader,
      signatureHeader: params.signatureHeader,
      secret,
      toleranceSeconds: 300,
    });
    if (!check.valid) {
      throw new UnauthorizedError(check.reason ?? "Invalid webhook signature");
    }
  }

  async ingestLead(
    form: WebLeadForm,
    rawPayload: Record<string, unknown>,
    _meta: RequestMeta = {},
  ): Promise<IngestWebLeadResult> {
    const styling = webFormStylingSchema.parse(form.stylingJson ?? {});

    // 1. Honeypot silent drop (no DB writes, no alerts)
    const honeypotVal = rawPayload[form.honeypotFieldName];
    if (typeof honeypotVal === "string" && honeypotVal.trim().length > 0) {
      return {
        accepted: true,
        deduplicated: false,
        leadId: null,
        message: styling.thankYouMessage,
      };
    }

    // 2. Sanitize & validate against form schema
    const fields = (
      Array.isArray(form.fieldsSchemaJson)
        ? (form.fieldsSchemaJson as unknown as WebFormFieldConfig[])
        : []
    ).filter((f) => f.enabled !== false);

    const sanitized: Record<string, string> = {};
    for (const field of fields) {
      const rawVal = rawPayload[field.key];
      const strVal = typeof rawVal === "string" ? stripHtml(rawVal) : "";
      if (field.required && strVal.length === 0) {
        throw new BadRequestError(`Field "${field.label}" is required`, { field: field.key });
      }
      if (strVal.length > 0) {
        sanitized[field.key] = strVal;
      }
    }

    const rawName =
      sanitized["fullName"] ||
      sanitized["name"] ||
      [sanitized["firstName"], sanitized["lastName"]].filter(Boolean).join(" ") ||
      (typeof rawPayload["name"] === "string" ? stripHtml(rawPayload["name"]) : "") ||
      (typeof rawPayload["fullName"] === "string" ? stripHtml(rawPayload["fullName"]) : "");

    const rawEmail =
      sanitized["email"] ??
      (typeof rawPayload["email"] === "string" ? stripHtml(rawPayload["email"]) : "");
    const rawPhone =
      sanitized["phone"] ??
      (typeof rawPayload["phone"] === "string" ? stripHtml(rawPayload["phone"]) : "");
    const rawCompany =
      sanitized["companyName"] ??
      sanitized["company"] ??
      (typeof rawPayload["companyName"] === "string" ? stripHtml(rawPayload["companyName"]) : "");
    const rawMessage =
      sanitized["message"] ??
      sanitized["notes"] ??
      (typeof rawPayload["message"] === "string" ? stripHtml(rawPayload["message"]) : "");

    if (!rawEmail && !rawPhone) {
      throw new BadRequestError("Please provide at least an email address or phone number");
    }

    // 3. Pre-transaction lookups & normalization OUTSIDE prisma.$transaction (prevents P2028 on bursts)
    const settings = await this.prisma.organizationSettings.findUnique({
      where: { organizationId: form.organizationId },
      select: { defaultPhoneCountry: true },
    });
    if (!settings) {
      throw new NotFoundError("Organization settings not found");
    }

    const normalizedEmail = rawEmail ? normalizeOptionalEmail(rawEmail) : null;
    if (rawEmail && !normalizedEmail) {
      throw new BadRequestError("Please provide a valid email address", { field: "email" });
    }

    const defaultPhoneCountry = parseDefaultPhoneCountry(settings.defaultPhoneCountry);
    const normalizedPhone = rawPhone
      ? normalizeOrganizationPhone(rawPhone, defaultPhoneCountry)
      : null;
    if (rawPhone && !normalizedPhone) {
      throw new BadRequestError("Please provide a valid phone number", { field: "phone" });
    }

    const { firstName, lastName } = splitName(
      rawName || normalizedEmail || normalizedPhone || "Lead",
    );
    const fullName = `${firstName} ${lastName}`.trim();

    const customFields: Record<string, string> = {};
    const standardKeys = new Set([
      "name",
      "fullName",
      "firstName",
      "lastName",
      "email",
      "phone",
      "company",
      "companyName",
      "message",
      "notes",
    ]);
    for (const [k, v] of Object.entries(sanitized)) {
      if (!standardKeys.has(k)) {
        customFields[k] = v;
      }
    }

    // 4. Transactional ingestion with explicit timeout headroom for concurrent Round-Robin routing
    const pendingNotifications: NotificationDto[] = [];
    const txResult = await this.prisma.$transaction(
      async (tx) => {
        if (form.duplicatePolicy === "ATTACH_NOTE_AND_NOTIFY") {
          const conditions: Prisma.LeadWhereInput[] = [];
          if (normalizedEmail) conditions.push({ normalizedEmail });
          if (normalizedPhone) conditions.push({ normalizedPhone });

          const existingLead =
            conditions.length > 0
              ? await tx.lead.findFirst({
                  where: {
                    organizationId: form.organizationId,
                    deletedAt: null,
                    OR: conditions,
                  },
                  orderBy: { createdAt: "asc" },
                })
              : null;

          if (existingLead) {
            const actorUserId = existingLead.ownerId ?? form.createdById;
            await tx.activity.create({
              data: {
                organizationId: form.organizationId,
                type: "NOTE",
                subject: `Web-to-Lead Inquiry (${form.name})`,
                body: rawMessage || `Repeat inquiry submitted from ${form.name}.`,
                actorId: actorUserId,
                leadId: existingLead.id,
                metadataJson: {
                  webLeadFormId: form.id,
                  source: form.defaultSource,
                  customFields,
                } as Prisma.InputJsonValue,
              },
            });
            await tx.lead.update({
              where: { id: existingLead.id },
              data: { lastActivityAt: new Date() },
            });

            if (existingLead.ownerId) {
              const notif = await this.notificationService.create(tx, {
                organizationId: form.organizationId,
                recipientId: existingLead.ownerId,
                type: "SYSTEM",
                title: `Repeat inquiry: ${existingLead.fullName ?? fullName}`,
                body: `Submitted again via "${form.name}".`,
                entityType: "LEAD",
                entityId: existingLead.id,
                actionUrl: `/leads/${existingLead.id}`,
              });
              pendingNotifications.push(notif);
            }

            return {
              accepted: true,
              deduplicated: true,
              leadId: existingLead.id,
              message: styling.thankYouMessage,
            };
          }
        }

        const lead = await tx.lead.create({
          data: {
            organizationId: form.organizationId,
            firstName,
            lastName,
            fullName,
            companyName: rawCompany || null,
            email: rawEmail || null,
            normalizedEmail,
            phone: rawPhone || null,
            normalizedPhone,
            status: "NEW",
            source: form.defaultSource,
            notes: rawMessage || null,
            customFieldsJson:
              Object.keys(customFields).length > 0
                ? (customFields as Prisma.InputJsonValue)
                : Prisma.DbNull,
            lastActivityAt: new Date(),
          },
        });

        if (form.autoAssign) {
          const routed = await this.routingService.assignLeadInTransaction(tx, {
            organizationId: form.organizationId,
            leadId: lead.id,
            leadName: fullName,
            source: form.defaultSource,
            actorId: null,
            preferredRuleId: form.routingRuleId,
          });
          pendingNotifications.push(...routed.notifications);
        } else {
          const admins = await tx.user.findMany({
            where: {
              organizationId: form.organizationId,
              status: "ACTIVE",
              role: { in: ["ADMIN", "MANAGER"] },
            },
            select: { id: true },
            take: 10,
          });
          for (const admin of admins) {
            const notif = await this.notificationService.create(tx, {
              organizationId: form.organizationId,
              recipientId: admin.id,
              type: "LEAD_ASSIGNED",
              title: `New web lead: ${fullName}`,
              body: `Captured via "${form.name}" (unassigned).`,
              entityType: "LEAD",
              entityId: lead.id,
              actionUrl: `/leads/${lead.id}`,
            });
            pendingNotifications.push(notif);
          }
        }

        if (this.leadScoringHook) {
          await this.leadScoringHook.scoreLeadInTransaction(tx, lead.id, form.organizationId);
        }

        return {
          accepted: true,
          deduplicated: false,
          leadId: lead.id,
          message: styling.thankYouMessage,
        };
      },
      { maxWait: 20_000, timeout: 20_000 },
    );

    if (pendingNotifications.length > 0) {
      await this.notificationService.emitPostCommit(pendingNotifications);
    }

    return txResult;
  }
}
