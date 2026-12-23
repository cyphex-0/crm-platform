import { randomUUID } from "node:crypto";
import { disconnectPrisma, withAdvisoryLock, Pool } from "@bizpilot/database";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runStaleDealsSweep } from "../jobs/stale-deals.job.js";
import { createLogger } from "../infrastructure/logger.js";
import { NotificationService } from "../modules/notifications/notification.service.js";
import { evaluateLeadScore } from "../modules/scoring-risk/lead-scoring.service.js";
import { StaleDealRiskService } from "../modules/scoring-risk/stale-deal-risk.service.js";
import { createLiveTestHarness, type LiveTestHarness } from "./phase1-helpers.js";

async function registerOrganization(harness: LiveTestHarness, label: string) {
  const suffix = randomUUID().slice(0, 8);
  const response = await request(harness.runtime.app)
    .post("/api/v1/auth/register-workspace")
    .send({
      organizationName: `${label} ${suffix}`,
      fullName: `${label} Admin`,
      email: `${label.toLowerCase().replaceAll(" ", "-")}-${suffix}@example.com`,
      password: "Password123!",
    });

  expect(response.status, JSON.stringify(response.body)).toBe(201);
  return {
    id: response.body.organization.id as string,
    token: response.body.accessToken as string,
    userId: response.body.user.id as string,
  };
}

async function loginAsRole(
  harness: LiveTestHarness,
  _adminToken: string,
  organizationId: string,
  role: "MANAGER" | "REP",
) {
  const argon2 = await import("argon2");
  const suffix = randomUUID().slice(0, 8);
  const email = `${role.toLowerCase()}-${suffix}@example.com`;
  const password = "Password123!";
  const passwordHash = await argon2.hash(password);
  const user = await harness.prisma.user.create({
    data: {
      organizationId,
      email,
      normalizedEmail: email.toLowerCase(),
      passwordHash,
      fullName: `${role} ${suffix}`,
      role,
      status: "ACTIVE",
    },
  });
  const loginRes = await request(harness.runtime.app)
    .post("/api/v1/auth/login")
    .send({ email, password });
  expect(loginRes.status, JSON.stringify(loginRes.body)).toBe(200);
  return { id: user.id, token: loginRes.body.accessToken as string, email };
}

async function graphqlRequest<TData = Record<string, unknown>>(
  harness: LiveTestHarness,
  token: string,
  query: string,
  variables: Record<string, unknown> = {},
) {
  const response = await request(harness.runtime.app)
    .post("/graphql")
    .set("Authorization", `Bearer ${token}`)
    .send({ query, variables });

  expect(response.status).toBe(200);
  return response.body as {
    data?: TData;
    errors?: Array<{ message: string; extensions?: { code?: string; httpStatus?: number } }>;
  };
}

