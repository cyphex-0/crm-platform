import { randomUUID } from "node:crypto";
import { createReadStream } from "node:fs";
import path from "node:path";
import type { Readable } from "node:stream";
import {
  BadRequestError,
  NotFoundError,
  Permission,
  assertPermission,
  type PermissionType,
} from "@bizpilot/shared";
import type { Attachment, BizPilotPrismaClient, Prisma } from "@bizpilot/database";
import { fileTypeFromFile } from "file-type";
import type { AppEnv } from "../../config/env.js";
import type { StorageProvider } from "../../infrastructure/storage/storage.interface.js";
import type { AuthContext } from "../../types/express.d.js";
import type { AuditLogService } from "../audit-recycle/audit-log.service.js";
import { getRepVisibilityWhere } from "../common/rep-visibility.js";
import type { RequestMeta } from "../common/request-meta.js";

const BLOCKED_DANGEROUS_MIMES = new Set([
  "text/html",
  "application/xhtml+xml",
  "image/svg+xml",
  "application/x-msdownload",
  "application/x-dosexec",
  "application/x-executable",
  "application/x-elf",
  "application/x-mach-binary",
  "application/x-sh",
  "application/x-shellscript",
  "application/x-bat",
  "application/javascript",
  "text/javascript",
  "application/xml",
  "text/xml",
]);

const PLAIN_TEXT_EXT_TO_MIME: Record<string, string> = {
  ".txt": "text/plain",
  ".csv": "text/csv",
};

const HTML_OR_SCRIPT_PATTERN = /<(?:!doctype|html|head|body|script|svg|iframe|object|embed)\b/i;

export interface UploadAttachmentInput {
  tempFilePath: string;
  originalFilename: string;
  sizeBytes: number;
  claimedMimeType: string;
  leadId?: string;
  contactId?: string;
  companyId?: string;
  dealId?: string;
  activityId?: string;
}

export interface AttachmentDeleteResult {
  id: string;
  deletedAt: Date;
}

