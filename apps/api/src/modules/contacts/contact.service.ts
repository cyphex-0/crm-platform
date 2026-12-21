import {
  BadRequestError,
  NotFoundError,
  Permission,
  VersionConflictError,
  assertPermission,
  clampPageSize,
  normalizeOptionalEmail,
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
  ContactCompanyLinkInput,
  ContactDeleteResult,
  ContactDto,
  ContactListFilters,
  ContactListResult,
  ContactPagination,
  CreateContactInput,
  UpdateContactInput,
} from "./contact.interface.js";

type ContactRecord = Prisma.ContactGetPayload<Record<string, never>>;

function toDto(record: ContactRecord): ContactDto {
  return {
    id: record.id,
    organizationId: record.organizationId,
    firstName: record.firstName,
    lastName: record.lastName,
    email: record.email,
    normalizedEmail: record.normalizedEmail,
    phone: record.phone,
    normalizedPhone: record.normalizedPhone,
    jobTitle: record.jobTitle,
    companyId: record.companyId,
    ownerId: record.ownerId,
    version: record.version,
    deletedAt: record.deletedAt,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

function auditJson(record: ContactDto): Record<string, unknown> {
  return {
    ...record,
    deletedAt: record.deletedAt?.toISOString() ?? null,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
  };
}

export class ContactService {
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
    if (!user) throw new NotFoundError("Contact owner not found in organization", { ownerId });
  }

  private async assertCompany(
    tx: Prisma.TransactionClient,
    organizationId: string,
    companyId?: string | null,
  ) {
    if (!companyId) return;
    const company = await tx.company.findFirst({
      where: { id: companyId, organizationId, deletedAt: null },
      select: { id: true },
    });
    if (!company) throw new NotFoundError("Company not found in organization", { companyId });
  }

  private async requireContact(
    tx: Prisma.TransactionClient,
    organizationId: string,
    id: string,
  ): Promise<ContactRecord> {
    const contact = await tx.contact.findFirst({ where: { id, organizationId, deletedAt: null } });
    if (!contact) throw new NotFoundError("Contact not found", { contactId: id });
    return contact;
  }

  async create(
    actor: AuthContext,
    input: CreateContactInput,
    meta: RequestMeta = {},
  ): Promise<ContactDto> {
    assertPermission(actor.role, Permission.CONTACTS_WRITE);
    try {
      return await this.prisma.$transaction(async (tx) => {
        const defaultPhoneCountry = await getDefaultPhoneCountry(tx, actor.organizationId);
        await this.assertCompany(tx, actor.organizationId, input.companyId);
        await this.assertOwner(tx, actor.organizationId, input.ownerId);
        const normalizedEmail = normalizeOptionalEmail(input.email);
        const normalizedPhone = normalizeOrganizationPhone(input.phone, defaultPhoneCountry);
        if (input.phone && !normalizedPhone) {
          throw new BadRequestError("Phone must be a valid E.164 number");
        }
        const contact = await tx.contact.create({
          data: {
            organizationId: actor.organizationId,
            firstName: input.firstName,
            lastName: input.lastName,
            fullName: `${input.firstName} ${input.lastName}`.trim(),
            email: input.email ?? null,
            normalizedEmail,
            phone: input.phone?.trim() ?? null,
            normalizedPhone,
            jobTitle: input.jobTitle ?? null,
            companyId: input.companyId ?? null,
            ownerId: input.ownerId ?? null,
          },
        });
        const dto = toDto(contact);
        await this.auditLog.record(tx, {
          organizationId: actor.organizationId,
          actorId: actor.userId,
          actorRole: actor.role,
          action: "CONTACT_CREATED",
          entityType: "CONTACT",
          entityId: contact.id,
          afterJson: auditJson(dto),
          ...meta,
        });
        return dto;
      });
    } catch (error) {
      mapUniqueViolation(error, "A contact with this email already exists in the organization");
    }
  }

  async getById(actor: AuthContext, id: string): Promise<ContactDto> {
    assertPermission(actor.role, Permission.CONTACTS_READ);
    const visibilityWhere = await getRepVisibilityWhere(this.prisma, actor);
    const contact = await this.prisma.contact.findFirst({
      where: { id, organizationId: actor.organizationId, deletedAt: null, ...visibilityWhere },
    });
    if (!contact) throw new NotFoundError("Contact not found", { contactId: id });
    return toDto(contact);
  }

  async list(
    actor: AuthContext,
    filters: ContactListFilters = {},
    pagination: ContactPagination = { page: 1, pageSize: 25 },
  ): Promise<ContactListResult> {
    assertPermission(actor.role, Permission.CONTACTS_READ);
    const visibilityWhere = await getRepVisibilityWhere(this.prisma, actor);
    const page = Math.max(1, Math.trunc(pagination.page));
    const pageSize = clampPageSize(pagination.pageSize, this.maxPageSize);
    const where: Prisma.ContactWhereInput = {
      organizationId: actor.organizationId,
      deletedAt: null,
      ...visibilityWhere,
      ...(filters.companyId ? { companyId: filters.companyId } : {}),
      ...(filters.ownerId ? { ownerId: filters.ownerId } : {}),
      ...(filters.search
        ? {
            OR: [
              { firstName: { contains: filters.search, mode: "insensitive" } },
              { lastName: { contains: filters.search, mode: "insensitive" } },
              { email: { contains: filters.search, mode: "insensitive" } },
              { normalizedEmail: { contains: filters.search.toLowerCase(), mode: "insensitive" } },
              { phone: { contains: filters.search, mode: "insensitive" } },
              { normalizedPhone: { contains: filters.search, mode: "insensitive" } },
            ],
          }
        : {}),
    };
    const [totalCount, records] = await Promise.all([
      this.prisma.contact.count({ where }),
      this.prisma.contact.findMany({
        where,
        orderBy: [{ lastName: "asc" }, { firstName: "asc" }, { id: "asc" }],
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
    input: UpdateContactInput,
    meta: RequestMeta = {},
  ): Promise<ContactDto> {
    assertPermission(actor.role, Permission.CONTACTS_WRITE);
    try {
      return await this.prisma.$transaction(async (tx) => {
        const current = await this.requireContact(tx, actor.organizationId, id);
        if (current.version !== input.version)
          throw new VersionConflictError(input.version, current.version);
        const defaultPhoneCountry = await getDefaultPhoneCountry(tx, actor.organizationId);
        await this.assertCompany(tx, actor.organizationId, input.companyId);
        await this.assertOwner(tx, actor.organizationId, input.ownerId);
        const data: Prisma.ContactUpdateManyMutationInput & {
          companyId?: string | null;
          ownerId?: string | null;
        } = { version: { increment: 1 } };
        const nextFirstName = input.firstName ?? current.firstName;
        const nextLastName = input.lastName ?? current.lastName;
        if (input.firstName !== undefined) data.firstName = input.firstName;
        if (input.lastName !== undefined) data.lastName = input.lastName;
        if (input.firstName !== undefined || input.lastName !== undefined) {
          data.fullName = `${nextFirstName} ${nextLastName}`.trim();
        }
        if (input.email !== undefined) {
          data.email = input.email;
          data.normalizedEmail = normalizeOptionalEmail(input.email);
        }
        if (input.phone !== undefined) {
          const normalizedPhone = normalizeOrganizationPhone(input.phone, defaultPhoneCountry);
          if (input.phone && !normalizedPhone) {
            throw new BadRequestError("Phone must be a valid E.164 number");
          }
          data.phone = input.phone?.trim() ?? null;
          data.normalizedPhone = normalizedPhone;
        }
        if (input.jobTitle !== undefined) data.jobTitle = input.jobTitle;
        if (input.companyId !== undefined) data.companyId = input.companyId;
        if (input.ownerId !== undefined) data.ownerId = input.ownerId;
        const result = await tx.contact.updateMany({
          where: {
            id,
            organizationId: actor.organizationId,
            deletedAt: null,
            version: input.version,
          },
          data,
        });
        if (result.count !== 1) throw new VersionConflictError(input.version, current.version);
        const updated = await this.requireContact(tx, actor.organizationId, id);
        const dto = toDto(updated);
        await this.auditLog.record(tx, {
          organizationId: actor.organizationId,
          actorId: actor.userId,
          actorRole: actor.role,
          action: "CONTACT_UPDATED",
          entityType: "CONTACT",
          entityId: id,
          beforeJson: auditJson(toDto(current)),
          afterJson: auditJson(dto),
          ...meta,
        });
        return dto;
      });
    } catch (error) {
      mapUniqueViolation(error, "A contact with this email already exists in the organization");
    }
  }

  async softDelete(
    actor: AuthContext,
    id: string,
    version: number,
    meta: RequestMeta = {},
  ): Promise<ContactDeleteResult> {
    assertPermission(actor.role, Permission.CONTACTS_DELETE);
    return this.prisma.$transaction(async (tx) => {
      const current = await this.requireContact(tx, actor.organizationId, id);
      if (current.version !== version) throw new VersionConflictError(version, current.version);
      const deletedAt = new Date();
      const result = await tx.contact.updateMany({
        where: { id, organizationId: actor.organizationId, deletedAt: null, version },
        data: { deletedAt, deletedById: actor.userId, version: { increment: 1 } },
      });
      if (result.count !== 1) throw new VersionConflictError(version, current.version);
      const deleted = { id, deletedAt, version: version + 1 };
      await this.auditLog.record(tx, {
        organizationId: actor.organizationId,
        actorId: actor.userId,
        actorRole: actor.role,
        action: "CONTACT_SOFT_DELETED",
        entityType: "CONTACT",
        entityId: id,
        beforeJson: auditJson(toDto(current)),
        afterJson: deleted,
        ...meta,
      });
      return deleted;
    });
  }

  async linkToCompany(
    actor: AuthContext,
    id: string,
    input: ContactCompanyLinkInput,
    meta: RequestMeta = {},
  ): Promise<ContactDto> {
    assertPermission(actor.role, Permission.CONTACTS_WRITE);
    return this.prisma.$transaction(async (tx) => {
      const current = await this.requireContact(tx, actor.organizationId, id);
      if (current.version !== input.version)
        throw new VersionConflictError(input.version, current.version);
      await this.assertCompany(tx, actor.organizationId, input.companyId);
      const result = await tx.contact.updateMany({
        where: {
          id,
          organizationId: actor.organizationId,
          deletedAt: null,
          version: input.version,
        },
        data: { companyId: input.companyId, version: { increment: 1 } },
      });
      if (result.count !== 1) throw new VersionConflictError(input.version, current.version);
      const updated = await this.requireContact(tx, actor.organizationId, id);
      const dto = toDto(updated);
      await this.auditLog.record(tx, {
        organizationId: actor.organizationId,
        actorId: actor.userId,
        actorRole: actor.role,
        action: "CONTACT_COMPANY_LINK_UPDATED",
        entityType: "CONTACT",
        entityId: id,
        beforeJson: auditJson(toDto(current)),
        afterJson: auditJson(dto),
        ...meta,
      });
      return dto;
    });
  }
}
