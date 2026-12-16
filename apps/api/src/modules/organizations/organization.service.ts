import { randomUUID } from "node:crypto";
import type { Readable } from "node:stream";
import {
  BadRequestError,
  ConflictError,
  NotFoundError,
  Permission,
  REP_VISIBILITY_SCOPES,
  assertPermission,
  countryCodeSchema,
  currencyCodeSchema,
  ianaTimezoneSchema,
  nonEmptyStringSchema,
  percentageStringSchema,
  positiveRateStringSchema,
  rolePoliciesSchema,
  slugSchema,
  toDecimal,
} from "@bizpilot/shared";
import {
  Prisma,
  type BizPilotPrismaClient,
  type Organization,
  type OrganizationCurrencyRate,
  type OrganizationSettings,
} from "@bizpilot/database";
import { fileTypeFromBuffer } from "file-type";
import type { Logger } from "pino";
import { z } from "zod";
import type { AppEnv } from "../../config/env.js";
import type { StorageProvider } from "../../infrastructure/storage/storage.interface.js";
import type { AuthContext } from "../../types/express.d.js";
import type { AuditLogService } from "../audit-recycle/audit-log.service.js";
import { isPrismaUniqueViolation, type RequestMeta } from "../common/request-meta.js";

const updateProfileSchema = z
  .object({
    name: nonEmptyStringSchema.max(160).optional(),
    slug: slugSchema.optional(),
  })
  .refine((val) => val.name !== undefined || val.slug !== undefined, {
    message: "At least one profile field must be provided",
  });

const updateSettingsSchema = z
  .object({
    defaultCurrency: currencyCodeSchema.optional(),
    defaultTaxRate: percentageStringSchema.optional(),
    timezone: ianaTimezoneSchema.optional(),
    defaultPhoneCountry: countryCodeSchema.optional(),
    fiscalYearStartMonth: z.number().int().min(1).max(12).optional(),
    staleDealInactivityDays: z.number().int().min(1).max(365).optional(),
    staleDealStageDays: z.number().int().min(1).max(365).optional(),
    taskReminderLeadMinutes: z.number().int().min(1).max(1440).optional(),
    renewalAlertLeadDaysJson: z.array(z.number().int().min(1).max(365)).min(1).max(10).optional(),
    repVisibilityScope: z.enum(REP_VISIBILITY_SCOPES).optional(),
    leadScoreHotThreshold: z.number().int().min(1).max(100).optional(),
    leadScoreWarmThreshold: z.number().int().min(0).max(99).optional(),
    activityOutcomeTagsJson: z.array(nonEmptyStringSchema.max(64)).min(1).max(30).optional(),
    rolePoliciesJson: rolePoliciesSchema.optional(),
  })
  .superRefine((data, ctx) => {
    if (
      data.leadScoreHotThreshold !== undefined &&
      data.leadScoreWarmThreshold !== undefined &&
      data.leadScoreWarmThreshold >= data.leadScoreHotThreshold
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["leadScoreWarmThreshold"],
        message: "leadScoreWarmThreshold must be strictly less than leadScoreHotThreshold",
      });
    }
  });

const upsertCurrencyRateSchema = z.object({
  currencyCode: currencyCodeSchema,
  rateToBase: positiveRateStringSchema,
});

const ALLOWED_LOGO_MIME_TO_EXT: Readonly<Record<string, string>> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
};

function inferLogoContentType(storageKey: string): string {
  const lower = storageKey.toLowerCase();
  if (lower.endsWith(".png")) {
    return "image/png";
  }
  if (lower.endsWith(".webp")) {
    return "image/webp";
  }
  if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) {
    return "image/jpeg";
  }
  return "application/octet-stream";
}

export class OrganizationService {
  constructor(
    private readonly prisma: BizPilotPrismaClient,
    private readonly env: Pick<AppEnv, "MAX_LOGO_BYTES">,
    private readonly storage: StorageProvider,
    private readonly auditLog: AuditLogService,
    private readonly logger: Logger,
  ) {}

  async getOrganizationProfile(organizationId: string): Promise<Organization> {
    const org = await this.prisma.organization.findUnique({
      where: { id: organizationId },
    });
    if (!org) {
      throw new NotFoundError("Organization not found");
    }
    return org;
  }

