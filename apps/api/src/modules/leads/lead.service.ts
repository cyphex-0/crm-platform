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
  LeadDto,
  LeadListFilters,
  LeadOffsetPage,
  LeadOffsetPagination,
  LeadUpdateResult,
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

  private buildWhere(
    organizationId: string,
    filters: LeadListFilters,
  ): Prisma.LeadWhereInput {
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
  ): Promise<{ lead: LeadRecord; match: LeadDuplicateMatch } | null> {
    const conditions: Prisma.LeadWhereInput[] = [];
    if (normalizedEmail) conditions.push({ normalizedEmail });
    if (normalizedPhone) conditions.push({ normalizedPhone });
    if (conditions.length === 0) return null;

    const lead = await tx.lead.findFirst({
      where: {
        organizationId,
        deletedAt: null,
        OR: conditions,
      },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    });
    if (!lead) return null;

    const emailMatched =
      normalizedEmail !== null && lead.normalizedEmail === normalizedEmail;
    const phoneMatched =
      normalizedPhone !== null && lead.normalizedPhone === normalizedPhone;
    return {
      lead,
      match: {
        leadId: lead.id,
        matchType:
          emailMatched && phoneMatched
            ? "EMAIL_AND_PHONE"
            : emailMatched
              ? "EMAIL"
              : "PHONE",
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

    return this.prisma.$transaction(async (tx) => {
      const match = await this.findDuplicate(
        tx,
        actor.organizationId,
        normalizedEmail,
        normalizedPhone,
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

    const normalizedEmail = normalizeOptionalEmail(input.email);
    const normalizedPhone = normalizePhone(input.phone);
    if (input.phone && !normalizedPhone) {
      throw new BadRequestError("Phone must be a valid E.164 number");
    }

    return this.prisma.$transaction(async (tx) => {
      const duplicate = await this.findDuplicate(
        tx,
        actor.organizationId,
        normalizedEmail,
        normalizedPhone,
      );
      if (duplicate) {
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
        if (!existing.ownerId && input.ownerId) data.ownerId = input.ownerId;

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
    const lead = await this.prisma.lead.findFirst({
      where: { id, organizationId: actor.organizationId, deletedAt: null },
    });
    if (!lead) {
      throw new NotFoundError("Lead not found", { leadId: id });
    }
    return toLeadDto(lead);
  }

  async listLeads(
    actor: AuthContext,
    filters: LeadListFilters = {},
    pagination: LeadOffsetPagination = { page: 1, pageSize: 25 },
  ): Promise<LeadOffsetPage> {
    assertPermission(actor.role, Permission.LEADS_READ);
    const page = Math.max(1, Math.trunc(pagination.page ?? 1));
    const pageSize = clampPageSize(pagination.pageSize, this.maxPageSize);
    const where = this.buildWhere(actor.organizationId, filters);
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
    const where = this.buildWhere(actor.organizationId, filters);

    if (pagination.cursor) {
      const cursorRecord = await this.prisma.lead.findFirst({
        where: { id: pagination.cursor, organizationId: actor.organizationId, deletedAt: null },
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
        endCursor: hasNextPage ? items[items.length - 1]?.id ?? null : null,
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