function sanitizeFilename(raw: string): string {
  const base = path
    .basename(raw)
    .replace(/[\r\n"\\]/g, "_")
    .trim();
  return base.length > 0 ? base.slice(0, 255) : "attachment";
}

function getTargetPermissions(
  links: {
    leadId?: string | null;
    contactId?: string | null;
    companyId?: string | null;
    dealId?: string | null;
    activityId?: string | null;
  },
  mode: "read" | "write" | "delete",
): PermissionType[] {
  const perms: PermissionType[] = [];
  if (links.leadId) {
    perms.push(
      mode === "read"
        ? Permission.LEADS_READ
        : mode === "write"
          ? Permission.LEADS_WRITE
          : Permission.LEADS_DELETE,
    );
  }
  if (links.contactId) {
    perms.push(
      mode === "read"
        ? Permission.CONTACTS_READ
        : mode === "write"
          ? Permission.CONTACTS_WRITE
          : Permission.CONTACTS_DELETE,
    );
  }
  if (links.companyId) {
    perms.push(
      mode === "read"
        ? Permission.COMPANIES_READ
        : mode === "write"
          ? Permission.COMPANIES_WRITE
          : Permission.COMPANIES_DELETE,
    );
  }
  if (links.dealId) {
    perms.push(
      mode === "read"
        ? Permission.DEALS_READ
        : mode === "write"
          ? Permission.DEALS_WRITE
          : Permission.DEALS_DELETE,
    );
  }
  if (links.activityId) {
    perms.push(
      mode === "read"
        ? Permission.ACTIVITIES_READ
        : mode === "write"
          ? Permission.ACTIVITIES_WRITE
          : Permission.ACTIVITIES_DELETE,
    );
  }
  return perms;
}

export class AttachmentService {
  private readonly allowedMimeTypes: Set<string>;

  constructor(
    private readonly prisma: BizPilotPrismaClient,
    private readonly env: Pick<AppEnv, "MAX_ATTACHMENT_BYTES" | "ALLOWED_ATTACHMENT_MIME_TYPES">,
    private readonly storage: StorageProvider,
    private readonly auditLog: AuditLogService,
  ) {
    this.allowedMimeTypes = new Set(
      env.ALLOWED_ATTACHMENT_MIME_TYPES.map((mime) => mime.toLowerCase()),
    );
  }

  private async assertTargetEntitiesAccessible(
    db: BizPilotPrismaClient | Prisma.TransactionClient,
    actor: AuthContext,
    links: {
      leadId?: string | null;
      contactId?: string | null;
      companyId?: string | null;
      dealId?: string | null;
      activityId?: string | null;
    },
  ): Promise<void> {
    const visibilityWhere = await getRepVisibilityWhere(db, actor);

    if (links.leadId) {
      const lead = await db.lead.findFirst({
        where: {
          id: links.leadId,
          organizationId: actor.organizationId,
          deletedAt: null,
          ...visibilityWhere,
        },
        select: { id: true },
      });
      if (!lead)
        throw new NotFoundError("Lead not found in organization", { leadId: links.leadId });
    }

    if (links.contactId) {
      const contact = await db.contact.findFirst({
        where: {
          id: links.contactId,
          organizationId: actor.organizationId,
          deletedAt: null,
          ...visibilityWhere,
        },
        select: { id: true },
      });
      if (!contact) {
        throw new NotFoundError("Contact not found in organization", {
          contactId: links.contactId,
        });
      }
    }

    if (links.companyId) {
      const company = await db.company.findFirst({
        where: {
          id: links.companyId,
          organizationId: actor.organizationId,
          deletedAt: null,
          ...visibilityWhere,
        },
        select: { id: true },
      });
      if (!company) {
        throw new NotFoundError("Company not found in organization", {
          companyId: links.companyId,
        });
      }
    }

    if (links.dealId) {
      const deal = await db.deal.findFirst({
        where: {
          id: links.dealId,
          organizationId: actor.organizationId,
          deletedAt: null,
          ...visibilityWhere,
        },
        select: { id: true },
      });
      if (!deal)
        throw new NotFoundError("Deal not found in organization", { dealId: links.dealId });
    }

    if (links.activityId) {
      const activity = await db.activity.findFirst({
        where: {
          id: links.activityId,
          organizationId: actor.organizationId,
          deletedAt: null,
        },
        select: {
          id: true,
          actorId: true,
          dealId: true,
          leadId: true,
          contactId: true,
          companyId: true,
        },
      });
      if (!activity) {
        throw new NotFoundError("Activity not found in organization", {
          activityId: links.activityId,
        });
      }
      if (visibilityWhere.ownerId) {
        if (activity.dealId) {
          const deal = await db.deal.findFirst({
            where: {
              id: activity.dealId,
              organizationId: actor.organizationId,
              deletedAt: null,
              ...visibilityWhere,
            },
            select: { id: true },
          });
          if (!deal) {
            throw new NotFoundError("Activity not found in organization", {
              activityId: links.activityId,
            });
          }
        } else if (activity.leadId) {
          const lead = await db.lead.findFirst({
            where: {
              id: activity.leadId,
              organizationId: actor.organizationId,
              deletedAt: null,
              ...visibilityWhere,
            },
            select: { id: true },
          });
          if (!lead) {
            throw new NotFoundError("Activity not found in organization", {
              activityId: links.activityId,
            });
          }
        } else if (activity.contactId) {
          const contact = await db.contact.findFirst({
            where: {
              id: activity.contactId,
              organizationId: actor.organizationId,
              deletedAt: null,
              ...visibilityWhere,
            },
            select: { id: true },
          });
          if (!contact) {
            throw new NotFoundError("Activity not found in organization", {
              activityId: links.activityId,
            });
          }
        } else if (activity.companyId) {
          const company = await db.company.findFirst({
            where: {
              id: activity.companyId,
              organizationId: actor.organizationId,
              deletedAt: null,
              ...visibilityWhere,
            },
            select: { id: true },
          });
          if (!company) {
            throw new NotFoundError("Activity not found in organization", {
              activityId: links.activityId,
            });
          }
        } else if (activity.actorId !== visibilityWhere.ownerId) {
          throw new NotFoundError("Activity not found in organization", {
            activityId: links.activityId,
          });
        }
      }
    }
  }

  private async detectAndValidateMimeType(
    tempFilePath: string,
    originalFilename: string,
    claimedMimeType: string,
  ): Promise<{ mimeType: string; ext: string }> {
    const detected = await fileTypeFromFile(tempFilePath);
    if (detected) {
      const mime = detected.mime.toLowerCase();
      if (BLOCKED_DANGEROUS_MIMES.has(mime) || !this.allowedMimeTypes.has(mime)) {
        throw new BadRequestError(`Unsupported or disallowed attachment file type (${mime})`);
      }
      return { mimeType: mime, ext: `.${detected.ext}` };
    }

    // No binary magic bytes: only permit explicit plain-text/CSV extensions after inspecting head bytes.
    const ext = path.extname(originalFilename).toLowerCase();
    const expectedPlainMime = PLAIN_TEXT_EXT_TO_MIME[ext];
    const normalizedClaimed = claimedMimeType.toLowerCase();
    if (
      !expectedPlainMime ||
      !this.allowedMimeTypes.has(expectedPlainMime) ||
      (normalizedClaimed !== expectedPlainMime &&
        normalizedClaimed !== "application/octet-stream" &&
        normalizedClaimed !== "text/plain")
    ) {
      throw new BadRequestError(
        "Unable to verify attachment file signature; file type is unsupported or spoofed",
      );
    }

    // Stream-scan the entire plain-text/CSV file (up to MAX_ATTACHMENT_BYTES) for null bytes and HTML/script markers.
    let tail = "";
    let totalScanned = 0;
    const stream = createReadStream(tempFilePath, { highWaterMark: 16 * 1024 });
    for await (const rawChunk of stream) {
      const chunk = Buffer.isBuffer(rawChunk) ? rawChunk : Buffer.from(rawChunk);
      totalScanned += chunk.length;
      if (totalScanned > this.env.MAX_ATTACHMENT_BYTES) {
        throw new BadRequestError(
          `Attachment exceeds max allowed size (${this.env.MAX_ATTACHMENT_BYTES} bytes)`,
        );
      }
      if (chunk.includes(0)) {
        throw new BadRequestError("Binary content is not allowed in plain text attachments");
      }
      const combined = tail + chunk.toString("utf8");
      if (HTML_OR_SCRIPT_PATTERN.test(combined)) {
        throw new BadRequestError("HTML, SVG, or script content is not permitted in attachments");
      }
      tail = combined.slice(-32);
    }

    return { mimeType: expectedPlainMime, ext };
  }

  async uploadAttachment(
    actor: AuthContext,
    input: UploadAttachmentInput,
    meta: RequestMeta = {},
  ): Promise<Attachment> {
    assertPermission(actor.role, Permission.ATTACHMENTS_WRITE);
    const perms = getTargetPermissions(input, "write");
    for (const perm of perms) {
      assertPermission(actor.role, perm);
    }

    if (input.sizeBytes <= 0) {
      throw new BadRequestError("Attachment file cannot be empty");
    }
    if (input.sizeBytes > this.env.MAX_ATTACHMENT_BYTES) {
      throw new BadRequestError(
        `Attachment exceeds max allowed size (${this.env.MAX_ATTACHMENT_BYTES} bytes)`,
      );
    }

    await this.assertTargetEntitiesAccessible(this.prisma, actor, input);

    const { mimeType, ext } = await this.detectAndValidateMimeType(
      input.tempFilePath,
      input.originalFilename,
      input.claimedMimeType,
    );

    const safeOriginalFilename = sanitizeFilename(input.originalFilename);
    const storageKey = `orgs/${actor.organizationId}/attachments/${randomUUID()}${ext}`;

    await this.storage.putObject({
      key: storageKey,
      body: createReadStream(input.tempFilePath),
      contentType: mimeType,
      contentLength: input.sizeBytes,
    });

    try {
      return await this.prisma.$transaction(async (tx) => {
        const attachment = await tx.attachment.create({
          data: {
            organizationId: actor.organizationId,
            uploadedById: actor.userId,
            storageKey,
            originalFilename: safeOriginalFilename,
            mimeType,
            sizeBytes: input.sizeBytes,
            leadId: input.leadId ?? null,
            contactId: input.contactId ?? null,
            companyId: input.companyId ?? null,
            dealId: input.dealId ?? null,
            activityId: input.activityId ?? null,
          },
        });

        await this.auditLog.record(tx, {
          organizationId: actor.organizationId,
          actorId: actor.userId,
          actorRole: actor.role,
          action: "ATTACHMENT_UPLOADED",
          entityType: "ATTACHMENT",
          entityId: attachment.id,
          afterJson: {
            id: attachment.id,
            originalFilename: attachment.originalFilename,
            mimeType: attachment.mimeType,
            sizeBytes: attachment.sizeBytes,
            storageKey: attachment.storageKey,
            leadId: attachment.leadId,
            contactId: attachment.contactId,
            companyId: attachment.companyId,
            dealId: attachment.dealId,
            activityId: attachment.activityId,
          },
          ...meta,
        });

        return attachment;
      });
    } catch (error) {
      await this.storage.deleteObject(storageKey).catch(() => undefined);
      throw error;
    }
  }

  async getDownloadStream(
    actor: AuthContext,
    id: string,
  ): Promise<{ stream: Readable; attachment: Attachment }> {
    const attachment = await this.prisma.attachment.findFirst({
      where: {
        id,
        organizationId: actor.organizationId,
        deletedAt: null,
      },
    });
    if (!attachment) {
      throw new NotFoundError("Attachment not found", { attachmentId: id });
    }

    const perms = getTargetPermissions(attachment, "read");
    for (const perm of perms) {
      assertPermission(actor.role, perm);
    }

    await this.assertTargetEntitiesAccessible(this.prisma, actor, attachment);

    const stream = await this.storage.getObjectStream(attachment.storageKey);
    return { stream, attachment };
  }

  async softDelete(
    actor: AuthContext,
    id: string,
    meta: RequestMeta = {},
  ): Promise<AttachmentDeleteResult> {
    assertPermission(actor.role, Permission.ATTACHMENTS_DELETE);
    return this.prisma.$transaction(async (tx) => {
      const current = await tx.attachment.findFirst({
        where: {
          id,
          organizationId: actor.organizationId,
          deletedAt: null,
        },
      });
      if (!current) {
        throw new NotFoundError("Attachment not found", { attachmentId: id });
      }

      const perms = getTargetPermissions(current, "delete");
      for (const perm of perms) {
        assertPermission(actor.role, perm);
      }

      await this.assertTargetEntitiesAccessible(tx, actor, current);

      const deletedAt = new Date();
      const result = await tx.attachment.updateMany({
        where: {
          id,
          organizationId: actor.organizationId,
          deletedAt: null,
        },
        data: {
          deletedAt,
          deletedById: actor.userId,
        },
      });
      if (result.count !== 1) {
        throw new NotFoundError("Attachment not found", { attachmentId: id });
      }

      await this.auditLog.record(tx, {
        organizationId: actor.organizationId,
        actorId: actor.userId,
        actorRole: actor.role,
        action: "ATTACHMENT_SOFT_DELETED",
        entityType: "ATTACHMENT",
        entityId: id,
        beforeJson: {
          id: current.id,
          originalFilename: current.originalFilename,
          storageKey: current.storageKey,
        },
        afterJson: { deletedAt: deletedAt.toISOString(), deletedById: actor.userId },
        ...meta,
      });

      return { id, deletedAt };
    });
  }
}
