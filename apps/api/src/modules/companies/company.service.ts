import {
  BadRequestError,
  ConflictError,
  NotFoundError,
  Permission,
  VersionConflictError,
  assertPermission,
  clampPageSize,
} from "@bizpilot/shared";
import type { Prisma, BizPilotPrismaClient } from "@bizpilot/database";
import type { AuthContext } from "../../types/express.d.js";
import { getRepVisibilityWhere } from "../common/rep-visibility.js";
import { mapUniqueViolation, type RequestMeta } from "../common/request-meta.js";
import {
  getDefaultPhoneCountry,
  normalizeOrganizationPhone,
} from "../common/phone-normalization.js";
import type { AuditLogService } from "../audit-recycle/audit-log.service.js";
import type {
  CompanyDeleteResult,
  CompanyDto,
  CompanyLinkInput,
  CompanyListFilters,
  CompanyListResult,
  CompanyPagination,
  CompanyRelatedDeal,
  CreateCompanyInput,
  UpdateCompanyInput,
} from "./company.interface.js";

type CompanyRecord = Prisma.CompanyGetPayload<Record<string, never>>;

function toDto(record: CompanyRecord): CompanyDto {
  return {
    id: record.id,
    organizationId: record.organizationId,
    name: record.name,
    website: record.website,
    industry: record.industry,
    phone: record.phone,
    normalizedPhone: record.normalizedPhone,
    address: record.address,
    notes: record.notes,
    lifecycleStatus: record.lifecycleStatus,
    contractStartDate: record.contractStartDate,
    contractEndDate: record.contractEndDate,
    expectedRenewalAmount: record.expectedRenewalAmount?.toFixed(2) ?? null,
    renewalAlertTierSent: record.renewalAlertTierSent,
    ownerId: record.ownerId,
    version: record.version,
    deletedAt: record.deletedAt,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

function auditJson(record: CompanyDto): Record<string, unknown> {
  return {
    ...record,
    deletedAt: record.deletedAt?.toISOString() ?? null,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
  };
}

export class CompanyService {
  constructor(
    private readonly prisma: BizPilotPrismaClient,
    private readonly auditLog: AuditLogService,
    private readonly maxPageSize: number,
  ) {}

  private async assertOwner(
    tx: Prisma.TransactionClient,
    organizationId: string,
    ownerId?: string | null,
  ) {
    if (!ownerId) return;
    const user = await tx.user.findFirst({
      where: { id: ownerId, organizationId, status: "ACTIVE" },
      select: { id: true },
    });
    if (!user) throw new NotFoundError("Company owner not found in organization", { ownerId });
  }

  private async requireCompany(
    tx: Prisma.TransactionClient,
    actor: AuthContext,
    id: string,
    enforceVisibility = true,
  ): Promise<CompanyRecord> {
    const visibilityWhere = enforceVisibility ? await getRepVisibilityWhere(tx, actor) : {};
    const company = await tx.company.findFirst({
      where: { id, organizationId: actor.organizationId, deletedAt: null, ...visibilityWhere },
    });
    if (!company) throw new NotFoundError("Company not found", { companyId: id });
    return company;
  }

  async create(
    actor: AuthContext,
    input: CreateCompanyInput,
    meta: RequestMeta = {},
  ): Promise<CompanyDto> {
    assertPermission(actor.role, Permission.COMPANIES_WRITE);
    try {
      return await this.prisma.$transaction(async (tx) => {
        await this.assertOwner(tx, actor.organizationId, input.ownerId);
        const defaultPhoneCountry = await getDefaultPhoneCountry(tx, actor.organizationId);
        const normalizedPhone = normalizeOrganizationPhone(input.phone, defaultPhoneCountry);
        if (input.phone && !normalizedPhone) {
          throw new BadRequestError("Invalid phone number format");
        }
        const company = await tx.company.create({
          data: {
            organizationId: actor.organizationId,
            name: input.name,
            normalizedName: input.name.trim().toLowerCase(),
            website: input.website ?? null,
            industry: input.industry ?? null,
            phone: input.phone?.trim() ?? null,
            normalizedPhone,
            address: input.address ?? null,
            notes: input.notes ?? null,
            ownerId: input.ownerId ?? null,
          },
        });
        const dto = toDto(company);
        await this.auditLog.record(tx, {
          organizationId: actor.organizationId,
          actorId: actor.userId,
          actorRole: actor.role,
          action: "COMPANY_CREATED",
          entityType: "COMPANY",
          entityId: company.id,
          afterJson: auditJson(dto),
          ...meta,
        });
        return dto;
      });
    } catch (error) {
      mapUniqueViolation(error, "A company with conflicting unique details already exists");
    }
  }

  async getById(actor: AuthContext, id: string): Promise<CompanyDto> {
    assertPermission(actor.role, Permission.COMPANIES_READ);
    const visibilityWhere = await getRepVisibilityWhere(this.prisma, actor);
    const company = await this.prisma.company.findFirst({
      where: { id, organizationId: actor.organizationId, deletedAt: null, ...visibilityWhere },
    });
    if (!company) throw new NotFoundError("Company not found", { companyId: id });
    return toDto(company);
  }

  async list(
    actor: AuthContext,
    filters: CompanyListFilters = {},
    pagination: CompanyPagination = { page: 1, pageSize: 25 },
  ): Promise<CompanyListResult> {
    assertPermission(actor.role, Permission.COMPANIES_READ);
    const visibilityWhere = await getRepVisibilityWhere(this.prisma, actor);
    const page = Math.max(1, Math.trunc(pagination.page));
    const pageSize = clampPageSize(pagination.pageSize, this.maxPageSize);
    const where: Prisma.CompanyWhereInput = {
      organizationId: actor.organizationId,
      deletedAt: null,
      ...visibilityWhere,
      ...(filters.ownerId ? { ownerId: filters.ownerId } : {}),
      ...(filters.search
        ? {
            OR: [
              { name: { contains: filters.search, mode: "insensitive" } },
              { industry: { contains: filters.search, mode: "insensitive" } },
              { phone: { contains: filters.search, mode: "insensitive" } },
            ],
          }
        : {}),
    };
    const [totalCount, records] = await Promise.all([
      this.prisma.company.count({ where }),
      this.prisma.company.findMany({
        where,
        orderBy: [{ name: "asc" }, { id: "asc" }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);
    return {
      items: records.map(toDto),
      totalCount,
      page,
      pageSize,
      totalPages: totalCount === 0 ? 0 : Math.ceil(totalCount / pageSize),
    };
  }

  async update(
    actor: AuthContext,
    id: string,
    input: UpdateCompanyInput,
    meta: RequestMeta = {},
  ): Promise<CompanyDto> {
    assertPermission(actor.role, Permission.COMPANIES_WRITE);
    try {
      return await this.prisma.$transaction(async (tx) => {
        const current = await this.requireCompany(tx, actor, id);
        if (current.version !== input.version)
          throw new VersionConflictError(input.version, current.version);
        await this.assertOwner(tx, actor.organizationId, input.ownerId);
        const data: Prisma.CompanyUpdateManyMutationInput & { ownerId?: string | null } = {
          version: { increment: 1 },
        };
        if (input.name !== undefined) {
          data.name = input.name;
          data.normalizedName = input.name.trim().toLowerCase();
        }
        if (input.website !== undefined) data.website = input.website;
        if (input.industry !== undefined) data.industry = input.industry;
        if (input.phone !== undefined) {
          const defaultPhoneCountry = await getDefaultPhoneCountry(tx, actor.organizationId);
          const normalizedPhone = normalizeOrganizationPhone(input.phone, defaultPhoneCountry);
          if (input.phone && !normalizedPhone) {
            throw new BadRequestError("Invalid phone number format");
          }
          data.phone = input.phone?.trim() ?? null;
          data.normalizedPhone = normalizedPhone;
        }
        if (input.address !== undefined) data.address = input.address;
        if (input.notes !== undefined) data.notes = input.notes;
        if (input.ownerId !== undefined) data.ownerId = input.ownerId;
        const updatedCount = await tx.company.updateMany({
          where: {
            id,
            organizationId: actor.organizationId,
            deletedAt: null,
            version: input.version,
          },
          data,
        });
        if (updatedCount.count !== 1)
          throw new VersionConflictError(input.version, current.version);
        const updated = await this.requireCompany(tx, actor, id, false);
        const dto = toDto(updated);
        await this.auditLog.record(tx, {
          organizationId: actor.organizationId,
          actorId: actor.userId,
          actorRole: actor.role,
          action: "COMPANY_UPDATED",
          entityType: "COMPANY",
          entityId: id,
          beforeJson: auditJson(toDto(current)),
          afterJson: auditJson(dto),
          ...meta,
        });
        return dto;
      });
    } catch (error) {
      mapUniqueViolation(error, "A company with conflicting unique details already exists");
    }
  }

  async softDelete(
    actor: AuthContext,
    id: string,
    version: number,
    meta: RequestMeta = {},
  ): Promise<CompanyDeleteResult> {
    assertPermission(actor.role, Permission.COMPANIES_DELETE);
    return this.prisma.$transaction(async (tx) => {
      const current = await this.requireCompany(tx, actor, id);
      if (current.version !== version) throw new VersionConflictError(version, current.version);
      const openDealsCount = await tx.deal.count({
        where: {
          organizationId: actor.organizationId,
          companyId: id,
          deletedAt: null,
          status: "OPEN",
          stage: { isClosed: false },
        },
      });
      if (openDealsCount > 0) {
        throw new ConflictError("Cannot delete a company with open active deals", {
          companyId: id,
          openDealsCount,
        });
      }
      const deletedAt = new Date();
      const result = await tx.company.updateMany({
        where: { id, organizationId: actor.organizationId, deletedAt: null, version },
        data: { deletedAt, deletedById: actor.userId, version: { increment: 1 } },
      });
      if (result.count !== 1) throw new VersionConflictError(version, current.version);
      const deleted = { id, deletedAt, version: version + 1 };
      await this.auditLog.record(tx, {
        organizationId: actor.organizationId,
        actorId: actor.userId,
        actorRole: actor.role,
        action: "COMPANY_SOFT_DELETED",
        entityType: "COMPANY",
        entityId: id,
        beforeJson: auditJson(toDto(current)),
        afterJson: deleted,
        ...meta,
      });
      return deleted;
    });
  }

  async listContacts(actor: AuthContext, companyId: string) {
    assertPermission(actor.role, Permission.COMPANIES_READ);
    assertPermission(actor.role, Permission.CONTACTS_READ);
    const visibilityWhere = await getRepVisibilityWhere(this.prisma, actor);
    const company = await this.prisma.company.findFirst({
      where: {
        id: companyId,
        organizationId: actor.organizationId,
        deletedAt: null,
        ...visibilityWhere,
      },
      select: { id: true },
    });
    if (!company) throw new NotFoundError("Company not found", { companyId });
    return this.prisma.contact.findMany({
      where: {
        organizationId: actor.organizationId,
        companyId,
        deletedAt: null,
        ...visibilityWhere,
      },
      orderBy: [{ lastName: "asc" }, { firstName: "asc" }, { id: "asc" }],
    });
  }

  async listDeals(actor: AuthContext, companyId: string): Promise<CompanyRelatedDeal[]> {
    assertPermission(actor.role, Permission.COMPANIES_READ);
    assertPermission(actor.role, Permission.DEALS_READ);
    const visibilityWhere = await getRepVisibilityWhere(this.prisma, actor);
    const company = await this.prisma.company.findFirst({
      where: {
        id: companyId,
        organizationId: actor.organizationId,
        deletedAt: null,
        ...visibilityWhere,
      },
      select: { id: true },
    });
    if (!company) throw new NotFoundError("Company not found", { companyId });
    const deals = await this.prisma.deal.findMany({
      where: {
        organizationId: actor.organizationId,
        companyId,
        deletedAt: null,
        ...visibilityWhere,
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    });
    return deals.map((deal) => ({
      id: deal.id,
      title: deal.title,
      value: deal.value.toString(),
      currency: deal.currency,
      status: deal.status,
      stageId: deal.stageId,
      version: deal.version,
    }));
  }

  async linkContact(
    actor: AuthContext,
    companyId: string,
    contactId: string,
    input: CompanyLinkInput,
    meta: RequestMeta = {},
  ): Promise<void> {
    assertPermission(actor.role, Permission.COMPANIES_WRITE);
    assertPermission(actor.role, Permission.CONTACTS_WRITE);
    return this.prisma.$transaction(async (tx) => {
      const visibilityWhere = await getRepVisibilityWhere(tx, actor);
      await this.requireCompany(tx, actor, companyId);
      const contact = await tx.contact.findFirst({
        where: {
          id: contactId,
          organizationId: actor.organizationId,
          deletedAt: null,
          ...visibilityWhere,
        },
      });
      if (!contact) throw new NotFoundError("Contact not found in organization", { contactId });
      if (contact.version !== input.version)
        throw new VersionConflictError(input.version, contact.version);
      const result = await tx.contact.updateMany({
        where: {
          id: contactId,
          organizationId: actor.organizationId,
          deletedAt: null,
          version: input.version,
        },
        data: { companyId, version: { increment: 1 } },
      });
      if (result.count !== 1) throw new VersionConflictError(input.version, contact.version);
      await this.auditLog.record(tx, {
        organizationId: actor.organizationId,
        actorId: actor.userId,
        actorRole: actor.role,
        action: "CONTACT_LINKED_TO_COMPANY",
        entityType: "CONTACT",
        entityId: contactId,
        beforeJson: { companyId: contact.companyId, version: contact.version },
        afterJson: { companyId, version: contact.version + 1 },
        ...meta,
      });
    });
  }

  async linkDeal(
    actor: AuthContext,
    companyId: string,
    dealId: string,
    input: CompanyLinkInput,
    meta: RequestMeta = {},
  ): Promise<void> {
    assertPermission(actor.role, Permission.COMPANIES_WRITE);
    assertPermission(actor.role, Permission.DEALS_WRITE);
    return this.prisma.$transaction(async (tx) => {
      const visibilityWhere = await getRepVisibilityWhere(tx, actor);
      await this.requireCompany(tx, actor, companyId);
      const deal = await tx.deal.findFirst({
        where: {
          id: dealId,
          organizationId: actor.organizationId,
          deletedAt: null,
          ...visibilityWhere,
        },
      });
      if (!deal) throw new NotFoundError("Deal not found in organization", { dealId });
      if (deal.version !== input.version)
        throw new VersionConflictError(input.version, deal.version);
      const result = await tx.deal.updateMany({
        where: {
          id: dealId,
          organizationId: actor.organizationId,
          deletedAt: null,
          version: input.version,
        },
        data: { companyId, version: { increment: 1 } },
      });
      if (result.count !== 1) throw new VersionConflictError(input.version, deal.version);
      await this.auditLog.record(tx, {
        organizationId: actor.organizationId,
        actorId: actor.userId,
        actorRole: actor.role,
        action: "DEAL_LINKED_TO_COMPANY",
        entityType: "DEAL",
        entityId: dealId,
        beforeJson: { companyId: deal.companyId, version: deal.version },
        afterJson: { companyId, version: deal.version + 1 },
        ...meta,
      });
    });
  }
}
