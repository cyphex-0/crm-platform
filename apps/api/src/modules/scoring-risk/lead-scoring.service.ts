import {
  BadRequestError,
  NotFoundError,
  Permission,
  assertPermission,
  type LeadScoreTier,
  type LeadScoringRuleType,
} from "@bizpilot/shared";
import {
  Prisma,
  type BizPilotPrismaClient,
  type Lead,
  type LeadScoringRule,
} from "@bizpilot/database";
import type { AuthContext } from "../../types/express.d.js";
import type { AuditLogService } from "../audit-recycle/audit-log.service.js";
import type { RequestMeta } from "../common/request-meta.js";
import type { LeadScoringHook } from "../web-to-lead/web-lead-ingestion.service.js";
import {
  type ScorableLeadField,
  upsertLeadScoringRuleSchema,
  validateRuleCondition,
  type UpsertLeadScoringRuleInput,
} from "./scoring.schema.js";

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const RECALC_BATCH_SIZE = 100;

export interface LeadScoringRuleDto {
  id: string;
  organizationId: string;
  name: string;
  ruleType: LeadScoringRuleType;
  conditionJson: Record<string, unknown>;
  points: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface ScoreBreakdownItem {
  ruleId: string;
  name: string;
  ruleType: LeadScoringRuleType;
  points: number;
  matched: boolean;
  reason: string;
}

export interface LeadScoreBreakdown {
  rawTotal: number;
  clampedScore: number;
  tier: LeadScoreTier;
  hotThreshold: number;
  warmThreshold: number;
  evaluatedAt: string;
  rulesApplied: ScoreBreakdownItem[];
}

export interface ScoreEvaluationResult {
  score: number;
  scoreTier: LeadScoreTier;
  scoreBreakdownJson: LeadScoreBreakdown;
}

export interface RecalculateScoresResult {
  processedCount: number;
  hotCount: number;
  warmCount: number;
  coldCount: number;
}

function toRuleDto(record: LeadScoringRule): LeadScoringRuleDto {
  return {
    id: record.id,
    organizationId: record.organizationId,
    name: record.name,
    ruleType: record.ruleType,
    conditionJson:
      record.conditionJson &&
      typeof record.conditionJson === "object" &&
      !Array.isArray(record.conditionJson)
        ? (record.conditionJson as Record<string, unknown>)
        : {},
    points: record.points,
    isActive: record.isActive,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

function hasFieldValue(lead: Lead, field: ScorableLeadField): boolean {
  switch (field) {
    case "email":
      return Boolean(lead.email && lead.email.trim().length > 0);
    case "phone":
      return Boolean(lead.phone && lead.phone.trim().length > 0);
    case "companyName":
      return Boolean(lead.companyName && lead.companyName.trim().length > 0);
    case "jobTitle":
      return Boolean(lead.jobTitle && lead.jobTitle.trim().length > 0);
    case "estimatedValue":
      return lead.estimatedValue !== null && lead.estimatedValue !== undefined;
    case "notes":
      return Boolean(lead.notes && lead.notes.trim().length > 0);
    case "notesSummary":
      return Boolean(lead.notesSummary && lead.notesSummary.trim().length > 0);
  }
}

export function computeTierFromThresholds(
  score: number,
  hotThreshold: number,
  warmThreshold: number,
): LeadScoreTier {
  if (score >= hotThreshold) return "HOT";
  if (score >= warmThreshold) return "WARM";
  return "COLD";
}

/**
 * Pure deterministic lead scoring evaluator. Never uses hardcoded thresholds or weights;
 * evaluates strictly from persisted `LeadScoringRule` rows and `OrganizationSettings`.
 */
export function evaluateLeadScore(params: {
  lead: Lead;
  rules: readonly LeadScoringRule[];
  activityCount: number;
  emailEngagementCount: number;
  hotThreshold: number;
  warmThreshold: number;
  now?: Date;
}): ScoreEvaluationResult {
  const now = params.now ?? new Date();
  const rulesApplied: ScoreBreakdownItem[] = [];
  let rawTotal = 0;

  for (const rule of params.rules) {
    if (!rule.isActive) continue;
    const cond =
      rule.conditionJson &&
      typeof rule.conditionJson === "object" &&
      !Array.isArray(rule.conditionJson)
        ? (rule.conditionJson as Record<string, unknown>)
        : {};

    let matched = false;
    let reason = "";

    switch (rule.ruleType) {
      case "FIELD_PRESENT": {
        const field = String(cond.field ?? "") as ScorableLeadField;
        matched = hasFieldValue(params.lead, field);
        reason = matched ? `${field} is provided` : `${field} is missing`;
        break;
      }
      case "SOURCE_EQUALS": {
        const targetSource = String(cond.source ?? "");
        matched = params.lead.source === targetSource;
        reason = matched
          ? `Lead source is ${targetSource}`
          : `Lead source (${params.lead.source}) does not match ${targetSource}`;
        break;
      }
      case "ACTIVITY_COUNT_GTE": {
        const minActivities = Number(cond.minActivities ?? 1);
        matched = params.activityCount >= minActivities;
        reason = matched
          ? `${params.activityCount} activities logged (>= ${minActivities})`
          : `${params.activityCount} activities logged (< ${minActivities})`;
        break;
      }
      case "EMAIL_ENGAGED": {
        const minEngagements = Number(cond.minEngagements ?? 1);
        matched = params.emailEngagementCount >= minEngagements;
        reason = matched
          ? `${params.emailEngagementCount} email engagement(s) (>= ${minEngagements})`
          : `${params.emailEngagementCount} email engagement(s) (< ${minEngagements})`;
        break;
      }
      case "INACTIVITY_PENALTY": {
        const inactiveDays = Number(cond.inactiveDays ?? 14);
        const lastTouch = params.lead.lastActivityAt ?? params.lead.createdAt;
        const elapsedDays = Math.floor((now.getTime() - lastTouch.getTime()) / MS_PER_DAY);
        matched = elapsedDays >= inactiveDays;
        reason = matched
          ? `Inactive for ${elapsedDays} days (>= ${inactiveDays})`
          : `Active within ${elapsedDays} days (< ${inactiveDays})`;
        break;
      }
    }

    if (matched) {
      rawTotal += rule.points;
    }

    rulesApplied.push({
      ruleId: rule.id,
      name: rule.name,
      ruleType: rule.ruleType,
      points: rule.points,
      matched,
      reason,
    });
  }

  const clampedScore = Math.max(0, Math.min(100, rawTotal));
  const tier = computeTierFromThresholds(clampedScore, params.hotThreshold, params.warmThreshold);

  return {
    score: clampedScore,
    scoreTier: tier,
    scoreBreakdownJson: {
      rawTotal,
      clampedScore,
      tier,
      hotThreshold: params.hotThreshold,
      warmThreshold: params.warmThreshold,
      evaluatedAt: now.toISOString(),
      rulesApplied,
    },
  };
}

export class LeadScoringService implements LeadScoringHook {
  constructor(
    private readonly prisma: BizPilotPrismaClient,
    private readonly auditLog: AuditLogService,
  ) {}

  async listRules(actor: AuthContext): Promise<LeadScoringRuleDto[]> {
    assertPermission(actor.role, Permission.SCORING_READ);
    const rules = await this.prisma.leadScoringRule.findMany({
      where: { organizationId: actor.organizationId },
      orderBy: [{ isActive: "desc" }, { points: "desc" }, { name: "asc" }],
    });
    return rules.map(toRuleDto);
  }

  async upsertRule(
    actor: AuthContext,
    rawInput: UpsertLeadScoringRuleInput,
    meta: RequestMeta = {},
  ): Promise<LeadScoringRuleDto> {
    assertPermission(actor.role, Permission.SCORING_MANAGE);
    const input = upsertLeadScoringRuleSchema.parse(rawInput);
    const validatedCondition = validateRuleCondition(input.ruleType, input.conditionJson);

    return this.prisma.$transaction(async (tx) => {
      if (input.id) {
        const existing = await tx.leadScoringRule.findFirst({
          where: { id: input.id, organizationId: actor.organizationId },
        });
        if (!existing) {
          throw new NotFoundError("Lead scoring rule not found", { ruleId: input.id });
        }
        const updated = await tx.leadScoringRule.update({
          where: { id: existing.id },
          data: {
            name: input.name,
            ruleType: input.ruleType,
            conditionJson: validatedCondition as Prisma.InputJsonValue,
            points: input.points,
            isActive: input.isActive,
          },
        });
        await this.auditLog.record(tx, {
          organizationId: actor.organizationId,
          actorId: actor.userId,
          actorRole: actor.role,
          action: "LEAD_SCORING_RULE_UPDATED",
          entityType: "LEAD_SCORING_RULE",
          entityId: updated.id,
          beforeJson: {
            name: existing.name,
            ruleType: existing.ruleType,
            conditionJson: existing.conditionJson,
            points: existing.points,
            isActive: existing.isActive,
          },
          afterJson: {
            name: updated.name,
            ruleType: updated.ruleType,
            conditionJson: updated.conditionJson,
            points: updated.points,
            isActive: updated.isActive,
          },
          ...meta,
        });
        return toRuleDto(updated);
      }

      const created = await tx.leadScoringRule.create({
        data: {
          organizationId: actor.organizationId,
          name: input.name,
          ruleType: input.ruleType,
          conditionJson: validatedCondition as Prisma.InputJsonValue,
          points: input.points,
          isActive: input.isActive,
        },
      });
      await this.auditLog.record(tx, {
        organizationId: actor.organizationId,
        actorId: actor.userId,
        actorRole: actor.role,
        action: "LEAD_SCORING_RULE_CREATED",
        entityType: "LEAD_SCORING_RULE",
        entityId: created.id,
        beforeJson: null,
        afterJson: {
          name: created.name,
          ruleType: created.ruleType,
          conditionJson: created.conditionJson,
          points: created.points,
          isActive: created.isActive,
        },
        ...meta,
      });
      return toRuleDto(created);
    });
  }

  async deleteRule(actor: AuthContext, id: string, meta: RequestMeta = {}): Promise<boolean> {
    assertPermission(actor.role, Permission.SCORING_MANAGE);
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.leadScoringRule.findFirst({
        where: { id, organizationId: actor.organizationId },
      });
      if (!existing) {
        throw new NotFoundError("Lead scoring rule not found", { ruleId: id });
      }
      await tx.leadScoringRule.delete({ where: { id: existing.id } });
      await this.auditLog.record(tx, {
        organizationId: actor.organizationId,
        actorId: actor.userId,
        actorRole: actor.role,
        action: "LEAD_SCORING_RULE_DELETED",
        entityType: "LEAD_SCORING_RULE",
        entityId: existing.id,
        beforeJson: {
          name: existing.name,
          ruleType: existing.ruleType,
          conditionJson: existing.conditionJson,
          points: existing.points,
          isActive: existing.isActive,
        },
        afterJson: null,
        ...meta,
      });
      return true;
    });
  }

  /**
   * Implements Phase 6's `LeadScoringHook` seam. Evaluates and persists score + breakdown
   * for a single lead inside an active PostgreSQL transaction.
   */
  async scoreLeadInTransaction(
    tx: Prisma.TransactionClient,
    leadId: string,
    organizationId: string,
  ): Promise<void> {
    await this.evaluateAndPersistLead(tx, leadId, organizationId);
  }

  async evaluateAndPersistLead(
    tx: Prisma.TransactionClient,
    leadId: string,
    organizationId: string,
    now = new Date(),
  ): Promise<ScoreEvaluationResult | null> {
    const [lead, settings, rules, activityCount, emailEngagementCount] = await Promise.all([
      tx.lead.findFirst({
        where: { id: leadId, organizationId, deletedAt: null },
      }),
      tx.organizationSettings.findUnique({
        where: { organizationId },
        select: { leadScoreHotThreshold: true, leadScoreWarmThreshold: true },
      }),
      tx.leadScoringRule.findMany({
        where: { organizationId, isActive: true },
        orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      }),
      tx.activity.count({
        where: { organizationId, leadId, deletedAt: null },
      }),
      tx.activity.count({
        where: {
          organizationId,
          leadId,
          deletedAt: null,
          type: "EMAIL_ENGAGEMENT",
        },
      }),
    ]);

    if (!lead || !settings) {
      return null;
    }

    const evaluation = evaluateLeadScore({
      lead,
      rules,
      activityCount,
      emailEngagementCount,
      hotThreshold: settings.leadScoreHotThreshold,
      warmThreshold: settings.leadScoreWarmThreshold,
      now,
    });

    await tx.lead.update({
      where: { id: lead.id },
      data: {
        score: evaluation.score,
        scoreTier: evaluation.scoreTier,
        scoreBreakdownJson: evaluation.scoreBreakdownJson as unknown as Prisma.InputJsonValue,
      },
    });

    return evaluation;
  }

  async recalculateOrganizationLeadScores(
    actor: AuthContext,
    meta: RequestMeta = {},
  ): Promise<RecalculateScoresResult> {
    assertPermission(actor.role, Permission.SCORING_MANAGE);
    const organizationId = actor.organizationId;

    const [settings, rules] = await Promise.all([
      this.prisma.organizationSettings.findUnique({
        where: { organizationId },
        select: { leadScoreHotThreshold: true, leadScoreWarmThreshold: true },
      }),
      this.prisma.leadScoringRule.findMany({
        where: { organizationId, isActive: true },
        orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      }),
    ]);

    if (!settings) {
      throw new BadRequestError("Organization settings not found");
    }

    const now = new Date();
    let processedCount = 0;
    let hotCount = 0;
    let warmCount = 0;
    let coldCount = 0;
    let cursorId: string | undefined;

    while (true) {
      const batch = await this.prisma.lead.findMany({
        where: {
          organizationId,
          deletedAt: null,
          status: { not: "CONVERTED" },
          ...(cursorId ? { id: { gt: cursorId } } : {}),
        },
        orderBy: { id: "asc" },
        take: RECALC_BATCH_SIZE,
      });

      if (batch.length === 0) {
        break;
      }

      const leadIds = batch.map((l) => l.id);
      const [activityCounts, engagementCounts] = await Promise.all([
        this.prisma.activity.groupBy({
          by: ["leadId"],
          where: { organizationId, leadId: { in: leadIds }, deletedAt: null },
          _count: { _all: true },
        }),
        this.prisma.activity.groupBy({
          by: ["leadId"],
          where: {
            organizationId,
            leadId: { in: leadIds },
            deletedAt: null,
            type: "EMAIL_ENGAGEMENT",
          },
          _count: { _all: true },
        }),
      ]);

      const activityMap = new Map<string, number>();
      for (const row of activityCounts) {
        if (row.leadId) activityMap.set(row.leadId, row._count._all);
      }
      const engagementMap = new Map<string, number>();
      for (const row of engagementCounts) {
        if (row.leadId) engagementMap.set(row.leadId, row._count._all);
      }

      await this.prisma.$transaction(async (tx) => {
        for (const lead of batch) {
          const result = evaluateLeadScore({
            lead,
            rules,
            activityCount: activityMap.get(lead.id) ?? 0,
            emailEngagementCount: engagementMap.get(lead.id) ?? 0,
            hotThreshold: settings.leadScoreHotThreshold,
            warmThreshold: settings.leadScoreWarmThreshold,
            now,
          });
          await tx.lead.update({
            where: { id: lead.id },
            data: {
              score: result.score,
              scoreTier: result.scoreTier,
              scoreBreakdownJson: result.scoreBreakdownJson as unknown as Prisma.InputJsonValue,
            },
          });
          processedCount += 1;
          if (result.scoreTier === "HOT") hotCount += 1;
          else if (result.scoreTier === "WARM") warmCount += 1;
          else coldCount += 1;
        }
      });

      cursorId = batch[batch.length - 1]?.id;
      if (batch.length < RECALC_BATCH_SIZE) {
        break;
      }
    }

    await this.prisma.$transaction(async (tx) => {
      await this.auditLog.record(tx, {
        organizationId,
        actorId: actor.userId,
        actorRole: actor.role,
        action: "LEAD_SCORES_RECALCULATED",
        entityType: "ORGANIZATION",
        entityId: organizationId,
        beforeJson: null,
        afterJson: { processedCount, hotCount, warmCount, coldCount },
        ...meta,
      });
    });

    return { processedCount, hotCount, warmCount, coldCount };
  }
}