describe("Phase 7: Weighted Lead Scoring & Stale Deal Risk Detection", () => {
  let harness: LiveTestHarness;

  beforeAll(async () => {
    harness = await createLiveTestHarness();
  }, 60_000);

  afterAll(async () => {
    if (harness) {
      await harness.close();
    }
    await disconnectPrisma();
  });

  it("evaluates lead scores deterministically with clamping, breakdown, and custom thresholds", () => {
    const now = new Date("2026-12-23T12:00:00.000Z");
    const mockLead = {
      id: randomUUID(),
      organizationId: randomUUID(),
      firstName: "Asha",
      lastName: "Rahman",
      fullName: "Asha Rahman",
      jobTitle: "CTO",
      companyName: "Delta Soft",
      customSourceLabel: null,
      email: "asha@deltasoft.example",
      normalizedEmail: "asha@deltasoft.example",
      phone: "+8801711112222",
      normalizedPhone: "+8801711112222",
      tags: [],
      status: "NEW",
      source: "REFERRAL",
      score: 0,
      scoreTier: "COLD",
      scoreBreakdownJson: null,
      estimatedValue: null,
      notes: "Urgent ERP evaluation",
      notesSummary: null,
      customFieldsJson: null,
      lastActivityAt: new Date("2026-12-01T00:00:00.000Z"),
      ownerId: null,
      convertedAt: null,
      convertedById: null,
      convertedContactId: null,
      convertedCompanyId: null,
      convertedDealId: null,
      deletedById: null,
      version: 1,
      deletedAt: null,
      createdAt: new Date("2026-12-01T00:00:00.000Z"),
      updatedAt: now,
    };

    const rules = [
      {
        id: "r1",
        organizationId: mockLead.organizationId,
        name: "Email",
        ruleType: "FIELD_PRESENT" as const,
        conditionJson: { field: "email" },
        points: 60,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: "r2",
        organizationId: mockLead.organizationId,
        name: "Referral",
        ruleType: "SOURCE_EQUALS" as const,
        conditionJson: { source: "REFERRAL" },
        points: 55,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: "r3",
        organizationId: mockLead.organizationId,
        name: "Inactive 14d",
        ruleType: "INACTIVITY_PENALTY" as const,
        conditionJson: { inactiveDays: 14 },
        points: -10,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: "r4",
        organizationId: mockLead.organizationId,
        name: "Disabled rule",
        ruleType: "FIELD_PRESENT" as const,
        conditionJson: { field: "phone" },
        points: 50,
        isActive: false,
        createdAt: now,
        updatedAt: now,
      },
    ];

    const res = evaluateLeadScore({
      lead: mockLead as never,
      rules: rules as never,
      activityCount: 0,
      emailEngagementCount: 0,
      hotThreshold: 80,
      warmThreshold: 50,
      now,
    });

    expect(res.scoreBreakdownJson.rawTotal).toBe(105);
    expect(res.score).toBe(100);
    expect(res.scoreTier).toBe("HOT");
    expect(res.scoreBreakdownJson.rulesApplied).toHaveLength(3);

    // Lower bound clamping to 0
    const coldRes = evaluateLeadScore({
      lead: { ...mockLead, email: null, source: "OTHER" } as never,
      rules: [rules[2]!] as never,
      activityCount: 0,
      emailEngagementCount: 0,
      hotThreshold: 80,
      warmThreshold: 50,
      now,
    });
    expect(coldRes.score).toBe(0);
    expect(coldRes.scoreTier).toBe("COLD");
  });

  it("enforces SCORING_MANAGE RBAC, scores leads on create/activity, and recalculates org leads", async () => {
    const org = await registerOrganization(harness, "ScoringOrg");
    const rep = await loginAsRole(harness, org.token, org.id, "REP");

    // Create a lead without explicit score -> auto-scored from workspace default rules
    const createRes = await graphqlRequest<{
      createLead: {
        lead: {
          id: string;
          score: number;
          scoreTier: string;
          scoreBreakdownJson: { rawTotal: number; rulesApplied: unknown[] } | null;
        };
      };
    }>(
      harness,
      org.token,
      `mutation CreateLead($input: CreateLeadInput!) {
        createLead(input: $input) {
          lead { id score scoreTier scoreBreakdownJson }
        }
      }`,
      {
        input: {
          firstName: "Nadia",
          lastName: "Khan",
          companyName: "Horizon Tech",
          email: `nadia-${randomUUID().slice(0, 6)}@horizon.example`,
          phone: "+14155550199",
          status: "NEW",
          source: "REFERRAL",
        },
      },
    );
    expect(createRes.errors).toBeUndefined();
    const lead = createRes.data!.createLead.lead;
    // Defaults: email(15) + phone(15) + companyName(10) + referral(20) = 60 -> WARM
    expect(lead.score).toBe(60);
    expect(lead.scoreTier).toBe("WARM");
    expect(lead.scoreBreakdownJson).toBeTruthy();

    // Rep can read rules but cannot manage or recalculate
    const repRulesRes = await graphqlRequest<{ leadScoringRules: Array<{ id: string }> }>(
      harness,
      rep.token,
      `query { leadScoringRules { id } }`,
    );
    expect(repRulesRes.errors).toBeUndefined();
    expect(repRulesRes.data!.leadScoringRules.length).toBeGreaterThan(0);

    const repRecalcRes = await graphqlRequest(
      harness,
      rep.token,
      `mutation { recalculateOrganizationLeadScores { processedCount } }`,
    );
    expect(repRecalcRes.errors?.[0]?.extensions?.code).toBe("FORBIDDEN");

    // Add 2 activities -> ACTIVITY_COUNT_GTE(2) adds +20 -> score 80 -> HOT
    for (let i = 0; i < 2; i += 1) {
      const actRes = await graphqlRequest(
        harness,
        org.token,
        `mutation LogAct($input: LogActivityInput!) {
          logActivity(input: $input) { id }
        }`,
        {
          input: {
            type: "CALL",
            subject: `Discovery call ${i + 1}`,
            leadId: lead.id,
          },
        },
      );
      expect(actRes.errors).toBeUndefined();
    }

    const updatedLead = await harness.prisma.lead.findUniqueOrThrow({ where: { id: lead.id } });
    expect(updatedLead.score).toBe(80);
    expect(updatedLead.scoreTier).toBe("HOT");

    // Admin adds a new bonus rule (+20 for jobTitle) and runs bulk backfill recalculation
    const upsertRes = await graphqlRequest<{ upsertLeadScoringRule: { id: string } }>(
      harness,
      org.token,
      `mutation UpsertRule($input: UpsertLeadScoringRuleInput!) {
        upsertLeadScoringRule(input: $input) { id name points isActive }
      }`,
      {
        input: {
          name: "Bonus Website Rule",
          ruleType: "FIELD_PRESENT",
          conditionJson: { field: "companyName" },
          points: 10,
          isActive: true,
        },
      },
    );
    expect(upsertRes.errors).toBeUndefined();

    const recalcRes = await graphqlRequest<{
      recalculateOrganizationLeadScores: {
        processedCount: number;
        hotCount: number;
        warmCount: number;
        coldCount: number;
      };
    }>(
      harness,
      org.token,
      `mutation { recalculateOrganizationLeadScores { processedCount hotCount warmCount coldCount } }`,
    );
    expect(recalcRes.errors).toBeUndefined();
    expect(recalcRes.data!.recalculateOrganizationLeadScores.processedCount).toBe(1);
    expect(recalcRes.data!.recalculateOrganizationLeadScores.hotCount).toBe(1);

    const afterRecalc = await harness.prisma.lead.findUniqueOrThrow({ where: { id: lead.id } });
    expect(afterRecalc.score).toBe(90);

    // Delete rule
    const delRes = await graphqlRequest<{ deleteLeadScoringRule: boolean }>(
      harness,
      org.token,
      `mutation Del($id: UUID!) { deleteLeadScoringRule(id: $id) }`,
      { id: upsertRes.data!.upsertLeadScoringRule.id },
    );
    expect(delRes.data?.deleteLeadScoringRule).toBe(true);
  });

  it("flags stale deals once per episode, skips idle job logs, resets riskAlertSentAt on activity/task/stage move, and respects advisory lock", async () => {
    const org = await registerOrganization(harness, "StaleRiskOrg");
    const logger = createLogger(harness.env);
    const notifService = new NotificationService(harness.prisma, harness.runtime.eventBus, 100);
    const staleService = new StaleDealRiskService(
      harness.prisma,
      notifService,
      harness.runtime.eventBus,
      logger,
    );

    const stages = await harness.prisma.pipelineStage.findMany({
      where: { organizationId: org.id, isActive: true, isClosed: false },
      orderBy: { order: "asc" },
    });
    const stage1 = stages[0]!;
    const stage2 = stages[1]!;

    // Set short stage override on stage1 (3 days) while org default inactivity is 7 days
    await harness.prisma.pipelineStage.update({
      where: { id: stage1.id },
      data: { staleDaysOverride: 3 },
    });

    const tenDaysAgo = new Date(Date.now() - 10 * 24 * 60 * 60 * 1000);
    const fourDaysAgo = new Date(Date.now() - 4 * 24 * 60 * 60 * 1000);
    const oneDayAgo = new Date(Date.now() - 1 * 24 * 60 * 60 * 1000);

    const inactiveDeal = await harness.prisma.deal.create({
      data: {
        organizationId: org.id,
        title: "Stale Inactive Deal",
        value: 10000,
        amount: 10000,
        baseAmount: 10000,
        currency: "USD",
        exchangeRateToBase: 1,
        status: "OPEN",
        stageId: stage2.id,
        ownerId: org.userId,
        lastActivityAt: tenDaysAgo,
        stageEnteredAt: tenDaysAgo,
      },
    });

    const stageOverrideDeal = await harness.prisma.deal.create({
      data: {
        organizationId: org.id,
        title: "Stage Override Stale Deal",
        value: 5000,
        amount: 5000,
        baseAmount: 5000,
        currency: "USD",
        exchangeRateToBase: 1,
        status: "OPEN",
        stageId: stage1.id,
        ownerId: org.userId,
        lastActivityAt: oneDayAgo,
        stageEnteredAt: fourDaysAgo,
      },
    });

    // Sweep 1: both deals flagged
    const sweep1 = await runStaleDealsSweep({
      prisma: harness.prisma,
      staleDealRiskService: staleService,
      logger,
    });
    expect(sweep1.flaggedCount).toBeGreaterThanOrEqual(2);

    const flagged1 = await harness.prisma.deal.findUniqueOrThrow({
      where: { id: inactiveDeal.id },
    });
    const flagged2 = await harness.prisma.deal.findUniqueOrThrow({
      where: { id: stageOverrideDeal.id },
    });
    expect(flagged1.isAtRisk).toBe(true);
    expect(flagged1.riskAlertSentAt).not.toBeNull();
    expect(flagged1.atRiskReason).toContain("No activity");

    expect(flagged2.isAtRisk).toBe(true);
    expect(flagged2.riskAlertSentAt).not.toBeNull();
    expect(flagged2.atRiskReason).toContain(stage1.name);

    const notifCountAfterFirst = await harness.prisma.notification.count({
      where: { organizationId: org.id, type: "DEAL_AT_RISK" },
    });
    expect(notifCountAfterFirst).toBe(2);

    const jobLogsBeforeIdle = await harness.prisma.jobExecutionLog.count({
      where: { jobName: "stale-deals" },
    });

    // Sweep 2 (idempotency + idle log skip): zero new flags, zero new notifications, zero new job log
    const sweep2 = await runStaleDealsSweep({
      prisma: harness.prisma,
      staleDealRiskService: staleService,
      logger,
    });
    expect(sweep2.flaggedCount).toBe(0);

    const notifCountAfterSecond = await harness.prisma.notification.count({
      where: { organizationId: org.id, type: "DEAL_AT_RISK" },
    });
    expect(notifCountAfterSecond).toBe(2);

    const jobLogsAfterIdle = await harness.prisma.jobExecutionLog.count({
      where: { jobName: "stale-deals" },
    });
    expect(jobLogsAfterIdle).toBe(jobLogsBeforeIdle);

    // Logging an activity clears isAtRisk AND riskAlertSentAt
    const actRes = await graphqlRequest(
      harness,
      org.token,
      `mutation Log($input: LogActivityInput!) { logActivity(input: $input) { id } }`,
      { input: { type: "NOTE", subject: "Re-engaged buyer", dealId: inactiveDeal.id } },
    );
    expect(actRes.errors).toBeUndefined();

    const afterActivity = await harness.prisma.deal.findUniqueOrThrow({
      where: { id: inactiveDeal.id },
    });
    expect(afterActivity.isAtRisk).toBe(false);
    expect(afterActivity.riskAlertSentAt).toBeNull();

    // Moving stage clears isAtRisk AND riskAlertSentAt on stageOverrideDeal
    const moveRes = await graphqlRequest(
      harness,
      org.token,
      `mutation Move($input: MoveDealStageInput!) {
        moveDealStage(input: $input) { deal { id isAtRisk } }
      }`,
      {
        input: {
          dealId: stageOverrideDeal.id,
          toStageId: stage2.id,
          expectedVersion: stageOverrideDeal.version,
        },
      },
    );
    expect(moveRes.errors).toBeUndefined();
    const afterMove = await harness.prisma.deal.findUniqueOrThrow({
      where: { id: stageOverrideDeal.id },
    });
    expect(afterMove.isAtRisk).toBe(false);
    expect(afterMove.riskAlertSentAt).toBeNull();

    // Re-aging inactiveDeal and completing a task resets riskAlertSentAt again
    await harness.prisma.deal.update({
      where: { id: inactiveDeal.id },
      data: { lastActivityAt: tenDaysAgo, stageEnteredAt: tenDaysAgo },
    });
    const sweep3 = await runStaleDealsSweep({
      prisma: harness.prisma,
      staleDealRiskService: staleService,
      logger,
    });
    expect(sweep3.flaggedCount).toBe(1);

    const taskRes = await graphqlRequest<{ createTask: { id: string } }>(
      harness,
      org.token,
      `mutation CreateTask($input: CreateTaskInput!) {
        createTask(input: $input) { id }
      }`,
      {
        input: {
          title: "Check-in call",
          type: "CALL",
          priority: "HIGH",
          dueAt: new Date(Date.now() + 3600_000).toISOString(),
          dealId: inactiveDeal.id,
        },
      },
    );
    expect(taskRes.errors).toBeUndefined();

    const completeRes = await graphqlRequest(
      harness,
      org.token,
      `mutation Complete($id: UUID!, $note: String) {
        completeTask(id: $id, completionNote: $note) { id status }
      }`,
      { id: taskRes.data!.createTask.id, note: "Buyer confirmed next steps" },
    );
    expect(completeRes.errors).toBeUndefined();

    const afterTask = await harness.prisma.deal.findUniqueOrThrow({
      where: { id: inactiveDeal.id },
    });
    expect(afterTask.isAtRisk).toBe(false);
    expect(afterTask.riskAlertSentAt).toBeNull();

    // Advisory lock exclusion verification for job:stale-deals using a deterministic barrier
    const pool = new Pool({ connectionString: harness.env.DATABASE_URL, max: 4 });
    try {
      let signalLocked!: () => void;
      const locked = new Promise<void>((resolve) => {
        signalLocked = resolve;
      });
      let releaseLock!: () => void;
      const holdOpen = new Promise<void>((resolve) => {
        releaseLock = resolve;
      });

      const first = withAdvisoryLock(pool, "job:stale-deals", async () => {
        signalLocked();
        await holdOpen;
        return "ran";
      });
      await locked;
      const second = await withAdvisoryLock(pool, "job:stale-deals", async () => "ran");
      releaseLock();
      const firstResult = await first;

      expect(firstResult.acquired).toBe(true);
      expect(second.acquired).toBe(false);
    } finally {
      await pool.end();
    }
  });
});