  async getOrganizationSettings(
    organizationId: string,
  ): Promise<OrganizationSettings & { currencyRates: OrganizationCurrencyRate[] }> {
    const settings = await this.prisma.organizationSettings.findUnique({
      where: { organizationId },
    });
    if (!settings) {
      throw new NotFoundError("Organization settings not found");
    }

    const currencyRates = await this.prisma.organizationCurrencyRate.findMany({
      where: { organizationId },
      orderBy: { currencyCode: "asc" },
    });

    return {
      ...settings,
      currencyRates,
    };
  }

  async updateOrganizationProfile(
    actor: AuthContext,
    rawInput: unknown,
    meta: RequestMeta = {},
  ): Promise<Organization> {
    assertPermission(actor.role, Permission.ORG_SETTINGS_MANAGE);
    const input = updateProfileSchema.parse(rawInput);

    try {
      return await this.prisma.$transaction(async (tx) => {
        const current = await tx.organization.findUnique({
          where: { id: actor.organizationId },
        });
        if (!current) {
          throw new NotFoundError("Organization not found");
        }

        if (input.slug && input.slug !== current.slug) {
          const duplicate = await tx.organization.findUnique({ where: { slug: input.slug } });
          if (duplicate) {
            throw new ConflictError("Organization slug is already taken", { slug: input.slug });
          }
        }

        const updated = await tx.organization.update({
          where: { id: actor.organizationId },
          data: {
            ...(input.name !== undefined ? { name: input.name } : {}),
            ...(input.slug !== undefined ? { slug: input.slug } : {}),
          },
        });

        await this.auditLog.record(tx, {
          organizationId: actor.organizationId,
          actorId: actor.userId,
          actorRole: actor.role,
          action: "ORGANIZATION_PROFILE_UPDATED",
          entityType: "ORGANIZATION",
          entityId: actor.organizationId,
          beforeJson: { name: current.name, slug: current.slug },
          afterJson: { name: updated.name, slug: updated.slug },
          ...meta,
        });

        return updated;
      });
    } catch (error) {
      if (isPrismaUniqueViolation(error, "slug")) {
        throw new ConflictError("Organization slug is already taken");
      }
      throw error;
    }
  }

