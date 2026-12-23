import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  Permission,
  VersionConflictError,
  assertPermission,
  clampPageSize,
  convertToBaseCurrency,
  normalizeOptionalEmail,
  roundMoney,
  toDecimal,
  type LeadSource,
  type LeadStatus,
} from "@bizpilot/shared";
import { Prisma, type BizPilotPrismaClient } from "@bizpilot/database";
import type { AuthContext } from "../../types/express.d.js";
import {
  isPrismaUniqueViolation,
  mapUniqueViolation,
  type DbExecutor,
  type RequestMeta,
} from "../common/request-meta.js";
import {
  getDefaultPhoneCountry,
  normalizeOrganizationPhone,
  parseDefaultPhoneCountry,
} from "../common/phone-normalization.js";
import type { AuditLogService } from "../audit-recycle/audit-log.service.js";
import type { NotificationDto } from "../notifications/notification.interface.js";
import type { NotificationService } from "../notifications/notification.service.js";
import type { RoutingService } from "../routing/routing.service.js";
import type { LeadScoringService } from "../scoring-risk/lead-scoring.service.js";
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
  CrossEntityLeadDuplicateMatch,
  LeadDedupPolicy,
  BulkLeadItemResult,
  BulkLeadOperationResult,
} from "./lead.interface.js";

type LeadRecord = Prisma.LeadGetPayload<Record<string, never>>;
type LeadDuplicateLookup =
  { entityType: "LEAD"; lead: LeadRecord; match: LeadDuplicateMatch } | { entityType: "CONTACT" };

function computeScoreTier(
  score: number,
  hotThreshold: number,
  warmThreshold: number,
): "HOT" | "WARM" | "COLD" {
  if (score >= hotThreshold) return "HOT";
  if (score >= warmThreshold) return "WARM";
  return "COLD";
}

function buildFullName(firstName: string, lastName: string): string {
  return `${firstName} ${lastName}`.trim();
}

