import {
  DEFAULT_ALLOWED_MERGE_TAGS,
  ForbiddenError,
  NotFoundError,
  Permission,
  assertPermission,
  escapeHtml,
  hasPermission,
  renderSafeTemplate,
  type AiSummaryEntityType,
} from "@bizpilot/shared";
import type { BizPilotPrismaClient, EmailTemplate } from "@bizpilot/database";
import sanitizeHtml from "sanitize-html";
import type { AuthContext } from "../../types/express.d.js";
import type { AuditLogService } from "../audit-recycle/audit-log.service.js";
import { getRepVisibilityWhere } from "../common/rep-visibility.js";
import type { RequestMeta } from "../common/request-meta.js";
import type {
  CreateEmailTemplateInput,
  PreviewRenderedTemplateInput,
  UpdateEmailTemplateInput,
} from "./email-engagement.schema.js";

const SAMPLE_MERGE_VARIABLES: Readonly<Record<string, string>> = {
  contact_name: "Rashed Hasan",
  contact_first_name: "Rashed",
  contact_email: "rashed@example.com",
  company_name: "ABC Garments Ltd.",
  deal_title: "Annual ERP Retainer",
  deal_value: "125000.00",
  deal_currency: "BDT",
  quotation_number: "QT-2026-0042",
  quotation_total: "125000.00",
  sender_name: "Ayesha Rahman",
  sender_email: "ayesha@bizpilot.local",
  organization_name: "BizPilot Demo Workspace",
};

