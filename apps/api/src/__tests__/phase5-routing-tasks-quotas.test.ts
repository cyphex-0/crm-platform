import { randomUUID } from "node:crypto";
import { disconnectPrisma, withAdvisoryLock } from "@bizpilot/database";
import { ErrorCode } from "@bizpilot/shared";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { EmailOutboxService } from "../infrastructure/email/outbox.service.js";
import type { EmailProviderAdapter } from "../infrastructure/email/email.interface.js";
import { runTaskReminderSweep } from "../jobs/task-reminders.job.js";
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

describe("Phase 5: Lead Routing, Task Reminders, EmailOutbox & Sales Quotas", () => {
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

  it("distributes 50 concurrent leads evenly (10 per rep) via Round-Robin with zero pointer races", async () => {
    const org = await registerOrganization(harness, "RoundRobinOrg");
    const reps = await Promise.all(
      Array.from({ length: 5 }, async (_, idx) => {
        const email = `rep-${idx}-${randomUUID().slice(0, 8)}@example.com`;
        return harness.prisma.user.create({
          data: {
            organizationId: org.id,
            email,
            normalizedEmail: email.toLowerCase(),
            fullName: `Rep ${idx}`,
            role: "REP",
            status: "ACTIVE",
            isRoutingEligible: true,
            isAvailableForRouting: true,
          },
        });
      }),
    );

    const ruleRes = await graphqlRequest<{ upsertRoutingRule: { id: string } }>(
      harness,
      org.token,
      `mutation UpsertRule($input: UpsertRoutingRuleInput!) {
        upsertRoutingRule(input: $input) { id }
      }`,
      {
        input: {
          name: "5-Rep Round Robin",
          strategy: "ROUND_ROBIN",
          priority: 1,
          eligibleUserIdsJson: reps.map((r) => r.id),
          respectMaxActiveLeads: true,
        },
      },
    );
    expect(ruleRes.errors).toBeUndefined();

    const createLeadMutation = `mutation CreateLead($input: CreateLeadInput!) {
      createLead(input: $input) {
        lead { id ownerId }
      }
    }`;

    const results = await Promise.all(
      Array.from({ length: 50 }, (_, idx) =>
        graphqlRequest<{ createLead: { lead: { id: string; ownerId: string | null } } }>(
          harness,
          org.token,
          createLeadMutation,
          {
            input: {
              firstName: `Lead${idx}`,
              lastName: "Concurrent",
              email: `lead-${idx}-${randomUUID().slice(0, 8)}@example.com`,
              status: "NEW",
              source: "WEBSITE",
              autoAssign: true,
            },
          },
        ),
      ),
    );

    const counts = new Map<string, number>();
    for (const res of results) {
      expect(res.errors).toBeUndefined();
      const ownerId = res.data!.createLead.lead.ownerId!;
      expect(ownerId).toBeTruthy();
      counts.set(ownerId, (counts.get(ownerId) ?? 0) + 1);
    }

    expect(counts.size).toBe(5);
    for (const rep of reps) {
      expect(counts.get(rep.id)).toBe(10);
    }
  });

  it("prevents duplicate task reminder alerts across concurrent advisory-locked ticks and cascades task completion", async () => {
    const org = await registerOrganization(harness, "TaskCronOrg");
    const stage = await harness.prisma.pipelineStage.findFirstOrThrow({
      where: { organizationId: org.id, isClosed: false },
      orderBy: { order: "asc" },
    });

    const deal = await harness.prisma.deal.create({
      data: {
        organizationId: org.id,
        title: "At Risk Deal",
        value: "5000.00",
        amount: "5000.00",
        baseAmount: "5000.00",
        currency: "USD",
        stageId: stage.id,
        ownerId: org.userId,
        isAtRisk: true,
        atRiskReason: "Inactive",
      },
    });

    const dueSoon = new Date(Date.now() + 5 * 60_000);
    const createTaskRes = await graphqlRequest<{ createTask: { id: string; version: number } }>(
      harness,
      org.token,
      `mutation CreateTask($input: CreateTaskInput!) {
        createTask(input: $input) { id version }
      }`,
      {
        input: {
          title: "Call prospect on quote",
          type: "CALL",
          priority: "HIGH",
          dueAt: dueSoon.toISOString(),
          reminderMinutesBefore: 15,
          dealId: deal.id,
        },
      },
    );
    expect(createTaskRes.errors).toBeUndefined();
    const taskId = createTaskRes.data!.createTask.id;

    const fakeEmailProvider: EmailProviderAdapter = {
      send: vi.fn(async () => ({ providerMessageId: "mock-msg-1" })),
    };
    const outboxService = new EmailOutboxService(
      harness.prisma,
      fakeEmailProvider,
      harness.runtime.services
        ? (await import("../infrastructure/logger.js")).createLogger(harness.env)
        : (undefined as never),
      harness.env.EMAIL_FROM_NAME,
      harness.env.EMAIL_FROM_ADDRESS,
    );

    const lockKey = `test:task-reminders:${org.id}`;
    const { Pool } = await import("@bizpilot/database");
    const pool = new Pool({ connectionString: harness.env.DATABASE_URL, max: 5 });

    try {
      const [t1, t2] = await Promise.all([
        withAdvisoryLock(pool, lockKey, async () =>
          runTaskReminderSweep({
            prisma: harness.prisma,
            notificationService: harness.runtime.services.notificationService,
            outboxService,
            webPublicUrl: harness.env.WEB_PUBLIC_URL,
            logger: (await import("../infrastructure/logger.js")).createLogger(harness.env),
          }),
        ),
        withAdvisoryLock(pool, lockKey, async () =>
          runTaskReminderSweep({
            prisma: harness.prisma,
            notificationService: harness.runtime.services.notificationService,
            outboxService,
            webPublicUrl: harness.env.WEB_PUBLIC_URL,
            logger: (await import("../infrastructure/logger.js")).createLogger(harness.env),
          }),
        ),
      ]);

      expect([t1.acquired, t2.acquired].filter(Boolean)).toHaveLength(1);
    } finally {
      await pool.end();
    }

    const notifications = await harness.prisma.notification.findMany({
      where: { organizationId: org.id, entityId: taskId, type: "TASK_REMINDER" },
    });
    expect(notifications).toHaveLength(1);

    const outboxRows = await harness.prisma.emailOutbox.findMany({
      where: { organizationId: org.id, relatedEntityId: taskId },
    });
    expect(outboxRows).toHaveLength(1);
    await harness.prisma.emailOutbox.deleteMany({ where: { organizationId: org.id } });

    // Complete task -> creates TASK_COMPLETED Activity & clears Deal.isAtRisk
    const completeRes = await graphqlRequest<{ completeTask: { status: string } }>(
      harness,
      org.token,
      `mutation CompleteTask($id: UUID!, $completionNote: String) {
        completeTask(id: $id, completionNote: $completionNote) { status }
      }`,
      { id: taskId, completionNote: "Confirmed next steps" },
    );
    expect(completeRes.errors).toBeUndefined();
    expect(completeRes.data!.completeTask.status).toBe("COMPLETED");

    const refreshedDeal = await harness.prisma.deal.findUniqueOrThrow({ where: { id: deal.id } });
    expect(refreshedDeal.isAtRisk).toBe(false);

    const completedActivity = await harness.prisma.activity.findFirst({
      where: { organizationId: org.id, dealId: deal.id, type: "TASK_COMPLETED" },
    });
    expect(completedActivity).not.toBeNull();
  });

  it("retries EmailOutbox transient failures with exponential backoff and delivers on recovery", async () => {
    const org = await registerOrganization(harness, "OutboxRetryOrg");
    const uniqueEmail = `retry-${randomUUID().slice(0, 8)}@example.com`;
    let attemptNum = 0;
    const flakyProvider: EmailProviderAdapter = {
      send: vi.fn(async (input) => {
        if (input.to === uniqueEmail) {
          attemptNum += 1;
          if (attemptNum === 1) {
            throw new Error("Transient SMTP 421");
          }
          return { providerMessageId: "smtp-recovered-1" };
        }
        return { providerMessageId: "smtp-other" };
      }),
    };

    const { createLogger } = await import("../infrastructure/logger.js");
    const outboxService = new EmailOutboxService(
      harness.prisma,
      flakyProvider,
      createLogger(harness.env),
      harness.env.EMAIL_FROM_NAME,
      harness.env.EMAIL_FROM_ADDRESS,
    );

    const item = await outboxService.enqueue(harness.prisma, {
      organizationId: org.id,
      toEmail: uniqueEmail,
      subject: "Outbox Retry Test",
      htmlBody: "<p>Hello</p>",
      textBody: "Hello",
    });

    const firstPass = await outboxService.processBatch(25);
    expect(firstPass.retried).toBeGreaterThanOrEqual(1);

    const afterFail = await harness.prisma.emailOutbox.findUniqueOrThrow({
      where: { id: item.id },
    });
    expect(afterFail.status).toBe("PENDING");
    expect(afterFail.attempts).toBe(1);
    expect(afterFail.nextAttemptAt.getTime()).toBeGreaterThan(Date.now());

    // Fast-forward nextAttemptAt for retry test
    await harness.prisma.emailOutbox.update({
      where: { id: item.id },
      data: { nextAttemptAt: new Date(Date.now() - 1000) },
    });

    const secondPass = await outboxService.processBatch(25);
    expect(secondPass.sent).toBe(1);

    const afterSuccess = await harness.prisma.emailOutbox.findUniqueOrThrow({
      where: { id: item.id },
    });
    expect(afterSuccess.status).toBe("SENT");
    expect(afterSuccess.providerMessageId).toBe("smtp-recovered-1");
  });

  it("recalculates SalesQuota attainment on Closed Won and reverts when reopened", async () => {
    const org = await registerOrganization(harness, "QuotaOrg");
    const stages = await harness.prisma.pipelineStage.findMany({
      where: { organizationId: org.id, isActive: true },
      orderBy: { order: "asc" },
    });
    const openStage = stages.find((s) => !s.isClosed)!;
    const wonStage = stages.find((s) => s.isClosed && s.isWon)!;
    const wonReason = await harness.prisma.winLossReason.findFirstOrThrow({
      where: { organizationId: org.id, type: "WON", isActive: true },
    });

    const now = new Date();
    const startStr = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}-01`;
    const endDate = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0));
    const endStr = endDate.toISOString().slice(0, 10);

    const quotaRes = await graphqlRequest<{ upsertSalesQuota: { id: string } }>(
      harness,
      org.token,
      `mutation UpsertQuota($input: UpsertSalesQuotaInput!) {
        upsertSalesQuota(input: $input) { id }
      }`,
      {
        input: {
          scope: "INDIVIDUAL",
          userId: org.userId,
          periodType: "MONTHLY",
          periodStart: startStr,
          periodEnd: endStr,
          targetAmount: "10000.00",
        },
      },
    );
    expect(quotaRes.errors).toBeUndefined();

    const dealRes = await graphqlRequest<{ createDeal: { id: string; version: number } }>(
      harness,
      org.token,
      `mutation CreateDeal($input: CreateDealInput!) {
        createDeal(input: $input) { id version }
      }`,
      {
        input: {
          title: "Quota Deal",
          value: "4000.00",
          stageId: openStage.id,
        },
      },
    );
    const deal = dealRes.data!.createDeal;

    // Close deal as WON -> attainment = 40.00%
    const wonRes = await graphqlRequest<{
      moveDealStage: { deal: { version: number; status: string } };
    }>(
      harness,
      org.token,
      `mutation Move($input: MoveDealStageInput!) {
        moveDealStage(input: $input) { deal { version status } }
      }`,
      {
        input: {
          dealId: deal.id,
          toStageId: wonStage.id,
          expectedVersion: deal.version,
          winLossReasonId: wonReason.id,
        },
      },
    );
    expect(wonRes.errors).toBeUndefined();

    const progressWon = await graphqlRequest<{
      myQuotaProgress: Array<{
        achievedAmountBase: string;
        attainmentPercent: string;
        wonDealsCount: number;
      }>;
    }>(
      harness,
      org.token,
      `query { myQuotaProgress { achievedAmountBase attainmentPercent wonDealsCount } }`,
    );
    expect(Number(progressWon.data!.myQuotaProgress[0]!.achievedAmountBase)).toBe(4000);
    expect(Number(progressWon.data!.myQuotaProgress[0]!.attainmentPercent)).toBe(40);
    expect(progressWon.data!.myQuotaProgress[0]!.wonDealsCount).toBe(1);

    // Reopen deal -> attainment reverts to 0
    const reopenRes = await graphqlRequest(
      harness,
      org.token,
      `mutation Move($input: MoveDealStageInput!) {
        moveDealStage(input: $input) { deal { version status } }
      }`,
      {
        input: {
          dealId: deal.id,
          toStageId: openStage.id,
          expectedVersion: wonRes.data!.moveDealStage.deal.version,
        },
      },
    );
    expect(reopenRes.errors).toBeUndefined();

    const progressReopened = await graphqlRequest<{
      myQuotaProgress: Array<{
        achievedAmountBase: string;
        attainmentPercent: string;
        wonDealsCount: number;
      }>;
    }>(
      harness,
      org.token,
      `query { myQuotaProgress { achievedAmountBase attainmentPercent wonDealsCount } }`,
    );
    expect(Number(progressReopened.data!.myQuotaProgress[0]!.achievedAmountBase)).toBe(0);
    expect(Number(progressReopened.data!.myQuotaProgress[0]!.attainmentPercent)).toBe(0);
    expect(progressReopened.data!.myQuotaProgress[0]!.wonDealsCount).toBe(0);
  });

  it("counts Phase 5 Task rows in 360 openTasksCount and migrates Lead tasks/attachments on conversion", async () => {
    const org = await registerOrganization(harness, "ConversionCarryOrg");
    const stage = await harness.prisma.pipelineStage.findFirstOrThrow({
      where: { organizationId: org.id, isActive: true, isClosed: false },
      orderBy: { order: "asc" },
    });

    const leadRes = await graphqlRequest<{
      createLead: { lead: { id: string; version: number } };
    }>(
      harness,
      org.token,
      `mutation CreateLead($input: CreateLeadInput!) {
        createLead(input: $input) { lead { id version } }
      }`,
      {
        input: {
          firstName: "Carry",
          lastName: "Over",
          companyName: "CarryOver Corp",
          email: `carry-${randomUUID().slice(0, 8)}@example.com`,
          status: "QUALIFIED",
          source: "WEBSITE",
        },
      },
    );
    expect(leadRes.errors).toBeUndefined();
    const lead = leadRes.data!.createLead.lead;

    const openTask = await harness.prisma.task.create({
      data: {
        organizationId: org.id,
        title: "Open lead follow-up",
        type: "CALL",
        status: "PENDING",
        dueAt: new Date(Date.now() + 86_400_000),
        assigneeId: org.userId,
        createdById: org.userId,
        leadId: lead.id,
      },
    });
    const completedTask = await harness.prisma.task.create({
      data: {
        organizationId: org.id,
        title: "Completed lead task",
        type: "EMAIL",
        status: "COMPLETED",
        completedAt: new Date(),
        dueAt: new Date(Date.now() - 86_400_000),
        assigneeId: org.userId,
        createdById: org.userId,
        leadId: lead.id,
      },
    });
    const attachment = await harness.prisma.attachment.create({
      data: {
        organizationId: org.id,
        uploadedById: org.userId,
        leadId: lead.id,
        storageKey: `org/${org.id}/attachments/${randomUUID()}-lead.pdf`,
        originalFilename: "lead-brief.pdf",
        mimeType: "application/pdf",
        sizeBytes: 2048,
      },
    });

    const convertRes = await graphqlRequest<{
      convertLeadToDeal: {
        deal: { id: string };
        contactId: string | null;
        companyId: string | null;
      };
    }>(
      harness,
      org.token,
      `mutation Convert($id: UUID!, $input: ConvertLeadToDealInput!) {
        convertLeadToDeal(id: $id, input: $input) {
          deal { id }
          contactId
          companyId
        }
      }`,
      {
        id: lead.id,
        input: {
          stageId: stage.id,
          version: lead.version,
          title: "CarryOver Deal",
          value: "7500.00",
        },
      },
    );
    expect(convertRes.errors).toBeUndefined();
    const { deal, contactId, companyId } = convertRes.data!.convertLeadToDeal;
    expect(contactId).toBeTruthy();
    expect(companyId).toBeTruthy();

    const refreshedTask = await harness.prisma.task.findUniqueOrThrow({
      where: { id: openTask.id },
    });
    expect(refreshedTask.dealId).toBe(deal.id);
    expect(refreshedTask.contactId).toBe(contactId);
    expect(refreshedTask.companyId).toBe(companyId);

    const refreshedCompletedTask = await harness.prisma.task.findUniqueOrThrow({
      where: { id: completedTask.id },
    });
    expect(refreshedCompletedTask.dealId).toBe(deal.id);

    const refreshedAttachment = await harness.prisma.attachment.findUniqueOrThrow({
      where: { id: attachment.id },
    });
    expect(refreshedAttachment.dealId).toBe(deal.id);
    expect(refreshedAttachment.contactId).toBe(contactId);
    expect(refreshedAttachment.companyId).toBe(companyId);

    // Confirm Company 360 & Contact 360 openTasksCount only counts PENDING/IN_PROGRESS Task rows (1, not 2)
    const profilesRes = await graphqlRequest<{
      company360: { openTasksCount: number };
      contact360: { openTasksCount: number };
    }>(
      harness,
      org.token,
      `query Profiles($companyId: UUID!, $contactId: UUID!) {
        company360(id: $companyId) { openTasksCount }
        contact360(id: $contactId) { openTasksCount }
      }`,
      { companyId, contactId },
    );
    expect(profilesRes.errors).toBeUndefined();
    expect(profilesRes.data!.company360.openTasksCount).toBe(1);
    expect(profilesRes.data!.contact360.openTasksCount).toBe(1);
  });

  it("prioritizes overdue tasks ahead of 250+ future tasks and skips idle jobExecutionLog writes", async () => {
    const org = await registerOrganization(harness, "TaskPriorityOrg");
    const farFuture = new Date(Date.now() + 30 * 24 * 60 * 60_000);
    await harness.prisma.task.createMany({
      data: Array.from({ length: 260 }, (_, idx) => ({
        organizationId: org.id,
        title: `Future task ${idx}`,
        type: "FOLLOW_UP" as const,
        status: "PENDING" as const,
        dueAt: new Date(farFuture.getTime() + idx * 60_000),
        assigneeId: org.userId,
        createdById: org.userId,
      })),
    });

    const overdueTask = await harness.prisma.task.create({
      data: {
        organizationId: org.id,
        title: "Urgent overdue callback",
        type: "CALL",
        status: "PENDING",
        dueAt: new Date(Date.now() - 60 * 60_000),
        assigneeId: org.userId,
        createdById: org.userId,
      },
    });

    const { createLogger } = await import("../infrastructure/logger.js");
    const logger = createLogger(harness.env);
    const outboxService = new EmailOutboxService(
      harness.prisma,
      { send: vi.fn(async () => ({ providerMessageId: "mock-overdue" })) },
      logger,
      harness.env.EMAIL_FROM_NAME,
      harness.env.EMAIL_FROM_ADDRESS,
    );

    const firstSweep = await runTaskReminderSweep({
      prisma: harness.prisma,
      notificationService: harness.runtime.services.notificationService,
      outboxService,
      webPublicUrl: harness.env.WEB_PUBLIC_URL,
      logger,
    });
    expect(firstSweep.overdueAlertsSent).toBeGreaterThanOrEqual(1);

    const refreshed = await harness.prisma.task.findUniqueOrThrow({
      where: { id: overdueTask.id },
    });
    expect(refreshed.overdueAlertSentAt).not.toBeNull();
    await harness.prisma.emailOutbox.deleteMany({ where: { organizationId: org.id } });

    const logCountBeforeIdle = await harness.prisma.jobExecutionLog.count({
      where: { jobName: "task-reminders" },
    });
    const idleSweep = await runTaskReminderSweep({
      prisma: harness.prisma,
      notificationService: harness.runtime.services.notificationService,
      outboxService,
      webPublicUrl: harness.env.WEB_PUBLIC_URL,
      logger,
    });
    expect(idleSweep).toEqual({ remindersSent: 0, overdueAlertsSent: 0 });
    const logCountAfterIdle = await harness.prisma.jobExecutionLog.count({
      where: { jobName: "task-reminders" },
    });
    expect(logCountAfterIdle).toBe(logCountBeforeIdle);
  });

  it("reclaims stuck PROCESSING EmailOutbox rows after the lease timeout", async () => {
    const org = await registerOrganization(harness, "OutboxLeaseOrg");
    const uniqueEmail = `lease-${randomUUID().slice(0, 8)}@example.com`;
    const { createLogger } = await import("../infrastructure/logger.js");
    const outboxService = new EmailOutboxService(
      harness.prisma,
      { send: vi.fn(async () => ({ providerMessageId: "recovered-from-lease" })) },
      createLogger(harness.env),
      harness.env.EMAIL_FROM_NAME,
      harness.env.EMAIL_FROM_ADDRESS,
    );

    const stuck = await harness.prisma.emailOutbox.create({
      data: {
        organizationId: org.id,
        toEmail: uniqueEmail,
        subject: "Stuck email",
        htmlBody: "<p>Retry me</p>",
        textBody: "Retry me",
        status: "PROCESSING",
        processingStartedAt: new Date(Date.now() - 10 * 60_000),
      },
    });

    const batch = await outboxService.processBatch(25);
    expect(batch.sent).toBeGreaterThanOrEqual(1);

    const recovered = await harness.prisma.emailOutbox.findUniqueOrThrow({
      where: { id: stuck.id },
    });
    expect(recovered.status).toBe("SENT");
    expect(recovered.processingStartedAt).toBeNull();
    expect(recovered.providerMessageId).toBe("recovered-from-lease");
  });

  it("enforces single TEAM quota under concurrent upserts and rejects missing FX rates", async () => {
    const org = await registerOrganization(harness, "QuotaHardeningOrg");
    const now = new Date();
    const startStr = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}-01`;
    const endStr = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0))
      .toISOString()
      .slice(0, 10);

    const mutation = `mutation UpsertQuota($input: UpsertSalesQuotaInput!) {
      upsertSalesQuota(input: $input) { id scope targetAmount }
    }`;
    const [q1, q2, q3] = await Promise.all([
      graphqlRequest<{ upsertSalesQuota: { id: string } }>(harness, org.token, mutation, {
        input: {
          scope: "TEAM",
          periodType: "MONTHLY",
          periodStart: startStr,
          periodEnd: endStr,
          targetAmount: "50000.00",
        },
      }),
      graphqlRequest<{ upsertSalesQuota: { id: string } }>(harness, org.token, mutation, {
        input: {
          scope: "TEAM",
          periodType: "MONTHLY",
          periodStart: startStr,
          periodEnd: endStr,
          targetAmount: "55000.00",
        },
      }),
      graphqlRequest<{ upsertSalesQuota: { id: string } }>(harness, org.token, mutation, {
        input: {
          scope: "TEAM",
          periodType: "MONTHLY",
          periodStart: startStr,
          periodEnd: endStr,
          targetAmount: "60000.00",
        },
      }),
    ]);

    expect(q1.errors).toBeUndefined();
    expect(q2.errors).toBeUndefined();
    expect(q3.errors).toBeUndefined();

    const teamQuotas = await harness.prisma.salesQuota.findMany({
      where: { organizationId: org.id, scope: "TEAM", periodType: "MONTHLY" },
    });
    expect(teamQuotas).toHaveLength(1);

    // Non-base currency quota with no configured FX rate must fail with BAD_REQUEST instead of defaulting to 1
    await graphqlRequest(harness, org.token, mutation, {
      input: {
        scope: "INDIVIDUAL",
        userId: org.userId,
        periodType: "MONTHLY",
        periodStart: startStr,
        periodEnd: endStr,
        targetAmount: "1000.00",
        currency: "EUR",
      },
    });
    const missingFxRes = await graphqlRequest(
      harness,
      org.token,
      `query { myQuotaProgress { achievedAmountBase } }`,
    );
    expect(missingFxRes.errors?.[0]?.extensions?.code).toBe(ErrorCode.BAD_REQUEST);
  });
});