function toLeadDto(record: LeadRecord): LeadDto {
  return {
    id: record.id,
    organizationId: record.organizationId,
    firstName: record.firstName,
    lastName: record.lastName,
    fullName: record.fullName ?? buildFullName(record.firstName, record.lastName),
    jobTitle: record.jobTitle,
    companyName: record.companyName,
    customSourceLabel: record.customSourceLabel,
    email: record.email,
    normalizedEmail: record.normalizedEmail,
    phone: record.phone,
    normalizedPhone: record.normalizedPhone,
    status: record.status,
    source: record.source,
    score: record.score,
    scoreTier: record.scoreTier,
    scoreBreakdownJson:
      record.scoreBreakdownJson &&
      typeof record.scoreBreakdownJson === "object" &&
      !Array.isArray(record.scoreBreakdownJson)
        ? (record.scoreBreakdownJson as Record<string, unknown>)
        : null,
    estimatedValue: record.estimatedValue?.toString() ?? null,
    notes: record.notes,
    notesSummary: record.notesSummary,
    tags: record.tags,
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
    fullName: record.fullName,
    jobTitle: record.jobTitle,
    companyName: record.companyName,
    customSourceLabel: record.customSourceLabel,
    email: record.email,
    normalizedEmail: record.normalizedEmail,
    phone: record.phone,
    normalizedPhone: record.normalizedPhone,
    status: record.status,
    source: record.source,
    score: record.score,
    scoreTier: record.scoreTier,
    estimatedValue: record.estimatedValue,
    notes: record.notes,
    notesSummary: record.notesSummary,
    tags: record.tags,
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
    private readonly routingService?: RoutingService,
    private readonly notificationService?: NotificationService,
    private readonly leadScoringService?: LeadScoringService,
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

    if (filters.createdAfter || filters.createdBefore) {
      where.createdAt = {
        ...(filters.createdAfter ? { gte: filters.createdAfter } : {}),
        ...(filters.createdBefore ? { lte: filters.createdBefore } : {}),
      };
    }

    if (filters.updatedAfter || filters.updatedBefore) {
      where.updatedAt = {
        ...(filters.updatedAfter ? { gte: filters.updatedAfter } : {}),
        ...(filters.updatedBefore ? { lte: filters.updatedBefore } : {}),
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
    tx: DbExecutor,
    organizationId: string,
    normalizedEmail: string | null,
    normalizedPhone: string | null,
    ownerIdScope?: string,
  ): Promise<LeadDuplicateLookup | null> {
    const conditions: Prisma.LeadWhereInput[] = [];
    if (normalizedEmail) conditions.push({ normalizedEmail });
    if (normalizedPhone) conditions.push({ normalizedPhone });
    if (conditions.length === 0) return null;

    const contactConditions: Prisma.ContactWhereInput[] = [];
    if (normalizedEmail) contactConditions.push({ normalizedEmail });
    if (normalizedPhone) contactConditions.push({ normalizedPhone });

    const [leads, contact] = await Promise.all([
      tx.lead.findMany({
        where: {
          organizationId,
          deletedAt: null,
          ...(ownerIdScope ? { ownerId: ownerIdScope } : {}),
          OR: conditions,
        },
        orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      }),
      tx.contact.findFirst({
        where: {
          organizationId,
          deletedAt: null,
          ...(ownerIdScope ? { ownerId: ownerIdScope } : {}),
          OR: contactConditions,
        },
        orderBy: [{ createdAt: "asc" }, { id: "asc" }],
        select: { id: true },
      }),
    ]);
    const lead = leads[0];

    if (lead) {
      const emailMatched = normalizedEmail !== null && lead.normalizedEmail === normalizedEmail;
      const phoneMatched = normalizedPhone !== null && lead.normalizedPhone === normalizedPhone;
      return {
        entityType: "LEAD",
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

    return contact ? { entityType: "CONTACT" } : null;
  }

  async findLeadDuplicates(
    actor: AuthContext,
    input: Pick<CreateLeadInput, "email" | "phone">,
  ): Promise<CrossEntityLeadDuplicateMatch[]> {
    assertPermission(actor.role, Permission.LEADS_READ);
    assertPermission(actor.role, Permission.CONTACTS_READ);
    const normalizedEmail = normalizeOptionalEmail(input.email);
    const visibilityWhere = await this.getLeadVisibilityWhere(actor);

    return this.prisma.$transaction(async (tx) => {
      const defaultPhoneCountry = input.phone
        ? await getDefaultPhoneCountry(tx, actor.organizationId)
        : undefined;
      const normalizedPhone = normalizeOrganizationPhone(input.phone, defaultPhoneCountry);
      if (input.phone && !normalizedPhone) {
        throw new BadRequestError("Phone must be a valid E.164 number");
      }

      const conditions: Prisma.LeadWhereInput[] = [];
      if (normalizedEmail) conditions.push({ normalizedEmail });
      if (normalizedPhone) conditions.push({ normalizedPhone });
      if (conditions.length === 0) return [];

      const contactConditions: Prisma.ContactWhereInput[] = [];
      if (normalizedEmail) contactConditions.push({ normalizedEmail });
      if (normalizedPhone) contactConditions.push({ normalizedPhone });

      const [leads, contacts] = await Promise.all([
        tx.lead.findMany({
          where: {
            organizationId: actor.organizationId,
            deletedAt: null,
            ...visibilityWhere,
            OR: conditions,
          },
          orderBy: [{ createdAt: "asc" }, { id: "asc" }],
          select: { id: true, normalizedEmail: true, normalizedPhone: true, createdAt: true },
        }),
        tx.contact.findMany({
          where: {
            organizationId: actor.organizationId,
            deletedAt: null,
            ...(visibilityWhere.ownerId ? { ownerId: visibilityWhere.ownerId } : {}),
            OR: contactConditions,
          },
          orderBy: [{ createdAt: "asc" }, { id: "asc" }],
          select: { id: true, normalizedEmail: true, normalizedPhone: true, createdAt: true },
        }),
      ]);

      const toMatch = (
        entityType: CrossEntityLeadDuplicateMatch["entityType"],
        record: {
          id: string;
          normalizedEmail: string | null;
          normalizedPhone: string | null;
          createdAt: Date;
        },
      ): CrossEntityLeadDuplicateMatch => {
        const emailMatched = normalizedEmail !== null && record.normalizedEmail === normalizedEmail;
        const phoneMatched = normalizedPhone !== null && record.normalizedPhone === normalizedPhone;
        return {
          entityType,
          entityId: record.id,
          matchType:
            emailMatched && phoneMatched ? "EMAIL_AND_PHONE" : emailMatched ? "EMAIL" : "PHONE",
          matchedNormalizedEmail: emailMatched ? record.normalizedEmail : null,
          matchedNormalizedPhone: phoneMatched ? record.normalizedPhone : null,
          createdAt: record.createdAt,
        };
      };

      return [
        ...leads.map((lead) => toMatch("LEAD", lead)),
        ...contacts.map((contact) => toMatch("CONTACT", contact)),
      ].sort(
        (left, right) =>
          left.createdAt.getTime() - right.createdAt.getTime() ||
          left.entityId.localeCompare(right.entityId) ||
          left.entityType.localeCompare(right.entityType),
      );
    });
  }

  async checkLeadDuplicate(
    actor: AuthContext,
    input: Pick<CreateLeadInput, "email" | "phone">,
  ): Promise<LeadDuplicateMatch | null> {
    assertPermission(actor.role, Permission.LEADS_READ);
    const normalizedEmail = normalizeOptionalEmail(input.email);
    const visibilityWhere = await this.getLeadVisibilityWhere(actor);

    return this.prisma.$transaction(async (tx) => {
      const defaultPhoneCountry = input.phone
        ? await getDefaultPhoneCountry(tx, actor.organizationId)
        : undefined;
      const normalizedPhone = normalizeOrganizationPhone(input.phone, defaultPhoneCountry);
      if (input.phone && !normalizedPhone) {
        throw new BadRequestError("Phone must be a valid E.164 number");
      }
      const match = await this.findDuplicate(
        tx,
        actor.organizationId,
        normalizedEmail,
        normalizedPhone,
        visibilityWhere.ownerId,
      );
      return match?.entityType === "LEAD" ? match.match : null;
    });
  }

  async createLead(
    actor: AuthContext,
    input: CreateLeadInput,
    meta: RequestMeta = {},
  ): Promise<LeadCreateResult> {
    return this.createLeadWithUniqueRace(actor, input, meta, false);
  }

  private async createLeadWithUniqueRace(
    actor: AuthContext,
    input: CreateLeadInput,
    meta: RequestMeta,
    uniqueRaceRetry: boolean,
  ): Promise<LeadCreateResult> {
    assertPermission(actor.role, Permission.LEADS_WRITE);
    const requestedStatus: unknown = input.status;
    if (requestedStatus === "CONVERTED") {
      throw new ConflictError("Lead status can only be set to CONVERTED by conversion");
    }

    const normalizedEmail = normalizeOptionalEmail(input.email);
    if (input.ownerId !== undefined && input.ownerId !== null && input.ownerId !== actor.userId) {
      assertPermission(actor.role, Permission.LEADS_REASSIGN);
    }

    try {
      const settings = await this.prisma.organizationSettings.findUnique({
        where: { organizationId: actor.organizationId },
        select: {
          defaultPhoneCountry: true,
          repVisibilityScope: true,
          leadScoreHotThreshold: true,
          leadScoreWarmThreshold: true,
        },
      });
      if (!settings) {
        throw new NotFoundError("Organization settings not found");
      }
      const normalizedPhone = normalizeOrganizationPhone(
        input.phone,
        input.phone ? parseDefaultPhoneCountry(settings.defaultPhoneCountry) : undefined,
      );
      if (input.phone && !normalizedPhone) {
        throw new BadRequestError("Phone must be a valid E.164 number");
      }

      const pendingNotifications: NotificationDto[] = [];
      const result = await this.prisma.$transaction(
        async (tx) => {
          // Check duplicates org-wide so OWN_ASSIGNED reps never create hidden cross-rep duplicates.
          const duplicate = await this.findDuplicate(
            tx,
            actor.organizationId,
            normalizedEmail,
            normalizedPhone,
          );
          if (duplicate) {
            if (duplicate.entityType === "CONTACT") {
              throw new ConflictError(
                "A contact already matches this email or phone in the organization",
              );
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
              jobTitle?: string | null;
              companyName?: string | null;
              customSourceLabel?: string | null;
              estimatedValue?: Prisma.Decimal | null;
              notesSummary?: string | null;
              ownerId?: string | null;
            } = { version: { increment: 1 } };

            const nextFirstName =
              !existing.firstName.trim() && input.firstName.trim()
                ? input.firstName
                : existing.firstName;
            const nextLastName =
              !existing.lastName.trim() && input.lastName.trim()
                ? input.lastName
                : existing.lastName;
            if (nextFirstName !== existing.firstName) data.firstName = nextFirstName;
            if (nextLastName !== existing.lastName) data.lastName = nextLastName;
            if (
              !existing.fullName?.trim() ||
              nextFirstName !== existing.firstName ||
              nextLastName !== existing.lastName
            ) {
              data.fullName = buildFullName(nextFirstName, nextLastName);
            }
            if (!existing.jobTitle?.trim() && input.jobTitle?.trim()) {
              data.jobTitle = input.jobTitle.trim();
            }
            if (!existing.companyName?.trim() && input.companyName?.trim()) {
              data.companyName = input.companyName.trim();
            }
            if (!existing.customSourceLabel?.trim() && input.customSourceLabel?.trim()) {
              data.customSourceLabel = input.customSourceLabel.trim();
            }
            if (!existing.email && input.email) {
              data.email = input.email.trim();
              data.normalizedEmail = normalizedEmail;
            }
            if (!existing.phone && normalizedPhone) {
              data.phone = input.phone?.trim() ?? normalizedPhone;
              data.normalizedPhone = normalizedPhone;
            }
            if (input.score !== undefined && input.score > 0 && existing.score === 0) {
              data.score = input.score;
              data.scoreTier = computeScoreTier(
                input.score,
                settings.leadScoreHotThreshold,
                settings.leadScoreWarmThreshold,
              );
              data.scoreBreakdownJson = Prisma.DbNull;
            } else if (
              input.score !== undefined &&
              input.score > existing.score &&
              existing.scoreBreakdownJson !== null
            ) {
              data.score = input.score;
              data.scoreTier = computeScoreTier(
                input.score,
                settings.leadScoreHotThreshold,
                settings.leadScoreWarmThreshold,
              );
              data.scoreBreakdownJson = Prisma.DbNull;
            }
            if (existing.estimatedValue === null && input.estimatedValue) {
              data.estimatedValue = toDecimal(input.estimatedValue);
            }
            if (!existing.notes?.trim() && input.notes?.trim()) data.notes = input.notes.trim();
            if (!existing.notesSummary?.trim() && input.notesSummary?.trim()) {
              data.notesSummary = input.notesSummary.trim();
            }
            if (input.tags?.length) {
              const mergedTags = Array.from(new Set([...existing.tags, ...input.tags]));
              if (mergedTags.length !== existing.tags.length) data.tags = mergedTags;
            }
            const assignedNewOwner = !existing.ownerId && Boolean(input.ownerId);
            if (assignedNewOwner && input.ownerId) {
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

            if (assignedNewOwner && input.ownerId) {
              await tx.leadOwnershipHistory.create({
                data: {
                  organizationId: actor.organizationId,
                  leadId: existing.id,
                  previousOwnerId: null,
                  newOwnerId: input.ownerId,
                  changedById: actor.userId,
                  assignmentMode: "MANUAL",
                  reason: "Assigned during duplicate lead merge",
                },
              });
            }

            if (input.score === undefined && this.leadScoringService) {
              await this.leadScoringService.scoreLeadInTransaction(
                tx,
                existing.id,
                actor.organizationId,
              );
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

          const effectiveOwnerId =
            input.autoAssign && !input.ownerId && this.routingService
              ? null
              : input.ownerId === undefined &&
                  actor.role === "REP" &&
                  settings.repVisibilityScope === "OWN_ASSIGNED"
                ? actor.userId
                : (input.ownerId ?? null);
          await this.assertOwnerInOrganization(tx, actor.organizationId, effectiveOwnerId);

          const score = input.score ?? 0;
          let lead = await tx.lead.create({
            data: {
              organizationId: actor.organizationId,
              firstName: input.firstName,
              lastName: input.lastName,
              fullName: buildFullName(input.firstName, input.lastName),
              jobTitle: input.jobTitle ?? null,
              companyName: input.companyName ?? null,
              customSourceLabel: input.customSourceLabel ?? null,
              email: input.email ?? null,
              normalizedEmail,
              phone: input.phone ?? null,
              normalizedPhone,
              status: input.status,
              source: input.source,
              score,
              scoreTier: computeScoreTier(
                score,
                settings.leadScoreHotThreshold,
                settings.leadScoreWarmThreshold,
              ),
              estimatedValue:
                input.estimatedValue !== undefined && input.estimatedValue !== null
                  ? toDecimal(input.estimatedValue)
                  : null,
              notes: input.notes ?? null,
              notesSummary: input.notesSummary ?? null,
              tags: input.tags ?? [],
              ownerId: effectiveOwnerId,
            },
          });

          if (effectiveOwnerId) {
            await tx.leadOwnershipHistory.create({
              data: {
                organizationId: actor.organizationId,
                leadId: lead.id,
                previousOwnerId: null,
                newOwnerId: effectiveOwnerId,
                changedById: actor.userId,
                assignmentMode: "MANUAL",
                reason: "Initial lead owner assigned on creation",
              },
            });
          } else if (input.autoAssign && this.routingService) {
            const routed = await this.routingService.assignLeadInTransaction(tx, {
              organizationId: actor.organizationId,
              leadId: lead.id,
              leadName: buildFullName(lead.firstName, lead.lastName),
              source: lead.source,
              actorId: actor.userId,
              preferredRuleId: input.routingRuleId,
            });
            if (routed.assignment.assignedUserId) {
              lead = { ...lead, ownerId: routed.assignment.assignedUserId };
            }
            pendingNotifications.push(...routed.notifications);
          }

          if (input.score === undefined && this.leadScoringService) {
            await this.leadScoringService.scoreLeadInTransaction(
              tx,
              lead.id,
              actor.organizationId,
            );
            const scored = await tx.lead.findUnique({ where: { id: lead.id } });
            if (scored) {
              lead = scored;
            }
          }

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
        },
        { maxWait: 20_000, timeout: 20_000 },
      );

      if (this.notificationService && pendingNotifications.length > 0) {
        await this.notificationService.emitPostCommit(pendingNotifications);
      }

      return result;
    } catch (error) {
      if (!isPrismaUniqueViolation(error)) throw error;
      if (uniqueRaceRetry) {
        throw new ConflictError(
          "Lead could not be processed because it conflicts with another record",
        );
      }

      const defaultPhoneCountry = input.phone
        ? await getDefaultPhoneCountry(this.prisma, actor.organizationId)
        : undefined;
      const normalizedPhone = normalizeOrganizationPhone(input.phone, defaultPhoneCountry);
      if (input.phone && !normalizedPhone) {
        throw new BadRequestError("Phone must be a valid E.164 number");
      }
      const duplicate = await this.findDuplicate(
        this.prisma,
        actor.organizationId,
        normalizedEmail,
        normalizedPhone,
      );
      if (!duplicate) {
        throw new ConflictError(
          "Lead could not be created because it conflicts with another record",
        );
      }
      return this.createLeadWithUniqueRace(actor, input, meta, true);
    }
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
    const visibilityWhere = await this.getLeadVisibilityWhere(actor);
    const ownerVisibilitySql = visibilityWhere.ownerId
      ? Prisma.sql`AND "ownerId" = ${visibilityWhere.ownerId}::uuid`
      : Prisma.empty;

    try {
      return await this.prisma.$transaction(async (tx) => {
        const lockedLead = await tx.$queryRaw<
          Array<{ id: string; deletedAt: Date | null }>
        >(Prisma.sql`
          SELECT "id", "deletedAt"
          FROM "Lead"
          WHERE "id" = ${id}::uuid
            AND "organizationId" = ${actor.organizationId}::uuid
            ${ownerVisibilitySql}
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
          where: { id, organizationId: actor.organizationId, deletedAt: null, ...visibilityWhere },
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
        if (input.ownerId !== undefined && input.ownerId !== current.ownerId) {
          assertPermission(actor.role, Permission.LEADS_REASSIGN);
        }

        const stage = await tx.pipelineStage.findFirst({
          where: input.stageId
            ? {
                id: input.stageId,
                organizationId: actor.organizationId,
                isActive: true,
              }
            : {
                organizationId: actor.organizationId,
                isActive: true,
                isInitialQualified: true,
              },
          orderBy: [{ order: "asc" }, { id: "asc" }],
          select: { id: true, isClosed: true },
        });
        if (!stage) {
          throw new NotFoundError(
            input.stageId
              ? "Active pipeline stage not found in organization"
              : "No active initial qualified pipeline stage is configured",
            input.stageId ? { stageId: input.stageId } : undefined,
          );
        }
        if (stage.isClosed) {
          throw new BadRequestError("Cannot convert a lead directly into a closed pipeline stage", {
            stageId: stage.id,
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

        if (input.existingCompanyId) {
          const linkedCompany = await tx.company.findFirst({
            where: {
              id: input.existingCompanyId,
              organizationId: actor.organizationId,
              deletedAt: null,
            },
            select: { id: true },
          });
          if (!linkedCompany) {
            throw new NotFoundError("Selected company not found in organization", {
              companyId: input.existingCompanyId,
            });
          }
          companyId = linkedCompany.id;
        } else if (companyName) {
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
                normalizedName: companyName.toLowerCase(),
                lifecycleStatus: "PROSPECT",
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
                lifecycleStatus: company.lifecycleStatus,
                ownerId: company.ownerId,
              },
              ...meta,
            });
          }
        }

        let contactId: string | null = null;
        if (input.existingContactId) {
          const linkedContact = await tx.contact.findFirst({
            where: {
              id: input.existingContactId,
              organizationId: actor.organizationId,
              deletedAt: null,
            },
            select: { id: true },
          });
          if (!linkedContact) {
            throw new NotFoundError("Selected contact not found in organization", {
              contactId: input.existingContactId,
            });
          }
          contactId = linkedContact.id;
        } else {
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
        }
        if (!contactId) {
          const contact = await tx.contact.create({
            data: {
              organizationId: actor.organizationId,
              firstName: current.firstName,
              lastName: current.lastName,
              fullName: buildFullName(current.firstName, current.lastName),
              email: current.email,
              normalizedEmail: current.normalizedEmail,
              phone: current.phone,
              normalizedPhone: current.normalizedPhone,
              jobTitle: current.jobTitle,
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
        if (value.isNegative()) throw new BadRequestError("Deal value cannot be negative");
        const settings = await tx.organizationSettings.findUnique({
          where: { organizationId: actor.organizationId },
          select: { defaultCurrency: true },
        });
        if (!settings) throw new NotFoundError("Organization settings not found");
        const currency = input.currency ?? settings.defaultCurrency;
        const exchangeRate =
          currency === settings.defaultCurrency
            ? new Prisma.Decimal(1)
            : (
                await tx.organizationCurrencyRate.findUnique({
                  where: {
                    organizationId_currencyCode: {
                      organizationId: actor.organizationId,
                      currencyCode: currency,
                    },
                  },
                  select: { rateToBase: true },
                })
              )?.rateToBase;
        if (!exchangeRate) {
          throw new BadRequestError("No exchange rate is configured for the deal currency", {
            currency,
          });
        }
        const baseAmount = convertToBaseCurrency(value.toString(), exchangeRate.toString());
        const maxPosition = await tx.deal.findFirst({
          where: {
            organizationId: actor.organizationId,
            stageId: stage.id,
            deletedAt: null,
            position: { not: null },
          },
          orderBy: { position: "desc" },
          select: { position: true },
        });
        const position = new Prisma.Decimal(
          roundMoney((maxPosition?.position ?? new Prisma.Decimal(0)).add(1000), 8).toFixed(8),
        );
        const stageEnteredAt = new Date();
        const deal = await tx.deal.create({
          data: {
            organizationId: actor.organizationId,
            title,
            value,
            amount: value,
            exchangeRateToBase: exchangeRate,
            baseAmount: new Prisma.Decimal(baseAmount.toFixed(2)),
            currency,
            expectedCloseDate: input.expectedCloseDate ?? null,
            stageId: stage.id,
            position,
            stageEnteredAt,
            companyId,
            contactId,
            ownerId,
            sourceLeadId: current.id,
          },
        });
        await tx.dealStageHistory.create({
          data: {
            organizationId: actor.organizationId,
            dealId: deal.id,
            fromStageId: null,
            toStageId: stage.id,
            movedById: actor.userId,
            movedAt: stageEnteredAt,
          },
        });
        await tx.activity.updateMany({
          where: { organizationId: actor.organizationId, leadId: current.id },
          data: { dealId: deal.id, contactId, companyId },
        });
        await tx.task.updateMany({
          where: { organizationId: actor.organizationId, leadId: current.id },
          data: { dealId: deal.id, contactId, companyId },
        });
        await tx.attachment.updateMany({
          where: { organizationId: actor.organizationId, leadId: current.id },
          data: { dealId: deal.id, contactId, companyId },
        });
        await tx.activity.create({
          data: {
            organizationId: actor.organizationId,
            type: "SYSTEM",
            subject: "Lead converted to deal",
            body: `Lead ${current.id} was converted to deal ${deal.id}`,
            metadataJson: {
              leadId: current.id,
              dealId: deal.id,
              contactId,
              companyId,
            },
            actorId: actor.userId,
            authorId: actor.userId,
            leadId: current.id,
            dealId: deal.id,
            contactId,
            companyId,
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
            convertedById: actor.userId,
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
            amount: deal.amount?.toString() ?? deal.value.toString(),
            currency: deal.currency,
            exchangeRateToBase: deal.exchangeRateToBase?.toString() ?? null,
            baseAmount: deal.baseAmount?.toString() ?? null,
            status: deal.status,
            expectedCloseDate: deal.expectedCloseDate,
            stageId: deal.stageId,
            position: deal.position?.toString() ?? null,
            stageEnteredAt: deal.stageEnteredAt,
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
    } catch (error) {
      mapUniqueViolation(error, "Lead conversion conflicted with an existing record");
    }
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
    const visibilityWhere = await this.getLeadVisibilityWhere(actor);

    try {
      return await this.prisma.$transaction(async (tx) => {
        const current = await tx.lead.findFirst({
          where: { id, organizationId: actor.organizationId, deletedAt: null, ...visibilityWhere },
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

        if (input.ownerId !== undefined && input.ownerId !== current.ownerId) {
          assertPermission(actor.role, Permission.LEADS_REASSIGN);
        }
        await this.assertOwnerInOrganization(tx, actor.organizationId, input.ownerId);

        const data: Prisma.LeadUpdateManyMutationInput & {
          ownerId?: string | null;
        } = { version: { increment: 1 } };
        const nextFirstName = input.firstName ?? current.firstName;
        const nextLastName = input.lastName ?? current.lastName;
        if (input.firstName !== undefined) data.firstName = input.firstName;
        if (input.lastName !== undefined) data.lastName = input.lastName;
        if (input.firstName !== undefined || input.lastName !== undefined) {
          data.fullName = buildFullName(nextFirstName, nextLastName);
        }
        if (input.jobTitle !== undefined) data.jobTitle = input.jobTitle;
        if (input.companyName !== undefined) data.companyName = input.companyName;
        if (input.customSourceLabel !== undefined) data.customSourceLabel = input.customSourceLabel;
        if (input.email !== undefined) {
          data.email = input.email;
          data.normalizedEmail = normalizeOptionalEmail(input.email);
        }
        if (input.phone !== undefined) {
          const defaultPhoneCountry = input.phone
            ? await getDefaultPhoneCountry(tx, actor.organizationId)
            : undefined;
          data.phone = input.phone;
          data.normalizedPhone = normalizeOrganizationPhone(input.phone, defaultPhoneCountry);
          if (input.phone && !data.normalizedPhone) {
            throw new BadRequestError("Phone must be a valid E.164 number");
          }
        }
        if (input.status !== undefined) data.status = input.status as LeadStatus;
        if (input.source !== undefined) data.source = input.source as LeadSource;
        if (input.score !== undefined) {
          const settings = await tx.organizationSettings.findUnique({
            where: { organizationId: actor.organizationId },
            select: { leadScoreHotThreshold: true, leadScoreWarmThreshold: true },
          });
          if (!settings) throw new NotFoundError("Organization settings not found");
          data.score = input.score;
          data.scoreTier = computeScoreTier(
            input.score,
            settings.leadScoreHotThreshold,
            settings.leadScoreWarmThreshold,
          );
        }
        if (input.estimatedValue !== undefined) {
          data.estimatedValue =
            input.estimatedValue === null ? null : toDecimal(input.estimatedValue);
        }
        if (input.notes !== undefined) data.notes = input.notes;
        if (input.notesSummary !== undefined) data.notesSummary = input.notesSummary;
        if (input.tags !== undefined) data.tags = input.tags;
        const ownerChanged = input.ownerId !== undefined && input.ownerId !== current.ownerId;
        if (input.ownerId !== undefined) data.ownerId = input.ownerId;

        const updatedCount = await tx.lead.updateMany({
          where: {
            id,
            organizationId: actor.organizationId,
            deletedAt: null,
            ...visibilityWhere,
            version: input.version,
          },
          data,
        });
        if (updatedCount.count !== 1) {
          const latest = await tx.lead.findFirst({
            where: {
              id,
              organizationId: actor.organizationId,
              deletedAt: null,
              ...visibilityWhere,
            },
            select: { version: true },
          });
          if (!latest) {
            throw new NotFoundError("Lead not found", { leadId: id });
          }
          throw new VersionConflictError(input.version, latest?.version ?? current.version);
        }

        if (ownerChanged) {
          await tx.leadOwnershipHistory.create({
            data: {
              organizationId: actor.organizationId,
              leadId: id,
              previousOwnerId: current.ownerId,
              newOwnerId: input.ownerId ?? null,
              changedById: actor.userId,
              assignmentMode: "MANUAL",
              reason: "Owner updated on lead edit",
            },
          });
        }

        const scoringFieldsChanged =
          input.email !== undefined ||
          input.phone !== undefined ||
          input.companyName !== undefined ||
          input.jobTitle !== undefined ||
          input.estimatedValue !== undefined ||
          input.notes !== undefined ||
          input.notesSummary !== undefined ||
          input.source !== undefined;

        if (input.score === undefined && scoringFieldsChanged && this.leadScoringService) {
          await this.leadScoringService.scoreLeadInTransaction(tx, id, actor.organizationId);
        }

        const updated = await tx.lead.findFirst({
          where: { id, organizationId: actor.organizationId, deletedAt: null, ...visibilityWhere },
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
    } catch (error) {
      mapUniqueViolation(error, "Lead conflicts with an existing record");
    }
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
        data: { deletedAt, deletedById: actor.userId, version: { increment: 1 } },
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

  async getCsvImportJob(
    actor: AuthContext,
    input: {
      jobId: string;
      statusFilter?: "PENDING" | "READY" | "INVALID" | "INSERTED" | "SKIPPED" | "MERGED" | "FAILED";
      page?: number;
      pageSize?: number;
    },
  ) {
    assertPermission(actor.role, Permission.LEADS_READ);
    const job = await this.prisma.csvImportJob.findFirst({
      where: { id: input.jobId, organizationId: actor.organizationId },
    });
    if (!job) throw new NotFoundError("CSV import job not found", { jobId: input.jobId });
    if (actor.role !== "ADMIN" && job.createdById !== actor.userId) {
      throw new ForbiddenError("CSV import job belongs to another user");
    }

    const page = Math.max(1, Math.trunc(input.page ?? 1));
    const pageSize = clampPageSize(input.pageSize, this.maxPageSize);
    const where: Prisma.CsvImportRowWhereInput = {
      jobId: job.id,
      ...(input.statusFilter ? { status: input.statusFilter } : {}),
    };
    const [totalRowCount, rows] = await Promise.all([
      this.prisma.csvImportRow.count({ where }),
      this.prisma.csvImportRow.findMany({
        where,
        orderBy: { rowNumber: "asc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);
    return {
      ...job,
      rows,
      totalRowCount,
      page,
      pageSize,
      totalPages: totalRowCount === 0 ? 0 : Math.ceil(totalRowCount / pageSize),
    };
  }

  private async processBulkLeadIds(
    actor: AuthContext,
    leadIds: string[],
    meta: RequestMeta,
    mutate: (tx: Prisma.TransactionClient, lead: LeadRecord) => Promise<{ error?: string }>,
  ): Promise<BulkLeadOperationResult> {
    const visibilityWhere = await this.getLeadVisibilityWhere(actor);
    const sortedLeadIds = [...leadIds].sort();
    const items: BulkLeadItemResult[] = [];
    for (let offset = 0; offset < sortedLeadIds.length; offset += 200) {
      const chunk = sortedLeadIds.slice(offset, offset + 200);
      const chunkResults = await this.prisma.$transaction(async (tx) => {
        const leads = await tx.lead.findMany({
          where: {
            id: { in: chunk },
            organizationId: actor.organizationId,
            deletedAt: null,
            ...visibilityWhere,
          },
        });
        const byId = new Map(leads.map((lead) => [lead.id, lead]));
        const results: BulkLeadItemResult[] = [];
        for (const leadId of chunk) {
          const lead = byId.get(leadId);
          if (!lead) {
            results.push({ leadId, success: false, error: "Lead not found" });
            continue;
          }
          const result = await mutate(tx, lead);
          results.push({
            leadId,
            success: !result.error,
            ...(result.error ? { error: result.error } : {}),
          });
        }
        return results;
      });
      items.push(...chunkResults);
    }
    const succeeded = items.filter((item) => item.success).length;
    return { total: items.length, succeeded, failed: items.length - succeeded, items };
  }

  async bulkAssignLeads(
    actor: AuthContext,
    leadIds: string[],
    ownerId: string,
    meta: RequestMeta = {},
  ): Promise<BulkLeadOperationResult> {
    assertPermission(actor.role, Permission.LEADS_REASSIGN);
    const owner = await this.prisma.user.findFirst({
      where: { id: ownerId, organizationId: actor.organizationId, status: "ACTIVE" },
      select: { id: true },
    });
    if (!owner) throw new NotFoundError("Lead owner not found in organization", { ownerId });
    return this.processBulkLeadIds(actor, leadIds, meta, async (tx, lead) => {
      if (lead.ownerId === ownerId) return {};
      const updated = await tx.lead.updateMany({
        where: {
          id: lead.id,
          organizationId: actor.organizationId,
          deletedAt: null,
          version: lead.version,
        },
        data: { ownerId, version: { increment: 1 } },
      });
      if (updated.count !== 1) return { error: "Lead changed before assignment" };
      await tx.leadOwnershipHistory.create({
        data: {
          organizationId: actor.organizationId,
          leadId: lead.id,
          previousOwnerId: lead.ownerId,
          newOwnerId: ownerId,
          changedById: actor.userId,
          assignmentMode: "MANUAL",
        },
      });
      await this.auditLog.record(tx, {
        organizationId: actor.organizationId,
        actorId: actor.userId,
        actorRole: actor.role,
        action: "LEAD_BULK_ASSIGNED",
        entityType: "LEAD",
        entityId: lead.id,
        beforeJson: { ownerId: lead.ownerId, version: lead.version },
        afterJson: { ownerId, version: lead.version + 1 },
        ...meta,
      });
      return {};
    });
  }

  async bulkTagLeads(
    actor: AuthContext,
    leadIds: string[],
    tags: string[],
    mode: "ADD" | "REMOVE" = "ADD",
    meta: RequestMeta = {},
  ): Promise<BulkLeadOperationResult> {
    assertPermission(actor.role, Permission.LEADS_WRITE);
    return this.processBulkLeadIds(actor, leadIds, meta, async (tx, lead) => {
      const nextTags =
        mode === "REMOVE"
          ? lead.tags.filter((tag) => !tags.includes(tag))
          : [...new Set([...lead.tags, ...tags])];
      if (
        nextTags.length === lead.tags.length &&
        nextTags.every((tag) => lead.tags.includes(tag))
      ) {
        return {};
      }
      const updated = await tx.lead.updateMany({
        where: {
          id: lead.id,
          organizationId: actor.organizationId,
          deletedAt: null,
          version: lead.version,
        },
        data: { tags: nextTags, version: { increment: 1 } },
      });
      if (updated.count !== 1) return { error: "Lead changed before tags were applied" };
      await this.auditLog.record(tx, {
        organizationId: actor.organizationId,
        actorId: actor.userId,
        actorRole: actor.role,
        action: "LEAD_BULK_TAGGED",
        entityType: "LEAD",
        entityId: lead.id,
        beforeJson: { tags: lead.tags, version: lead.version, mode },
        afterJson: { tags: nextTags, version: lead.version + 1, mode },
        ...meta,
      });
      return {};
    });
  }

  async bulkSoftDeleteLeads(
    actor: AuthContext,
    leadIds: string[],
    meta: RequestMeta = {},
  ): Promise<BulkLeadOperationResult> {
    assertPermission(actor.role, Permission.LEADS_DELETE);
    return this.processBulkLeadIds(actor, leadIds, meta, async (tx, lead) => {
      const deletedAt = new Date();
      const updated = await tx.lead.updateMany({
        where: {
          id: lead.id,
          organizationId: actor.organizationId,
          deletedAt: null,
          version: lead.version,
        },
        data: { deletedAt, deletedById: actor.userId, version: { increment: 1 } },
      });
      if (updated.count !== 1) return { error: "Lead changed before deletion" };
      await this.auditLog.record(tx, {
        organizationId: actor.organizationId,
        actorId: actor.userId,
        actorRole: actor.role,
        action: "LEAD_BULK_SOFT_DELETED",
        entityType: "LEAD",
        entityId: lead.id,
        beforeJson: leadDtoToAuditJson(toLeadDto(lead)),
        afterJson: { deletedAt: deletedAt.toISOString(), version: lead.version + 1 },
        ...meta,
      });
      return {};
    });
  }
}
