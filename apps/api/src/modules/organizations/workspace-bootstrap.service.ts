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
   * Idempotently and race-safely seeds default system-preset SavedViews for an organization.
   * Also removes any stale system presets that are no longer in `DEFAULT_SAVED_VIEWS`.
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
    const expectedKeys = new Set(DEFAULT_SAVED_VIEWS.map((p) => `${p.entityType}:${p.name}`));
    if (
      existing.length === expectedKeys.size &&
      existing.every((v) => expectedKeys.has(`${v.entityType}:${v.name}`))
    ) {
      return 0;
    }

    const validNames = DEFAULT_SAVED_VIEWS.map((p) => p.name);
    await db.savedView.deleteMany({
      where: {
        organizationId,
        isSystemPreset: true,
        name: { notIn: validNames },
      },
    });

    let inserted = 0;
    for (const preset of DEFAULT_SAVED_VIEWS) {
      const filtersStr = JSON.stringify(preset.filtersJson);
      const sortStr = JSON.stringify(preset.sortJson);
      const columnsStr = preset.columnsJson ? JSON.stringify(preset.columnsJson) : null;
      const count = await db.$executeRaw`
        INSERT INTO "SavedView" (
          "id",
          "organizationId",
          "createdById",
          "entityType",
          "name",
          "filtersJson",
          "sortJson",
          "columnsJson",
          "isShared",
          "isSystemPreset",
          "createdAt",
          "updatedAt"
        )
        VALUES (
          gen_random_uuid(),
          ${organizationId}::uuid,
          ${createdById}::uuid,
          ${preset.entityType}::"SavedViewEntityType",
          ${preset.name},
          ${filtersStr}::jsonb,
          ${sortStr}::jsonb,
          ${columnsStr}::jsonb,
          true,
          true,
          NOW(),
          NOW()
        )
        ON CONFLICT ("organizationId", "entityType", "name")
        WHERE "isSystemPreset" = true
        DO NOTHING
      `;
      inserted += Number(count);
    }
    return inserted;
  }
}