  async updateOrganizationSettings(
    actor: AuthContext,
    rawInput: unknown,
    meta: RequestMeta = {},
  ): Promise<OrganizationSettings & { currencyRates: OrganizationCurrencyRate[] }> {
    assertPermission(actor.role, Permission.ORG_SETTINGS_MANAGE);
    const input = updateSettingsSchema.parse(rawInput);

    const updated = await this.prisma.$transaction(async (tx) => {
      const current = await tx.organizationSettings.findUnique({
        where: { organizationId: actor.organizationId },
      });
      if (!current) {
        throw new NotFoundError("Organization settings not found");
      }

      const nextHot = input.leadScoreHotThreshold ?? current.leadScoreHotThreshold;
      const nextWarm = input.leadScoreWarmThreshold ?? current.leadScoreWarmThreshold;
      if (nextWarm >= nextHot) {
        throw new BadRequestError(
          "leadScoreWarmThreshold must be strictly less than leadScoreHotThreshold",
        );
      }

      const nextData: Prisma.OrganizationSettingsUpdateInput = {
        ...(input.defaultCurrency !== undefined ? { defaultCurrency: input.defaultCurrency } : {}),
        ...(input.defaultTaxRate !== undefined
          ? { defaultTaxRate: new Prisma.Decimal(toDecimal(input.defaultTaxRate).toFixed(2)) }
          : {}),
        ...(input.timezone !== undefined ? { timezone: input.timezone } : {}),
        ...(input.defaultPhoneCountry !== undefined
          ? { defaultPhoneCountry: input.defaultPhoneCountry }
          : {}),
        ...(input.fiscalYearStartMonth !== undefined
          ? { fiscalYearStartMonth: input.fiscalYearStartMonth }
          : {}),
        ...(input.staleDealInactivityDays !== undefined
          ? { staleDealInactivityDays: input.staleDealInactivityDays }
          : {}),
        ...(input.staleDealStageDays !== undefined
          ? { staleDealStageDays: input.staleDealStageDays }
          : {}),
        ...(input.taskReminderLeadMinutes !== undefined
          ? { taskReminderLeadMinutes: input.taskReminderLeadMinutes }
          : {}),
        ...(input.renewalAlertLeadDaysJson !== undefined
          ? {
              renewalAlertLeadDaysJson: [...input.renewalAlertLeadDaysJson].sort(
                (a, b) => b - a,
              ) as Prisma.InputJsonValue,
            }
          : {}),
        ...(input.repVisibilityScope !== undefined
          ? { repVisibilityScope: input.repVisibilityScope }
          : {}),
        ...(input.leadScoreHotThreshold !== undefined
          ? { leadScoreHotThreshold: input.leadScoreHotThreshold }
          : {}),
        ...(input.leadScoreWarmThreshold !== undefined
          ? { leadScoreWarmThreshold: input.leadScoreWarmThreshold }
          : {}),
        ...(input.activityOutcomeTagsJson !== undefined
          ? { activityOutcomeTagsJson: input.activityOutcomeTagsJson as Prisma.InputJsonValue }
          : {}),
        ...(input.rolePoliciesJson !== undefined
          ? {
              rolePoliciesJson: {
                repMaxDiscountPercent: toDecimal(
                  input.rolePoliciesJson.repMaxDiscountPercent,
                ).toFixed(2),
                managerMaxDiscountPercent: toDecimal(
                  input.rolePoliciesJson.managerMaxDiscountPercent,
                ).toFixed(2),
                repCanReopenClosedDeals: input.rolePoliciesJson.repCanReopenClosedDeals,
              } as Prisma.InputJsonValue,
            }
          : {}),
      };

      const saved = await tx.organizationSettings.update({
        where: { organizationId: actor.organizationId },
        data: nextData,
      });

      await this.auditLog.record(tx, {
        organizationId: actor.organizationId,
        actorId: actor.userId,
        actorRole: actor.role,
        action: "ORGANIZATION_SETTINGS_UPDATED",
        entityType: "ORGANIZATION_SETTINGS",
        entityId: saved.id,
        beforeJson: {
          defaultCurrency: current.defaultCurrency,
          defaultTaxRate: current.defaultTaxRate.toString(),
          timezone: current.timezone,
          defaultPhoneCountry: current.defaultPhoneCountry,
          fiscalYearStartMonth: current.fiscalYearStartMonth,
          staleDealInactivityDays: current.staleDealInactivityDays,
          staleDealStageDays: current.staleDealStageDays,
          taskReminderLeadMinutes: current.taskReminderLeadMinutes,
          renewalAlertLeadDaysJson: current.renewalAlertLeadDaysJson,
          repVisibilityScope: current.repVisibilityScope,
          leadScoreHotThreshold: current.leadScoreHotThreshold,
          leadScoreWarmThreshold: current.leadScoreWarmThreshold,
          activityOutcomeTagsJson: current.activityOutcomeTagsJson,
          rolePoliciesJson: current.rolePoliciesJson,
        },
        afterJson: {
          defaultCurrency: saved.defaultCurrency,
          defaultTaxRate: saved.defaultTaxRate.toString(),
          timezone: saved.timezone,
          defaultPhoneCountry: saved.defaultPhoneCountry,
          fiscalYearStartMonth: saved.fiscalYearStartMonth,
          staleDealInactivityDays: saved.staleDealInactivityDays,
          staleDealStageDays: saved.staleDealStageDays,
          taskReminderLeadMinutes: saved.taskReminderLeadMinutes,
          renewalAlertLeadDaysJson: saved.renewalAlertLeadDaysJson,
          repVisibilityScope: saved.repVisibilityScope,
          leadScoreHotThreshold: saved.leadScoreHotThreshold,
          leadScoreWarmThreshold: saved.leadScoreWarmThreshold,
          activityOutcomeTagsJson: saved.activityOutcomeTagsJson,
          rolePoliciesJson: saved.rolePoliciesJson,
        },
        ...meta,
      });

      return saved;
    });

    const currencyRates = await this.prisma.organizationCurrencyRate.findMany({
      where: { organizationId: actor.organizationId },
      orderBy: { currencyCode: "asc" },
    });

    return {
      ...updated,
      currencyRates,
    };
  }

