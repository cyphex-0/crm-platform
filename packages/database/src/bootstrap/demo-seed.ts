import { normalizeEmail, toDecimal, type UserRole } from "@bizpilot/shared";
import { Prisma } from "@prisma/client";
import argon2 from "argon2";
import type { BizPilotPrismaClient } from "../client.js";
import {
  DEFAULT_LEAD_SCORING_RULES,
  DEFAULT_ORGANIZATION_SETTINGS,
  DEFAULT_PIPELINE_STAGES,
  DEFAULT_WIN_LOSS_REASONS,
} from "./default-workspace-config.js";

export const DEMO_WORKSPACE_NAME = "BizPilot Demo Workspace";
export const DEMO_WORKSPACE_SLUG = "bizpilot-demo";
export const DEFAULT_DEMO_PASSWORD = "BizPilot@2026";

export interface DemoAccountDefinition {
  email: string;
  fullName: string;
  role: UserRole;
  isRoutingEligible: boolean;
  isAvailableForRouting: boolean;
}

export const DEMO_ACCOUNTS: readonly DemoAccountDefinition[] = [
  {
    email: "admin@bizpilot.demo",
    fullName: "Demo Admin",
    role: "ADMIN",
    isRoutingEligible: false,
    isAvailableForRouting: false,
  },
  {
    email: "manager@bizpilot.demo",
    fullName: "Demo Sales Manager",
    role: "MANAGER",
    isRoutingEligible: false,
    isAvailableForRouting: false,
  },
  {
    email: "rep@bizpilot.demo",
    fullName: "Demo Sales Rep",
    role: "REP",
    isRoutingEligible: true,
    isAvailableForRouting: true,
  },
];

export interface SeedDemoWorkspaceOptions {
  password?: string;
}

export interface SeedDemoWorkspaceResult {
  organizationId: string;
  organizationSlug: string;
  organizationName: string;
  users: Array<{
    id: string;
    email: string;
    role: UserRole;
    fullName: string;
  }>;
  insertedScoringRules: number;
}

/**
 * Returns `true` only when demo seeding is explicitly opted out via `DISABLE_DEMO_SEED`.
 */
export function isDemoSeedDisabled(env: NodeJS.ProcessEnv = process.env): boolean {
  const raw = env.DISABLE_DEMO_SEED?.trim().toLowerCase();
  return raw === "true" || raw === "1";
}

/**
 * Resolves the demo account password from `SEED_DEMO_PASSWORD`, falling back cleanly to
 * `DEFAULT_DEMO_PASSWORD` across all environments (including live evaluation deployments).
 */
export function resolveDemoPassword(env: NodeJS.ProcessEnv = process.env): string {
  const configured = env.SEED_DEMO_PASSWORD?.trim();
  return configured && configured.length > 0 ? configured : DEFAULT_DEMO_PASSWORD;
}

/**
 * Idempotently seeds the `bizpilot-demo` workspace with all default tenant configs and
 * 3 active role accounts (`ADMIN`, `MANAGER`, `REP`). Safe to run repeatedly on any
 * environment without creating duplicate organizations, stages, reasons, scoring rules, or users.
 */
