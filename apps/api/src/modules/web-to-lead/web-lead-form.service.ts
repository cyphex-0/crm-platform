import { randomBytes } from "node:crypto";
import {
  NotFoundError,
  Permission,
  assertPermission,
  type DuplicatePolicy,
  type LeadSource,
} from "@bizpilot/shared";
import type { Prisma, BizPilotPrismaClient, WebLeadForm } from "@bizpilot/database";
import type { AuthContext } from "../../types/express.d.js";
import type { AuditLogService } from "../audit-recycle/audit-log.service.js";
import type { RequestMeta } from "../common/request-meta.js";
import { encryptWebhookSecret, generateWebhookSecret } from "./secret-crypto.js";
import {
  webFormStylingSchema,
  type CreateWebLeadFormInput,
  type UpdateWebLeadFormInput,
  type WebFormFieldConfig,
  type WebFormStylingConfig,
} from "./web-lead-form.schema.js";

export interface WebLeadFormDto {
  id: string;
  organizationId: string;
  name: string;
  publicKey: string;
  webhookSecretPreview: string;
  fieldsSchemaJson: WebFormFieldConfig[];
  stylingJson: WebFormStylingConfig;
  allowedOriginsJson: string[];
  defaultSource: LeadSource;
  routingRuleId: string | null;
  autoAssign: boolean;
  duplicatePolicy: DuplicatePolicy;
  honeypotFieldName: string;
  isActive: boolean;
  createdById: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface WebLeadFormWithSecretResult {
  form: WebLeadFormDto;
  webhookSecretOnce: string;
}

function toDto(record: WebLeadForm): WebLeadFormDto {
  const fields = Array.isArray(record.fieldsSchemaJson)
    ? (record.fieldsSchemaJson as unknown as WebFormFieldConfig[])
    : [];
  const styling =
    record.stylingJson &&
    typeof record.stylingJson === "object" &&
    !Array.isArray(record.stylingJson)
      ? webFormStylingSchema.parse(record.stylingJson)
      : webFormStylingSchema.parse({});
  const allowedOrigins = Array.isArray(record.allowedOriginsJson)
    ? record.allowedOriginsJson.map((origin) => String(origin))
    : [];

  return {
    id: record.id,
    organizationId: record.organizationId,
    name: record.name,
    publicKey: record.publicKey,
    webhookSecretPreview: record.webhookSecretPreview,
    fieldsSchemaJson: fields,
    stylingJson: styling,
    allowedOriginsJson: allowedOrigins,
    defaultSource: record.defaultSource,
    routingRuleId: record.routingRuleId,
    autoAssign: record.autoAssign,
    duplicatePolicy: record.duplicatePolicy,
    honeypotFieldName: record.honeypotFieldName,
    isActive: record.isActive,
    createdById: record.createdById,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

export class WebLeadFormService {
  constructor(
    private readonly prisma: BizPilotPrismaClient,
    private readonly auditLog: AuditLogService,
    private readonly webhookEncryptionKey: string,
  ) {}

  async list(actor: AuthContext): Promise<WebLeadFormDto[]> {
    assertPermission(actor.role, Permission.WEBFORMS_READ);
    const rows = await this.prisma.webLeadForm.findMany({
      where: { organizationId: actor.organizationId },
      orderBy: [{ createdAt: "desc" }],
    });
    return rows.map(toDto);
  }

  async getById(actor: AuthContext, id: string): Promise<WebLeadFormDto> {
    assertPermission(actor.role, Permission.WEBFORMS_READ);
    const row = await this.prisma.webLeadForm.findFirst({
      where: { id, organizationId: actor.organizationId },
    });
    if (!row) {
      throw new NotFoundError("Web-to-lead form not found", { id });
    }
    return toDto(row);
  }

  async create(
    actor: AuthContext,
    input: CreateWebLeadFormInput,
    meta: RequestMeta = {},
  ): Promise<WebLeadFormWithSecretResult> {
    assertPermission(actor.role, Permission.WEBFORMS_MANAGE);

    return this.prisma.$transaction(async (tx) => {
      if (input.routingRuleId) {
        const rule = await tx.routingRule.findFirst({
          where: { id: input.routingRuleId, organizationId: actor.organizationId },
          select: { id: true },
        });
        if (!rule) {
          throw new NotFoundError("Routing rule not found", { routingRuleId: input.routingRuleId });
        }
      }

      const publicKey = `wlf_${randomBytes(16).toString("hex")}`;
      const plaintextSecret = generateWebhookSecret();
      const encrypted = encryptWebhookSecret(plaintextSecret, this.webhookEncryptionKey);
      const styling = webFormStylingSchema.parse(input.stylingJson ?? {});

      const created = await tx.webLeadForm.create({
        data: {
          organizationId: actor.organizationId,
          name: input.name,
          publicKey,
          webhookSecretEncrypted: encrypted.encrypted,
          webhookSecretIv: encrypted.iv,
          webhookSecretAuthTag: encrypted.authTag,
          webhookSecretPreview: encrypted.preview,
          fieldsSchemaJson: input.fieldsSchemaJson as unknown as Prisma.InputJsonValue,
          stylingJson: styling as unknown as Prisma.InputJsonValue,
          allowedOriginsJson: input.allowedOriginsJson as unknown as Prisma.InputJsonValue,
          defaultSource: input.defaultSource,
          routingRuleId: input.routingRuleId ?? null,
          autoAssign: input.autoAssign,
          duplicatePolicy: input.duplicatePolicy,
          honeypotFieldName: input.honeypotFieldName,
          isActive: input.isActive,
          createdById: actor.userId,
        },
      });

      await this.auditLog.record(tx, {
        organizationId: actor.organizationId,
        actorId: actor.userId,
        actorRole: actor.role,
        action: "WEBFORM_CREATED",
        entityType: "WEB_LEAD_FORM",
        entityId: created.id,
        afterJson: {
          name: created.name,
          publicKey: created.publicKey,
          defaultSource: created.defaultSource,
          duplicatePolicy: created.duplicatePolicy,
          webhookSecretPreview: created.webhookSecretPreview,
        },
        ...meta,
      });

      return { form: toDto(created), webhookSecretOnce: plaintextSecret };
    });
  }

  async update(
    actor: AuthContext,
    id: string,
    input: UpdateWebLeadFormInput,
    meta: RequestMeta = {},
  ): Promise<WebLeadFormDto> {
    assertPermission(actor.role, Permission.WEBFORMS_MANAGE);

    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.webLeadForm.findFirst({
        where: { id, organizationId: actor.organizationId },
      });
      if (!existing) {
        throw new NotFoundError("Web-to-lead form not found", { id });
      }

      if (input.routingRuleId) {
        const rule = await tx.routingRule.findFirst({
          where: { id: input.routingRuleId, organizationId: actor.organizationId },
          select: { id: true },
        });
        if (!rule) {
          throw new NotFoundError("Routing rule not found", { routingRuleId: input.routingRuleId });
        }
      }

      const updated = await tx.webLeadForm.update({
        where: { id: existing.id },
        data: {
          ...(input.name !== undefined ? { name: input.name } : {}),
          ...(input.fieldsSchemaJson !== undefined
            ? { fieldsSchemaJson: input.fieldsSchemaJson as unknown as Prisma.InputJsonValue }
            : {}),
          ...(input.stylingJson !== undefined
            ? { stylingJson: input.stylingJson as unknown as Prisma.InputJsonValue }
            : {}),
          ...(input.allowedOriginsJson !== undefined
            ? { allowedOriginsJson: input.allowedOriginsJson as unknown as Prisma.InputJsonValue }
            : {}),
          ...(input.defaultSource !== undefined ? { defaultSource: input.defaultSource } : {}),
          ...(input.routingRuleId !== undefined ? { routingRuleId: input.routingRuleId } : {}),
          ...(input.autoAssign !== undefined ? { autoAssign: input.autoAssign } : {}),
          ...(input.duplicatePolicy !== undefined
            ? { duplicatePolicy: input.duplicatePolicy }
            : {}),
          ...(input.honeypotFieldName !== undefined
            ? { honeypotFieldName: input.honeypotFieldName }
            : {}),
          ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
        },
      });

      await this.auditLog.record(tx, {
        organizationId: actor.organizationId,
        actorId: actor.userId,
        actorRole: actor.role,
        action: "WEBFORM_UPDATED",
        entityType: "WEB_LEAD_FORM",
        entityId: updated.id,
        beforeJson: { name: existing.name, isActive: existing.isActive },
        afterJson: { name: updated.name, isActive: updated.isActive },
        ...meta,
      });

      return toDto(updated);
    });
  }

  async rotateSecret(
    actor: AuthContext,
    id: string,
    meta: RequestMeta = {},
  ): Promise<WebLeadFormWithSecretResult> {
    assertPermission(actor.role, Permission.WEBFORMS_MANAGE);

    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.webLeadForm.findFirst({
        where: { id, organizationId: actor.organizationId },
      });
      if (!existing) {
        throw new NotFoundError("Web-to-lead form not found", { id });
      }

      const plaintextSecret = generateWebhookSecret();
      const encrypted = encryptWebhookSecret(plaintextSecret, this.webhookEncryptionKey);

      const updated = await tx.webLeadForm.update({
        where: { id: existing.id },
        data: {
          webhookSecretEncrypted: encrypted.encrypted,
          webhookSecretIv: encrypted.iv,
          webhookSecretAuthTag: encrypted.authTag,
          webhookSecretPreview: encrypted.preview,
        },
      });

      await this.auditLog.record(tx, {
        organizationId: actor.organizationId,
        actorId: actor.userId,
        actorRole: actor.role,
        action: "WEBFORM_SECRET_ROTATED",
        entityType: "WEB_LEAD_FORM",
        entityId: updated.id,
        beforeJson: { webhookSecretPreview: existing.webhookSecretPreview },
        afterJson: { webhookSecretPreview: updated.webhookSecretPreview },
        ...meta,
      });

      return { form: toDto(updated), webhookSecretOnce: plaintextSecret };
    });
  }

  async delete(actor: AuthContext, id: string, meta: RequestMeta = {}): Promise<boolean> {
    assertPermission(actor.role, Permission.WEBFORMS_MANAGE);

    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.webLeadForm.findFirst({
        where: { id, organizationId: actor.organizationId },
      });
      if (!existing) {
        throw new NotFoundError("Web-to-lead form not found", { id });
      }

      await tx.webLeadForm.delete({ where: { id: existing.id } });

      await this.auditLog.record(tx, {
        organizationId: actor.organizationId,
        actorId: actor.userId,
        actorRole: actor.role,
        action: "WEBFORM_DELETED",
        entityType: "WEB_LEAD_FORM",
        entityId: existing.id,
        beforeJson: { name: existing.name, publicKey: existing.publicKey },
        ...meta,
      });

      return true;
    });
  }
}