  async upsertCurrencyRate(
    actor: AuthContext,
    rawInput: unknown,
    meta: RequestMeta = {},
  ): Promise<OrganizationCurrencyRate> {
    assertPermission(actor.role, Permission.ORG_SETTINGS_MANAGE);
    const input = upsertCurrencyRateSchema.parse(rawInput);
    const rateFormatted = toDecimal(input.rateToBase).toFixed(6);

    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.organizationCurrencyRate.findUnique({
        where: {
          organizationId_currencyCode: {
            organizationId: actor.organizationId,
            currencyCode: input.currencyCode,
          },
        },
      });

      const saved = await tx.organizationCurrencyRate.upsert({
        where: {
          organizationId_currencyCode: {
            organizationId: actor.organizationId,
            currencyCode: input.currencyCode,
          },
        },
        create: {
          organizationId: actor.organizationId,
          currencyCode: input.currencyCode,
          rateToBase: new Prisma.Decimal(rateFormatted),
        },
        update: {
          rateToBase: new Prisma.Decimal(rateFormatted),
        },
      });

      await this.auditLog.record(tx, {
        organizationId: actor.organizationId,
        actorId: actor.userId,
        actorRole: actor.role,
        action: "ORGANIZATION_CURRENCY_RATE_UPSERTED",
        entityType: "ORGANIZATION_CURRENCY_RATE",
        entityId: saved.id,
        beforeJson: existing
          ? { currencyCode: existing.currencyCode, rateToBase: existing.rateToBase.toString() }
          : null,
        afterJson: {
          currencyCode: saved.currencyCode,
          rateToBase: saved.rateToBase.toString(),
        },
        ...meta,
      });

      return saved;
    });
  }

  async uploadOrganizationLogo(
    actor: AuthContext,
    fileBuffer: Buffer,
    meta: RequestMeta = {},
  ): Promise<Organization> {
    assertPermission(actor.role, Permission.ORG_SETTINGS_MANAGE);

    if (fileBuffer.length === 0) {
      throw new BadRequestError("Logo file cannot be empty");
    }
    if (fileBuffer.length > this.env.MAX_LOGO_BYTES) {
      throw new BadRequestError(
        `Logo file exceeds max allowed size (${this.env.MAX_LOGO_BYTES} bytes)`,
      );
    }

    const detected = await fileTypeFromBuffer(fileBuffer);
    if (!detected) {
      throw new BadRequestError("Unable to verify logo file signature; upload PNG, JPEG, or WebP");
    }

    const ext = ALLOWED_LOGO_MIME_TO_EXT[detected.mime];
    if (!ext) {
      throw new BadRequestError(
        `Unsupported logo file type (${detected.mime}); only PNG, JPEG, and WebP are permitted`,
      );
    }

    const newKey = `orgs/${actor.organizationId}/logo/${randomUUID()}.${ext}`;

    await this.storage.putObject({
      key: newKey,
      body: fileBuffer,
      contentType: detected.mime,
      contentLength: fileBuffer.length,
    });

    let previousKey: string | null = null;
    let updatedOrg: Organization;

    try {
      updatedOrg = await this.prisma.$transaction(async (tx) => {
        const current = await tx.organization.findUnique({
          where: { id: actor.organizationId },
        });
        if (!current) {
          throw new NotFoundError("Organization not found");
        }
        previousKey = current.logoStorageKey;

        const saved = await tx.organization.update({
          where: { id: actor.organizationId },
          data: { logoStorageKey: newKey },
        });

        await this.auditLog.record(tx, {
          organizationId: actor.organizationId,
          actorId: actor.userId,
          actorRole: actor.role,
          action: "ORGANIZATION_LOGO_UPDATED",
          entityType: "ORGANIZATION",
          entityId: actor.organizationId,
          beforeJson: { logoStorageKey: previousKey },
          afterJson: {
            logoStorageKey: newKey,
            mimeType: detected.mime,
            sizeBytes: fileBuffer.length,
          },
          ...meta,
        });

        return saved;
      });
    } catch (error) {
      await this.storage.deleteObject(newKey).catch((cleanupErr) => {
        this.logger.warn(
          { err: cleanupErr, newKey },
          "Failed to clean up logo object after DB rollback",
        );
      });
      throw error;
    }

    if (previousKey && previousKey !== newKey) {
      await this.storage.deleteObject(previousKey).catch((cleanupErr) => {
        this.logger.warn(
          { err: cleanupErr, previousKey },
          "Post-commit deletion of previous organization logo failed",
        );
      });
    }

    return updatedOrg;
  }

  async getOrganizationLogoStream(organizationId: string): Promise<{
    stream: Readable;
    contentType: string;
  }> {
    const org = await this.prisma.organization.findUnique({
      where: { id: organizationId },
      select: { logoStorageKey: true },
    });
    if (!org?.logoStorageKey) {
      throw new NotFoundError("Organization logo has not been uploaded");
    }

    const stream = await this.storage.getObjectStream(org.logoStorageKey);
    return {
      stream,
      contentType: inferLogoContentType(org.logoStorageKey),
    };
  }
}