export async function seedDemoWorkspace(
  prisma: BizPilotPrismaClient,
  options: SeedDemoWorkspaceOptions = {},
): Promise<SeedDemoWorkspaceResult> {
  const password = options.password?.trim() || resolveDemoPassword();
  // Match apps/api AuthService Argon2id hashing parameters exactly, outside the DB transaction.
  const passwordHash = await argon2.hash(password, { type: argon2.argon2id });

  return prisma.$transaction(async (tx) => {
    const organization = await tx.organization.upsert({
      where: { slug: DEMO_WORKSPACE_SLUG },
      update: {
        name: DEMO_WORKSPACE_NAME,
        status: "ACTIVE",
      },
      create: {
        name: DEMO_WORKSPACE_NAME,
        slug: DEMO_WORKSPACE_SLUG,
        status: "ACTIVE",
      },
    });

    const taxRateDecimal = new Prisma.Decimal(
      toDecimal(DEFAULT_ORGANIZATION_SETTINGS.defaultTaxRate).toFixed(2),
    );
    const settingsPayload = {
      defaultCurrency: DEFAULT_ORGANIZATION_SETTINGS.defaultCurrency,
      defaultTaxRate: taxRateDecimal,
      timezone: DEFAULT_ORGANIZATION_SETTINGS.timezone,
      defaultPhoneCountry: DEFAULT_ORGANIZATION_SETTINGS.defaultPhoneCountry,
      fiscalYearStartMonth: DEFAULT_ORGANIZATION_SETTINGS.fiscalYearStartMonth,
      staleDealInactivityDays: DEFAULT_ORGANIZATION_SETTINGS.staleDealInactivityDays,
      staleDealStageDays: DEFAULT_ORGANIZATION_SETTINGS.staleDealStageDays,
      taskReminderLeadMinutes: DEFAULT_ORGANIZATION_SETTINGS.taskReminderLeadMinutes,
      renewalAlertLeadDaysJson: [
        ...DEFAULT_ORGANIZATION_SETTINGS.renewalAlertLeadDaysJson,
      ] as Prisma.InputJsonValue,
      repVisibilityScope: DEFAULT_ORGANIZATION_SETTINGS.repVisibilityScope,
      leadScoreHotThreshold: DEFAULT_ORGANIZATION_SETTINGS.leadScoreHotThreshold,
      leadScoreWarmThreshold: DEFAULT_ORGANIZATION_SETTINGS.leadScoreWarmThreshold,
      activityOutcomeTagsJson: [
        ...DEFAULT_ORGANIZATION_SETTINGS.activityOutcomeTagsJson,
      ] as Prisma.InputJsonValue,
      rolePoliciesJson: {
        ...DEFAULT_ORGANIZATION_SETTINGS.rolePoliciesJson,
      } as Prisma.InputJsonValue,
    };

    await tx.organizationSettings.upsert({
      where: { organizationId: organization.id },
      update: {},
      create: {
        organizationId: organization.id,
        ...settingsPayload,
      },
    });

    for (const stage of DEFAULT_PIPELINE_STAGES) {
      await tx.pipelineStage.upsert({
        where: {
          organizationId_slug: {
            organizationId: organization.id,
            slug: stage.slug,
          },
        },
        update: {},
        create: {
          organizationId: organization.id,
          name: stage.name,
          slug: stage.slug,
          order: stage.order,
          winProbability: new Prisma.Decimal(toDecimal(stage.winProbability).toFixed(2)),
          color: stage.color,
          isInitialQualified: stage.isInitialQualified,
          isClosed: stage.isClosed,
          isWon: stage.isWon,
          staleDaysOverride: stage.staleDaysOverride,
          isActive: true,
        },
      });
    }

    for (const reason of DEFAULT_WIN_LOSS_REASONS) {
      await tx.winLossReason.upsert({
        where: {
          organizationId_type_label: {
            organizationId: organization.id,
            type: reason.type,
            label: reason.label,
          },
        },
        update: {},
        create: {
          organizationId: organization.id,
          type: reason.type,
          label: reason.label,
          isActive: true,
          sortOrder: reason.sortOrder,
        },
      });
    }

    // LeadScoringRule has no unique constraint on (organizationId, name), so deduplicate explicitly.
    const existingRules = await tx.leadScoringRule.findMany({
      where: { organizationId: organization.id },
      select: { name: true },
    });
    const existingRuleNames = new Set(existingRules.map((rule) => rule.name));
    const missingRules = DEFAULT_LEAD_SCORING_RULES.filter(
      (rule) => !existingRuleNames.has(rule.name),
    );
    if (missingRules.length > 0) {
      await tx.leadScoringRule.createMany({
        data: missingRules.map((rule) => ({
          organizationId: organization.id,
          name: rule.name,
          ruleType: rule.ruleType,
          conditionJson: { ...rule.conditionJson } as Prisma.InputJsonValue,
          points: rule.points,
          isActive: true,
        })),
      });
    }

    const seededUsers: SeedDemoWorkspaceResult["users"] = [];
    for (const account of DEMO_ACCOUNTS) {
      const normalizedEmail = normalizeEmail(account.email);
      const user = await tx.user.upsert({
        where: { normalizedEmail },
        update: {
          organizationId: organization.id,
          email: account.email,
          fullName: account.fullName,
          role: account.role,
          status: "ACTIVE",
          passwordHash,
          failedLoginAttempts: 0,
          lockedUntil: null,
          isRoutingEligible: account.isRoutingEligible,
          isAvailableForRouting: account.isAvailableForRouting,
        },
        create: {
          organizationId: organization.id,
          email: account.email,
          normalizedEmail,
          fullName: account.fullName,
          role: account.role,
          status: "ACTIVE",
          passwordHash,
          failedLoginAttempts: 0,
          lockedUntil: null,
          isRoutingEligible: account.isRoutingEligible,
          isAvailableForRouting: account.isAvailableForRouting,
        },
      });
      seededUsers.push({
        id: user.id,
        email: user.email,
        role: user.role,
        fullName: user.fullName,
      });
    }

    return {
      organizationId: organization.id,
      organizationSlug: organization.slug,
      organizationName: organization.name,
      users: seededUsers,
      insertedScoringRules: missingRules.length,
    };
  });
}
