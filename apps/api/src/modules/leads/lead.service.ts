import {
  BadRequestError,
  ConflictError,
  NotFoundError,
  Permission,
  VersionConflictError,
  assertPermission,
  clampPageSize,
  normalizeOptionalEmail,
  normalizePhone,
  toDecimal,
  type LeadSource,
  type LeadStatus,
} from "@bizpilot/shared";
import { Prisma, type BizPilotPrismaClient } from "@bizpilot/database";
import type { AuthContext } from "../../types/express.d.js";
import type { RequestMeta } from "../common/request-meta.js";
import type { AuditLogService } from "../audit-recycle/audit-log.service.js";
import type {
  CreateLeadInput,
  LeadCreateResult,
  LeadCursorPage,
  LeadCursorPagination,
  LeadDeleteResult,
  LeadConversionResult,
  LeadDto,
  LeadListFilters,
  LeadOffsetPage,
  LeadOffsetPagination,
  LeadUpdateResult,
  ConvertLeadInput,
  UpdateLeadInput,
  LeadDuplicateMatch,
  LeadDedupPolicy,
} from "./lead.interface.js";

type LeadRecord = Prisma.LeadGetPayload<Record<string, never>>;

function toLeadDto(record: LeadRecord): LeadDto {
  return {
    id: record.id,
    organizationId: record.organizationId,
    firstName: record.firstName,
    lastName: record.lastName,
    companyName: record.companyName,
    email: record.email,
    normalizedEmail: record.normalizedEmail,
    phone: record.phone,
    normalizedPhone: record.normalizedPhone,
    status: record.status,
    source: record.source,
    score: record.score,
    estimatedValue: record.estimatedValue?.toString() ?? null,
    notes: record.notes,
    ownerId: record.ownerId,
    convertedAt: record.convertedAt,
    convertedContactId: record.convertedContactId,
    convertedCompanyId: record.convertedCompanyId,
    convertedDealId: record.convertedDealId,
    version: record.version,
    deletedAt: record.deletedAt,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

function leadDtoToAuditJson(record: LeadDto): Record<string, unknown> {
  return {
    id: record.id,
    organizationId: record.organizationId,
    firstName: record.firstName,
    lastName: record.lastName,
    companyName: record.companyName,
    email: record.email,
    normalizedEmail: record.normalizedEmail,
    phone: record.phone,
    normalizedPhone: record.normalizedPhone,
    status: record.status,
    source: record.source,
    score: record.score,
    estimatedValue: record.estimatedValue,
    notes: record.notes,
    ownerId: record.ownerId,
    convertedAt: record.convertedAt?.toISOString() ?? null,
    convertedContactId: record.convertedContactId,
    convertedCompanyId: record.convertedCompanyId,
    convertedDealId: record.convertedDealId,
    version: record.version,
    deletedAt: record.deletedAt?.toISOString() ?? null,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
  };
}

export class LeadService {
  constructor(
    private readonly prisma: BizPilotPrismaClient,
    private readonly auditLog: AuditLogService,
    private readonly maxPageSize: number,
  ) {}

  private buildWhere(organizationId: string, filters: LeadListFilters): Prisma.LeadWhereInput {
    const where: Prisma.LeadWhereInput = {
      organizationId,
      deletedAt: null,
    };

    if (filters.status) where.status = filters.status;
    if (filters.source) where.source = filters.source;
    if (filters.ownerId) where.ownerId = filters.ownerId;

    if (filters.search?.trim()) {
      const search = filters.search.trim();
      // Prisma `contains` filters are designed to work with PostgreSQL `pg_trgm` indexes.
      where.OR = [
        { firstName: { contains: search, mode: "insensitive" } },
        { lastName: { contains: search, mode: "insensitive" } },
        { companyName: { contains: search, mode: "insensitive" } },
        { email: { contains: search, mode: "insensitive" } },
        { normalizedEmail: { contains: search.toLowerCase(), mode: "insensitive" } },
        { phone: { contains: search, mode: "insensitive" } },
        { normalizedPhone: { contains: search, mode: "insensitive" } },
      ];
    }

    if (
      filters.createdAfter ||
      filters.createdBefore ||
      filters.updatedAfter ||
      filters.updatedBefore
    ) {
      where.createdAt = {
        gte: filters.createdAfter,
        lte: filters.createdBefore,
      };
      where.updatedAt = {
        gte: filters.updatedAfter,
        lte: filters.updatedBefore,
      };
    }

    if (filters.minScore !== undefined || filters.maxScore !== undefined) {
      where.score = {
        gte: filters.minScore,
        lte: filters.maxScore,
      };
    }

    return where;
  }

  async getLeadVisibilityWhere(actor: AuthContext): Promise<{ ownerId?: string }> {
    if (actor.role !== "REP") return {};

    const settings = await this.prisma.organizationSettings.findUnique({
      where: { organizationId: actor.organizationId },
      select: { repVisibilityScope: true },
    });
    if (!settings) {
      throw new NotFoundError("Organization settings not found");
    }

    return settings.repVisibilityScope === "OWN_ASSIGNED" ? { ownerId: actor.userId } : {};
  }

  private buildOrderBy(filters: LeadListFilters): Prisma.LeadOrderByWithRelationInput[] {
    const direction = filters.sortDirection ?? "desc";
    const field = filters.sortBy ?? "createdAt";
    return [{ [field]: direction }, { id: "asc" }];
  }

  private async assertOwnerInOrganization(
    tx: Prisma.TransactionClient,
    organizationId: string,
    ownerId: string | null | undefined,
  ): Promise<void> {
    if (!ownerId) return;
    const owner = await tx.user.findFirst({
      where: { id: ownerId, organizationId, status: "ACTIVE" },
      select: { id: true },
    });
    if (!owner) {
      throw new NotFoundError("Lead owner not found in organization", { ownerId });
    }
  }

  private async findDuplicate(
    tx: Prisma.TransactionClient,
    organizationId: string,
    normalizedEmail: string | null,
    normalizedPhone: string | null,
    ownerIdScope?: string,
  ): Promise<{ lead: LeadRecord; match: LeadDuplicateMatch } | null> {
    const conditions: Prisma.LeadWhereInput[] = [];
    if (normalizedEmail) conditions.push({ normalizedEmail });
    if (normalizedPhone) conditions.push({ normalizedPhone });
    if (conditions.length === 0) return null;

    const lead = await tx.lead.findFirst({
      where: {
        organizationId,
        deletedAt: null,
        ...(ownerIdScope ? { ownerId: ownerIdScope } : {}),
        OR: conditions,
      },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    });
    if (!lead) return null;

    const emailMatched = normalizedEmail !== null && lead.normalizedEmail === normalizedEmail;
    const phoneMatched = normalizedPhone !== null && lead.normalizedPhone === normalizedPhone;
    return {
      lead,
      match: {
        leadId: lead.id,
        matchType:
          emailMatched && phoneMatched ? "EMAIL_AND_PHONE" : emailMatched ? "EMAIL" : "PHONE",
        matchedNormalizedEmail: emailMatched ? lead.normalizedEmail : null,
        matchedNormalizedPhone: phoneMatched ? lead.normalizedPhone : null,
      },
    };
  }

  async checkLeadDuplicate(
    actor: AuthContext,
    input: Pick<CreateLeadInput, "email" | "phone">,
  ): Promise<LeadDuplicateMatch | null> {
    assertPermission(actor.role, Permission.LEADS_READ);
    const normalizedEmail = normalizeOptionalEmail(input.email);
    const normalizedPhone = normalizePhone(input.phone);

    if (input.phone && !normalizedPhone) {
      throw new BadRequestError("Phone must be a valid E.164 number");
    }
    const visibilityWhere = await this.getLeadVisibilityWhere(actor);

    return this.prisma.$transaction(async (tx) => {
      const match = await this.findDuplicate(
        tx,
        actor.organizationId,
        normalizedEmail,
        normalizedPhone,
        visibilityWhere.ownerId,
      );
      return match?.match ?? null;
    });
  }

  async createLead(
    actor: AuthContext,
    input: CreateLeadInput,
    meta: RequestMeta = {},
  ): Promise<LeadCreateResult> {
    assertPermission(actor.role, Permission.LEADS_WRITE);
    const requestedStatus: unknown = input.status;
    if (requestedStatus === "CONVERTED") {
      throw new ConflictError("Lead status can only be set to CONVERTED by conversion");
    }

    const normalizedEmail = normalizeOptionalEmail(input.email);
    const normalizedPhone = normalizePhone(input.phone);
    if (input.phone && !normalizedPhone) {
      throw new BadRequestError("Phone must be a valid E.164 number");
    }
    const visibilityWhere = await this.getLeadVisibilityWhere(actor);

    return this.prisma.$transaction(async (tx) => {
      const duplicate = await this.findDuplicate(
        tx,
        actor.organizationId,
        normalizedEmail,
        normalizedPhone,
      );
      if (duplicate) {
        if (visibilityWhere.ownerId && duplicate.lead.ownerId !== visibilityWhere.ownerId) {
          throw new ConflictError("A lead already matches this email or phone");
        }

        const policy: LeadDedupPolicy = input.dedupPolicy ?? "SKIP";
        if (policy === "ERROR") {
          throw new ConflictError("A lead already matches this email or phone", {
            duplicateMatch: duplicate.match,
          });
        }
        if (policy === "SKIP") {
          const lead = toLeadDto(duplicate.lead);
          const dedup = {
            action: "SKIPPED" as const,
            matchedLeadId: duplicate.lead.id,
            match: duplicate.match,
            lead,
          };
          return {
            lead,
            dedupAction: dedup.action,
            matchedLeadId: dedup.matchedLeadId,
            duplicateMatch: dedup.match,
            dedup,
          };
        }

        const existing = duplicate.lead;
        const data: Prisma.LeadUpdateManyMutationInput & {
          email?: string | null;
          normalizedEmail?: string | null;
          phone?: string | null;
          normalizedPhone?: string | null;
          companyName?: string | null;
          estimatedValue?: Prisma.Decimal | null;
          ownerId?: string | null;
        } = { version: { increment: 1 } };

        if (!existing.firstName.trim() && input.firstName.trim()) data.firstName = input.firstName;
        if (!existing.lastName.trim() && input.lastName.trim()) data.lastName = input.lastName;
        if (!existing.companyName?.trim() && input.companyName?.trim()) {
          data.companyName = input.companyName.trim();
        }
        if (!existing.email && input.email) {
          data.email = input.email.trim();
          data.normalizedEmail = normalizedEmail;
        }
        if (!existing.phone && normalizedPhone) {
          data.phone = normalizedPhone;
          data.normalizedPhone = normalizedPhone;
        }
        if (existing.score === 0 && input.score && input.score > 0) data.score = input.score;
        if (existing.estimatedValue === null && input.estimatedValue) {
          data.estimatedValue = toDecimal(input.estimatedValue);
        }
        if (!existing.notes?.trim() && input.notes?.trim()) data.notes = input.notes.trim();
        if (!existing.ownerId && input.ownerId) {
          await this.assertOwnerInOrganization(tx, actor.organizationId, input.ownerId);
          data.ownerId = input.ownerId;
        }

        const mergedCount = await tx.lead.updateMany({
          where: {
            id: existing.id,
            organizationId: actor.organizationId,
            deletedAt: null,
            version: existing.version,
          },
          data,
        });
        if (mergedCount.count !== 1) {
          throw new ConflictError("Lead changed while duplicate information was being merged");
        }

        const merged = await tx.lead.findFirst({
          where: { id: existing.id, organizationId: actor.organizationId, deletedAt: null },
        });
        if (!merged) {
          throw new ConflictError("Lead changed while duplicate information was being merged");
        }

        await this.auditLog.record(tx, {
          organizationId: actor.organizationId,
          actorId: actor.userId,
          actorRole: actor.role,
          action: "LEAD_DUPLICATE_MERGED",
          entityType: "LEAD",
          entityId: existing.id,
          beforeJson: leadDtoToAuditJson(toLeadDto(existing)),
          afterJson: leadDtoToAuditJson(toLeadDto(merged)),
          ...meta,
        });

        const lead = toLeadDto(merged);
        const dedup = {
          action: "MERGED" as const,
          matchedLeadId: existing.id,
          match: duplicate.match,
          lead,
        };
        return {
          lead,
          dedupAction: dedup.action,
          matchedLeadId: dedup.matchedLeadId,
          duplicateMatch: dedup.match,
          dedup,
        };
      }

      await this.assertOwnerInOrganization(tx, actor.organizationId, input.ownerId);

      const lead = await tx.lead.create({
        data: {
          organizationId: actor.organizationId,
          firstName: input.firstName,
          lastName: input.lastName,
          companyName: input.companyName ?? null,
          email: input.email ?? null,
          normalizedEmail,
          phone: input.phone ?? null,
          normalizedPhone,
          status: input.status,
          source: input.source,
          score: input.score ?? 0,
          estimatedValue:
            input.estimatedValue !== undefined && input.estimatedValue !== null
              ? toDecimal(input.estimatedValue)
              : null,
          notes: input.notes ?? null,
          ownerId: input.ownerId ?? null,
        },
      });

      await this.auditLog.record(tx, {
        organizationId: actor.organizationId,
        actorId: actor.userId,
        actorRole: actor.role,
        action: "LEAD_CREATED",
        entityType: "LEAD",
        entityId: lead.id,
        beforeJson: null,
        afterJson: leadDtoToAuditJson(toLeadDto(lead)),
        ...meta,
      });

      const leadDto = toLeadDto(lead);
      const dedup = {
        action: "CREATED" as const,
        matchedLeadId: null,
        match: null,
        lead: leadDto,
      };
      return {
        lead: leadDto,
        dedupAction: dedup.action,
        matchedLeadId: null,
        duplicateMatch: null,
        dedup,
      };
    });
  }

  async getLeadById(actor: AuthContext, id: string): Promise<LeadDto> {
    assertPermission(actor.role, Permission.LEADS_READ);
    const visibilityWhere = await this.getLeadVisibilityWhere(actor);
    const lead = await this.prisma.lead.findFirst({
      where: { id, organizationId: actor.organizationId, deletedAt: null, ...visibilityWhere },
    });
    if (!lead) {
      throw new NotFoundError("Lead not found", { leadId: id });
    }
    return toLeadDto(lead);
  }

  async convertLeadToDeal(
    actor: AuthContext,
    id: string,
    input: ConvertLeadInput,
    meta: RequestMeta = {},
  ): Promise<LeadConversionResult> {
    assertPermission(actor.role, Permission.LEADS_CONVERT);
    assertPermission(actor.role, Permission.DEALS_WRITE);

    return this.prisma.$transaction(async (tx) => {
      const lockedLead = await tx.$queryRaw<
        Array<{ id: string; deletedAt: Date | null }>
      >(Prisma.sql`
        SELECT "id", "deletedAt"
        FROM "Lead"
        WHERE "id" = ${id}::uuid
          AND "organizationId" = ${actor.organizationId}::uuid
        FOR UPDATE
      `);
      const locked = lockedLead[0];
      if (!locked) {
        throw new NotFoundError("Lead not found", { leadId: id });
      }
      if (locked.deletedAt !== null) {
        throw new ConflictError("Deleted leads cannot be converted", { leadId: id });
      }

      const current = await tx.lead.findFirst({
        where: { id, organizationId: actor.organizationId, deletedAt: null },
      });
      if (!current) {
        throw new NotFoundError("Lead not found", { leadId: id });
      }
      if (current.convertedAt !== null || current.status === "CONVERTED") {
        throw new ConflictError("Lead has already been converted", { leadId: id });
      }
      if (input.version !== undefined && current.version !== input.version) {
        throw new VersionConflictError(input.version, current.version);
      }

      const stage = await tx.pipelineStage.findFirst({
        where: {
          id: input.stageId,
          organizationId: actor.organizationId,
          isActive: true,
        },
        select: { id: true },
      });
      if (!stage) {
        throw new NotFoundError("Active pipeline stage not found in organization", {
          stageId: input.stageId,
        });
      }

      const ownerId = input.ownerId === undefined ? current.ownerId : input.ownerId;
      await this.assertOwnerInOrganization(tx, actor.organizationId, ownerId);

      let companyId: string | null = null;
      const companyName = current.companyName?.trim();
      const identityLockKeys = [
        ...(companyName ? [`${actor.organizationId}:company:${companyName.toLowerCase()}`] : []),
        ...(current.normalizedEmail
          ? [`${actor.organizationId}:contact:email:${current.normalizedEmail}`]
          : []),
        ...(current.normalizedPhone
          ? [`${actor.organizationId}:contact:phone:${current.normalizedPhone}`]
          : []),
      ].sort();

      for (const identityLockKey of identityLockKeys) {
        await tx.$executeRaw(Prisma.sql`
          SELECT pg_advisory_xact_lock(hashtextextended(${identityLockKey}, 0))
        `);
      }

      if (companyName) {
        const existingCompany = await tx.company.findFirst({
          where: {
            organizationId: actor.organizationId,
            name: { equals: companyName, mode: "insensitive" },
            deletedAt: null,
          },
          select: { id: true },
        });
        if (existingCompany) {
          companyId = existingCompany.id;
        } else {
          const company = await tx.company.create({
            data: {
              organizationId: actor.organizationId,
              name: companyName,
              phone: current.phone,
              normalizedPhone: current.normalizedPhone,
              ownerId,
            },
          });
          companyId = company.id;
          await this.auditLog.record(tx, {
            organizationId: actor.organizationId,
            actorId: actor.userId,
            actorRole: actor.role,
            action: "COMPANY_CREATED_FROM_LEAD",
            entityType: "COMPANY",
            entityId: company.id,
            beforeJson: null,
            afterJson: {
              id: company.id,
              name: company.name,
              ownerId: company.ownerId,
            },
            ...meta,
          });
        }
      }

      let contactId: string | null = null;
      const contactMatches: Prisma.ContactWhereInput[] = [];
      if (current.normalizedEmail) {
        contactMatches.push({ normalizedEmail: current.normalizedEmail });
      }
      if (current.normalizedPhone) {
        contactMatches.push({ normalizedPhone: current.normalizedPhone });
      }
      if (contactMatches.length > 0) {
        const existingContact = await tx.contact.findFirst({
          where: {
            organizationId: actor.organizationId,
            deletedAt: null,
            OR: contactMatches,
          },
          orderBy: [{ createdAt: "asc" }, { id: "asc" }],
          select: { id: true },
        });
        if (existingContact) {
          contactId = existingContact.id;
        }
      }
      if (!contactId) {
        const contact = await tx.contact.create({
          data: {
            organizationId: actor.organizationId,
            firstName: current.firstName,
            lastName: current.lastName,
            email: current.email,
            normalizedEmail: current.normalizedEmail,
            phone: current.phone,
            normalizedPhone: current.normalizedPhone,
            companyId,
            ownerId,
          },
        });
        contactId = contact.id;
        await this.auditLog.record(tx, {
          organizationId: actor.organizationId,
          actorId: actor.userId,
          actorRole: actor.role,
          action: "CONTACT_CREATED_FROM_LEAD",
          entityType: "CONTACT",
          entityId: contact.id,
          beforeJson: null,
          afterJson: {
            id: contact.id,
            firstName: contact.firstName,
            lastName: contact.lastName,
            normalizedEmail: contact.normalizedEmail,
            normalizedPhone: contact.normalizedPhone,
            companyId: contact.companyId,
            ownerId: contact.ownerId,
          },
          ...meta,
        });
      }

      const defaultTitle = `${current.firstName} ${current.lastName}`.trim();
      const title = input.title ?? defaultTitle.slice(0, 160).trimEnd();
      const value = toDecimal(input.value ?? current.estimatedValue?.toString() ?? "0");
      const deal = await tx.deal.create({
        data: {
          organizationId: actor.organizationId,
          title,
          value,
          currency: input.currency ?? "USD",
          expectedCloseDate: input.expectedCloseDate ?? null,
          stageId: stage.id,
          companyId,
          contactId,
          ownerId,
        },
      });
      await this.auditLog.record(tx, {
        organizationId: actor.organizationId,
        actorId: actor.userId,
        actorRole: actor.role,
        action: "DEAL_CREATED_FROM_LEAD",
        entityType: "DEAL",
        entityId: deal.id,
        beforeJson: null,
        afterJson: {
          id: deal.id,
          title: deal.title,
          value: deal.value.toString(),
          currency: deal.currency,
          stageId: deal.stageId,
          companyId: deal.companyId,
          contactId: deal.contactId,
          ownerId: deal.ownerId,
        },
        ...meta,
      });

      const updatedCount = await tx.lead.updateMany({
        where: {
          id,
          organizationId: actor.organizationId,
          deletedAt: null,
          version: current.version,
        },
        data: {
          convertedAt: new Date(),
          convertedCompanyId: companyId,
          convertedContactId: contactId,
          convertedDealId: deal.id,
          status: "CONVERTED",
          version: { increment: 1 },
        },
      });
      if (updatedCount.count !== 1) {
        throw new ConflictError("Lead changed while it was being converted", { leadId: id });
      }

      const updatedLead = await tx.lead.findFirst({
        where: { id, organizationId: actor.organizationId, deletedAt: null },
      });
      if (!updatedLead) {
        throw new ConflictError("Lead changed while it was being converted", { leadId: id });
      }
      await this.auditLog.record(tx, {
        organizationId: actor.organizationId,
        actorId: actor.userId,
        actorRole: actor.role,
        action: "LEAD_CONVERTED",
        entityType: "LEAD",
        entityId: id,
        beforeJson: leadDtoToAuditJson(toLeadDto(current)),
        afterJson: leadDtoToAuditJson(toLeadDto(updatedLead)),
        ...meta,
      });

      return {
        lead: toLeadDto(updatedLead),
        companyId,
        contactId,
        deal: {
          id: deal.id,
          organizationId: deal.organizationId,
          title: deal.title,
          value: deal.value.toString(),
          currency: deal.currency,
          status: deal.status,
          expectedCloseDate: deal.expectedCloseDate,
          stageId: deal.stageId,
          companyId: deal.companyId,
          contactId: deal.contactId,
          ownerId: deal.ownerId,
          version: deal.version,
          deletedAt: deal.deletedAt,
          createdAt: deal.createdAt,
          updatedAt: deal.updatedAt,
        },
      };
    });
  }

  async listLeads(
    actor: AuthContext,
    filters: LeadListFilters = {},
    pagination: LeadOffsetPagination = { page: 1, pageSize: 25 },
  ): Promise<LeadOffsetPage> {
    assertPermission(actor.role, Permission.LEADS_READ);
    const page = Math.max(1, Math.trunc(pagination.page ?? 1));
    const pageSize = clampPageSize(pagination.pageSize, this.maxPageSize);
    const visibilityWhere = await this.getLeadVisibilityWhere(actor);
    const where = { ...this.buildWhere(actor.organizationId, filters), ...visibilityWhere };
    const orderBy = this.buildOrderBy(filters);

    const [totalCount, records] = await Promise.all([
      this.prisma.lead.count({ where }),
      this.prisma.lead.findMany({
        where,
        orderBy,
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);

    return {
      items: records.map(toLeadDto),
      totalCount,
      page,
      pageSize,
      totalPages: totalCount === 0 ? 0 : Math.ceil(totalCount / pageSize),
    };
  }

  async searchLeads(
    actor: AuthContext,
    search: string,
    filters: LeadListFilters = {},
    pagination: LeadOffsetPagination = { page: 1, pageSize: 25 },
  ): Promise<LeadOffsetPage> {
    return this.listLeads(actor, { ...filters, search }, pagination);
  }

  async listLeadsByCursor(
    actor: AuthContext,
    filters: LeadListFilters = {},
    pagination: LeadCursorPagination = { limit: 25 },
  ): Promise<LeadCursorPage> {
    assertPermission(actor.role, Permission.LEADS_READ);
    const limit = clampPageSize(pagination.limit, this.maxPageSize);
    const visibilityWhere = await this.getLeadVisibilityWhere(actor);
    const where = { ...this.buildWhere(actor.organizationId, filters), ...visibilityWhere };

    if (pagination.cursor) {
      const cursorRecord = await this.prisma.lead.findFirst({
        where: {
          id: pagination.cursor,
          organizationId: actor.organizationId,
          deletedAt: null,
          ...visibilityWhere,
        },
        select: { id: true, createdAt: true },
      });
      if (!cursorRecord) {
        throw new ConflictError("Invalid lead cursor");
      }
    }

    const records = await this.prisma.lead.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { id: "asc" }],
      cursor: pagination.cursor ? { id: pagination.cursor } : undefined,
      take: limit + 1,
    });
    const hasNextPage = records.length > limit;
    const items = hasNextPage ? records.slice(0, limit) : records;
    const totalCount = await this.prisma.lead.count({ where });

    return {
      items: items.map(toLeadDto),
      totalCount,
      pageInfo: {
        hasNextPage,
        endCursor: hasNextPage ? (items[items.length - 1]?.id ?? null) : null,
      },
    };
  }

  async updateLead(
    actor: AuthContext,
    id: string,
    input: UpdateLeadInput,
    meta: RequestMeta = {},
  ): Promise<LeadUpdateResult> {
    assertPermission(actor.role, Permission.LEADS_WRITE);
    const requestedStatus: unknown = input.status;
    if (requestedStatus === "CONVERTED") {
      throw new ConflictError("Lead status can only be set to CONVERTED by conversion");
    }

    return this.prisma.$transaction(async (tx) => {
      const current = await tx.lead.findFirst({
        where: { id, organizationId: actor.organizationId, deletedAt: null },
      });
      if (!current) {
        throw new NotFoundError("Lead not found", { leadId: id });
      }
      if (current.version !== input.version) {
        throw new VersionConflictError(input.version, current.version);
      }
      if (
        (current.convertedAt !== null || current.status === "CONVERTED") &&
        input.status !== undefined
      ) {
        throw new ConflictError("A converted lead's status cannot be changed", { leadId: id });
      }

      await this.assertOwnerInOrganization(tx, actor.organizationId, input.ownerId);

      const data: Prisma.LeadUpdateManyMutationInput & {
        ownerId?: string | null;
      } = { version: { increment: 1 } };
      if (input.firstName !== undefined) data.firstName = input.firstName;
      if (input.lastName !== undefined) data.lastName = input.lastName;
      if (input.companyName !== undefined) data.companyName = input.companyName;
      if (input.email !== undefined) {
        data.email = input.email;
        data.normalizedEmail = normalizeOptionalEmail(input.email);
      }
      if (input.phone !== undefined) {
        data.phone = input.phone;
        data.normalizedPhone = normalizePhone(input.phone);
      }
      if (input.status !== undefined) data.status = input.status as LeadStatus;
      if (input.source !== undefined) data.source = input.source as LeadSource;
      if (input.score !== undefined) data.score = input.score;
      if (input.estimatedValue !== undefined) {
        data.estimatedValue =
          input.estimatedValue === null ? null : toDecimal(input.estimatedValue);
      }
      if (input.notes !== undefined) data.notes = input.notes;
      if (input.ownerId !== undefined) data.ownerId = input.ownerId;

      const updatedCount = await tx.lead.updateMany({
        where: {
          id,
          organizationId: actor.organizationId,
          deletedAt: null,
          version: input.version,
        },
        data,
      });
      if (updatedCount.count !== 1) {
        const latest = await tx.lead.findFirst({
          where: { id, organizationId: actor.organizationId, deletedAt: null },
          select: { version: true },
        });
        throw new VersionConflictError(input.version, latest?.version ?? current.version);
      }

      const updated = await tx.lead.findFirst({
        where: { id, organizationId: actor.organizationId, deletedAt: null },
      });
      if (!updated) {
        throw new ConflictError("Lead changed during update");
      }

      await this.auditLog.record(tx, {
        organizationId: actor.organizationId,
        actorId: actor.userId,
        actorRole: actor.role,
        action: "LEAD_UPDATED",
        entityType: "LEAD",
        entityId: id,
        beforeJson: leadDtoToAuditJson(toLeadDto(current)),
        afterJson: leadDtoToAuditJson(toLeadDto(updated)),
        ...meta,
      });

      return { lead: toLeadDto(updated) };
    });
  }

  async softDeleteLead(
    actor: AuthContext,
    id: string,
    version: number,
    meta: RequestMeta = {},
  ): Promise<LeadDeleteResult> {
    assertPermission(actor.role, Permission.LEADS_DELETE);

    return this.prisma.$transaction(async (tx) => {
      const current = await tx.lead.findFirst({
        where: { id, organizationId: actor.organizationId, deletedAt: null },
      });
      if (!current) {
        throw new NotFoundError("Lead not found", { leadId: id });
      }
      if (current.version !== version) {
        throw new VersionConflictError(version, current.version);
      }

      const deletedAt = new Date();
      const deleted = await tx.lead.updateMany({
        where: {
          id,
          organizationId: actor.organizationId,
          deletedAt: null,
          version,
        },
        data: { deletedAt, version: { increment: 1 } },
      });
      if (deleted.count !== 1) {
        throw new ConflictError("Lead changed while it was being deleted");
      }

      await this.auditLog.record(tx, {
        organizationId: actor.organizationId,
        actorId: actor.userId,
        actorRole: actor.role,
        action: "LEAD_SOFT_DELETED",
        entityType: "LEAD",
        entityId: id,
        beforeJson: leadDtoToAuditJson(toLeadDto(current)),
        afterJson: { deletedAt: deletedAt.toISOString(), version: version + 1 },
        ...meta,
      });

      return { id, deletedAt, version: version + 1 };
    });
  }
}