export interface EmailTemplateDto {
  id: string;
  organizationId: string;
  createdById: string;
  name: string;
  category: string;
  subjectTemplate: string;
  bodyHtmlTemplate: string;
  isShared: boolean;
  deletedAt: Date | null;
  deletedById: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface RenderedTemplatePreview {
  subject: string;
  bodyHtml: string;
  bodyText: string;
  variablesUsed: Record<string, string>;
}

/**
 * Sanitizes email body HTML BEFORE tracking pixel injection or link rewriting so
 * `sanitize-html` never strips our 1x1 open pixel attributes or alters click URLs.
 */
export function sanitizeEmailBodyHtml(html: string): string {
  return sanitizeHtml(html, {
    allowedTags: [
      "p",
      "br",
      "div",
      "span",
      "strong",
      "b",
      "em",
      "i",
      "u",
      "ul",
      "ol",
      "li",
      "h1",
      "h2",
      "h3",
      "h4",
      "blockquote",
      "a",
      "hr",
    ],
    allowedAttributes: {
      a: ["href", "target", "rel"],
    },
    allowedSchemes: ["http", "https", "mailto"],
  });
}

export function plainTextToSafeHtml(text: string): string {
  return text
    .split(/\r?\n\r?\n/)
    .map((para) => `<p>${escapeHtml(para).replaceAll(/\r?\n/g, "<br/>")}</p>`)
    .join("");
}

export function htmlToPlainText(html: string): string {
  return sanitizeHtml(html, {
    allowedTags: [],
    allowedAttributes: {},
  })
    .replaceAll("&nbsp;", " ")
    .replaceAll("&amp;", "&")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&quot;", '"')
    .replaceAll("&#39;", "'")
    .replaceAll("&#x2F;", "/")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function toDto(record: EmailTemplate): EmailTemplateDto {
  return {
    id: record.id,
    organizationId: record.organizationId,
    createdById: record.createdById,
    name: record.name,
    category: record.category,
    subjectTemplate: record.subjectTemplate,
    bodyHtmlTemplate: record.bodyHtmlTemplate,
    isShared: record.isShared,
    deletedAt: record.deletedAt,
    deletedById: record.deletedById,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

export class EmailTemplateService {
  constructor(
    private readonly prisma: BizPilotPrismaClient,
    private readonly auditLog: AuditLogService,
  ) {}

  getAllowedMergeTags(): readonly string[] {
    return DEFAULT_ALLOWED_MERGE_TAGS;
  }

  /**
   * Renders merge tags safely with HTML escaping and then sanitizes the final HTML.
   * Callers MUST invoke this BEFORE injecting open-tracking pixels or rewriting click URLs.
   */
  renderAndSanitize(
    subjectTemplate: string,
    bodyHtmlTemplate: string,
    variables: Readonly<Record<string, string>>,
  ): { subject: string; bodyHtml: string; bodyText: string } {
    const renderedSubject = renderSafeTemplate(subjectTemplate, variables, {
      escapeValues: false,
      allowedKeys: DEFAULT_ALLOWED_MERGE_TAGS,
      missingFallback: "",
    })
      .replace(/[\r\n]+/g, " ")
      .trim();

    const renderedBodyRaw = renderSafeTemplate(bodyHtmlTemplate, variables, {
      escapeValues: true,
      allowedKeys: DEFAULT_ALLOWED_MERGE_TAGS,
      missingFallback: "",
    });
    const safeHtml = sanitizeEmailBodyHtml(renderedBodyRaw);
    const bodyText = htmlToPlainText(safeHtml);

    return {
      subject: renderedSubject,
      bodyHtml: safeHtml,
      bodyText,
    };
  }

  async list(actor: AuthContext, category?: string): Promise<EmailTemplateDto[]> {
    assertPermission(actor.role, Permission.EMAIL_TEMPLATES_READ);
    const isPrivileged = hasPermission(actor.role, Permission.EMAIL_TEMPLATES_WRITE);

    const rows = await this.prisma.emailTemplate.findMany({
      where: {
        organizationId: actor.organizationId,
        deletedAt: null,
        ...(category ? { category } : {}),
        ...(isPrivileged ? {} : { OR: [{ isShared: true }, { createdById: actor.userId }] }),
      },
      orderBy: [{ isShared: "desc" }, { category: "asc" }, { name: "asc" }],
    });

    return rows.map(toDto);
  }

  async getById(actor: AuthContext, id: string): Promise<EmailTemplateDto> {
    assertPermission(actor.role, Permission.EMAIL_TEMPLATES_READ);
    const isPrivileged = hasPermission(actor.role, Permission.EMAIL_TEMPLATES_WRITE);

    const record = await this.prisma.emailTemplate.findFirst({
      where: {
        id,
        organizationId: actor.organizationId,
        deletedAt: null,
        ...(isPrivileged ? {} : { OR: [{ isShared: true }, { createdById: actor.userId }] }),
      },
    });
    if (!record) {
      throw new NotFoundError("Email template not found", { templateId: id });
    }
    return toDto(record);
  }

  async create(
    actor: AuthContext,
    input: CreateEmailTemplateInput,
    meta: RequestMeta = {},
  ): Promise<EmailTemplateDto> {
    assertPermission(actor.role, Permission.EMAIL_TEMPLATES_WRITE);
    const sanitizedBody = sanitizeEmailBodyHtml(input.bodyHtmlTemplate);

    return this.prisma.$transaction(async (tx) => {
      const created = await tx.emailTemplate.create({
        data: {
          organizationId: actor.organizationId,
          createdById: actor.userId,
          name: input.name,
          category: input.category,
          subjectTemplate: input.subjectTemplate,
          bodyHtmlTemplate: sanitizedBody,
          isShared: input.isShared,
        },
      });
      await this.auditLog.record(tx, {
        organizationId: actor.organizationId,
        actorId: actor.userId,
        actorRole: actor.role,
        action: "EMAIL_TEMPLATE_CREATED",
        entityType: "EMAIL_TEMPLATE",
        entityId: created.id,
        afterJson: {
          name: created.name,
          category: created.category,
          isShared: created.isShared,
        },
        ...meta,
      });
      return toDto(created);
    });
  }

  async update(
    actor: AuthContext,
    id: string,
    input: UpdateEmailTemplateInput,
    meta: RequestMeta = {},
  ): Promise<EmailTemplateDto> {
    assertPermission(actor.role, Permission.EMAIL_TEMPLATES_WRITE);

    return this.prisma.$transaction(async (tx) => {
      const current = await tx.emailTemplate.findFirst({
        where: { id, organizationId: actor.organizationId, deletedAt: null },
      });
      if (!current) {
        throw new NotFoundError("Email template not found", { templateId: id });
      }
      if (actor.role === "REP" && current.createdById !== actor.userId) {
        throw new ForbiddenError("You can only edit templates you created");
      }

      const updated = await tx.emailTemplate.update({
        where: { id: current.id },
        data: {
          ...(input.name !== undefined ? { name: input.name } : {}),
          ...(input.category !== undefined ? { category: input.category } : {}),
          ...(input.subjectTemplate !== undefined
            ? { subjectTemplate: input.subjectTemplate }
            : {}),
          ...(input.bodyHtmlTemplate !== undefined
            ? { bodyHtmlTemplate: sanitizeEmailBodyHtml(input.bodyHtmlTemplate) }
            : {}),
          ...(input.isShared !== undefined ? { isShared: input.isShared } : {}),
        },
      });

      await this.auditLog.record(tx, {
        organizationId: actor.organizationId,
        actorId: actor.userId,
        actorRole: actor.role,
        action: "EMAIL_TEMPLATE_UPDATED",
        entityType: "EMAIL_TEMPLATE",
        entityId: updated.id,
        beforeJson: {
          name: current.name,
          category: current.category,
          isShared: current.isShared,
        },
        afterJson: {
          name: updated.name,
          category: updated.category,
          isShared: updated.isShared,
        },
        ...meta,
      });
      return toDto(updated);
    });
  }

  async softDelete(
    actor: AuthContext,
    id: string,
    meta: RequestMeta = {},
  ): Promise<{ id: string; deletedAt: Date }> {
    assertPermission(actor.role, Permission.EMAIL_TEMPLATES_DELETE);

    return this.prisma.$transaction(async (tx) => {
      const current = await tx.emailTemplate.findFirst({
        where: { id, organizationId: actor.organizationId, deletedAt: null },
      });
      if (!current) {
        throw new NotFoundError("Email template not found", { templateId: id });
      }
      const deletedAt = new Date();
      await tx.emailTemplate.update({
        where: { id: current.id },
        data: { deletedAt, deletedById: actor.userId },
      });

      await this.auditLog.record(tx, {
        organizationId: actor.organizationId,
        actorId: actor.userId,
        actorRole: actor.role,
        action: "EMAIL_TEMPLATE_SOFT_DELETED",
        entityType: "EMAIL_TEMPLATE",
        entityId: current.id,
        beforeJson: { name: current.name, deletedAt: null },
        afterJson: { name: current.name, deletedAt: deletedAt.toISOString() },
        ...meta,
      });
      return { id: current.id, deletedAt };
    });
  }

  async resolveMergeVariables(
    actor: AuthContext,
    entityType?: AiSummaryEntityType,
    entityId?: string,
    quotationId?: string,
  ): Promise<Record<string, string>> {
    const [org, sender] = await Promise.all([
      this.prisma.organization.findUnique({
        where: { id: actor.organizationId },
        select: { name: true },
      }),
      this.prisma.user.findUnique({
        where: { id: actor.userId },
        select: { fullName: true, email: true },
      }),
    ]);

    const vars: Record<string, string> = {
      sender_name: sender?.fullName ?? actor.email,
      sender_email: sender?.email ?? actor.email,
      organization_name: org?.name ?? "BizPilot",
    };

    if (entityType && entityId) {
      const visibilityWhere = await getRepVisibilityWhere(this.prisma, actor);
      if (entityType === "LEAD") {
        const lead = await this.prisma.lead.findFirst({
          where: {
            id: entityId,
            organizationId: actor.organizationId,
            deletedAt: null,
            ...visibilityWhere,
          },
          select: { firstName: true, lastName: true, email: true, companyName: true },
        });
        if (!lead) throw new NotFoundError("Lead not found", { leadId: entityId });
        vars.contact_name = `${lead.firstName} ${lead.lastName}`.trim();
        vars.contact_first_name = lead.firstName;
        vars.contact_email = lead.email ?? "";
        vars.company_name = lead.companyName ?? "";
      } else if (entityType === "CONTACT") {
        const contact = await this.prisma.contact.findFirst({
          where: {
            id: entityId,
            organizationId: actor.organizationId,
            deletedAt: null,
            ...visibilityWhere,
          },
          include: { company: { select: { name: true } } },
        });
        if (!contact) throw new NotFoundError("Contact not found", { contactId: entityId });
        vars.contact_name = `${contact.firstName} ${contact.lastName}`.trim();
        vars.contact_first_name = contact.firstName;
        vars.contact_email = contact.email ?? "";
        vars.company_name = contact.company?.name ?? "";
      } else if (entityType === "DEAL") {
        const deal = await this.prisma.deal.findFirst({
          where: {
            id: entityId,
            organizationId: actor.organizationId,
            deletedAt: null,
            ...visibilityWhere,
          },
          include: {
            company: { select: { name: true } },
            contact: { select: { firstName: true, lastName: true, email: true } },
            quotations: {
              where: { deletedAt: null },
              orderBy: [{ createdAt: "desc" }],
              take: 1,
              select: { quoteNumber: true, grandTotal: true },
            },
          },
        });
        if (!deal) throw new NotFoundError("Deal not found", { dealId: entityId });
        vars.deal_title = deal.title;
        vars.deal_value = (deal.amount ?? deal.value).toFixed(2);
        vars.deal_currency = deal.currency;
        vars.company_name = deal.company?.name ?? "";
        if (deal.contact) {
          vars.contact_name = `${deal.contact.firstName} ${deal.contact.lastName}`.trim();
          vars.contact_first_name = deal.contact.firstName;
          vars.contact_email = deal.contact.email ?? "";
        }
        const latestQuote = deal.quotations[0];
        if (latestQuote) {
          vars.quotation_number = latestQuote.quoteNumber;
          vars.quotation_total = latestQuote.grandTotal.toFixed(2);
        }
      }
    }

    if (quotationId) {
      const quote = await this.prisma.quotation.findFirst({
        where: { id: quotationId, organizationId: actor.organizationId, deletedAt: null },
        select: { quoteNumber: true, grandTotal: true },
      });
      if (quote) {
        vars.quotation_number = quote.quoteNumber;
        vars.quotation_total = quote.grandTotal.toFixed(2);
      }
    }

    return vars;
  }

  async previewRenderedTemplate(
    actor: AuthContext,
    input: PreviewRenderedTemplateInput,
  ): Promise<RenderedTemplatePreview> {
    assertPermission(actor.role, Permission.EMAIL_TEMPLATES_READ);

    let subjectTemplate = input.subjectTemplate ?? "";
    let bodyHtmlTemplate = input.bodyHtmlTemplate ?? "";

    if (input.templateId) {
      const tpl = await this.getById(actor, input.templateId);
      subjectTemplate = tpl.subjectTemplate;
      bodyHtmlTemplate = tpl.bodyHtmlTemplate;
    }

    const baseVars =
      input.entityType && input.entityId
        ? await this.resolveMergeVariables(
            actor,
            input.entityType,
            input.entityId,
            input.quotationId,
          )
        : { ...SAMPLE_MERGE_VARIABLES };

    const variablesUsed: Record<string, string> = {
      ...baseVars,
      ...(input.sampleVariables ?? {}),
    };

    const rendered = this.renderAndSanitize(subjectTemplate, bodyHtmlTemplate, variablesUsed);
    return {
      ...rendered,
      variablesUsed,
    };
  }
}
