import { toDecimal } from "@bizpilot/shared";
import {
  DEFAULT_LEAD_SCORING_RULES,
  DEFAULT_ORGANIZATION_SETTINGS,
  DEFAULT_PIPELINE_STAGES,
  DEFAULT_SAVED_VIEWS,
  DEFAULT_WIN_LOSS_REASONS,
  type BizPilotPrismaClient,
  Prisma,
} from "@bizpilot/database";

/**
 * Seeds a newly registered organization's tenant configuration exclusively from
 * `default-workspace-config.ts` inside the registration `$transaction`.
 */
export class WorkspaceBootstrapService {
  async bootstrap(tx: Prisma.TransactionClient, organizationId: string): Promise<void> {
    const taxRateDecimal = toDecimal(DEFAULT_ORGANIZATION_SETTINGS.defaultTaxRate).toFixed(2);

    await tx.organizationSettings.create({
      data: {
        organizationId,
        defaultCurrency: DEFAULT_ORGANIZATION_SETTINGS.defaultCurrency,
        defaultTaxRate: new Prisma.Decimal(taxRateDecimal),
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
      },
    });

    await tx.pipelineStage.createMany({
      data: DEFAULT_PIPELINE_STAGES.map((stage) => ({
        organizationId,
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
      })),
    });

    await tx.winLossReason.createMany({
      data: DEFAULT_WIN_LOSS_REASONS.map((reason) => ({
        organizationId,
        type: reason.type,
        label: reason.label,
        isActive: true,
        sortOrder: reason.sortOrder,
      })),
    });

    await tx.leadScoringRule.createMany({
      data: DEFAULT_LEAD_SCORING_RULES.map((rule) => ({
        organizationId,
        name: rule.name,
        ruleType: rule.ruleType,
        conditionJson: { ...rule.conditionJson } as Prisma.InputJsonValue,
        points: rule.points,
        isActive: true,
      })),
    });
  }

  /**
   * Idempotently seeds default system-preset SavedViews for an organization.
   * Safe to call both during workspace registration and as a backfill for existing orgs.
   */
  async ensureDefaultSavedViews(
    db: BizPilotPrismaClient | Prisma.TransactionClient,
    organizationId: string,
    createdById: string,
  ): Promise<number> {
    const existing = await db.savedView.findMany({
      where: { organizationId, isSystemPreset: true },
      select: { entityType: true, name: true },
    });
    const existingKeys = new Set(existing.map((v) => `${v.entityType}:${v.name}`));
    const missing = DEFAULT_SAVED_VIEWS.filter(
      (preset) => !existingKeys.has(`${preset.entityType}:${preset.name}`),
    );
    if (missing.length === 0) return 0;

    await db.savedView.createMany({
      data: missing.map((preset) => ({
        organizationId,
        createdById,
        entityType: preset.entityType,
        name: preset.name,
        filtersJson: { ...preset.filtersJson } as Prisma.InputJsonValue,
        sortJson: { ...preset.sortJson } as Prisma.InputJsonValue,
        columnsJson: preset.columnsJson
          ? ([...preset.columnsJson] as Prisma.InputJsonValue)
          : undefined,
        isShared: true,
        isSystemPreset: true,
      })),
    });
    return missing.length;
  }
}
