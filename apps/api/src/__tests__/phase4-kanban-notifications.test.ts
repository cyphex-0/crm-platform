import { randomUUID } from "node:crypto";
import { disconnectPrisma } from "@bizpilot/database";
import { ErrorCode } from "@bizpilot/shared";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { canJoinRoom } from "../realtime/room-authorizer.js";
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

describe("Phase 4: Kanban Pipeline, Concurrency, Stage History, Room Auth & Notifications", () => {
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

  it("enforces optimistic VERSION_CONFLICT on concurrent moveDealStage with zero duplicate DealStageHistory", async () => {
    const org = await registerOrganization(harness, "KanbanConcurrencyOrg");
    const stages = await harness.prisma.pipelineStage.findMany({
      where: { organizationId: org.id, isActive: true, isClosed: false },
      orderBy: { order: "asc" },
    });
    expect(stages.length).toBeGreaterThanOrEqual(2);
    const stage1 = stages[0]!;
    const stage2 = stages[1]!;

    const createRes = await graphqlRequest<{
      createDeal: { id: string; version: number; stageId: string };
    }>(
      harness,
      org.token,
      `mutation CreateDeal($input: CreateDealInput!) {
        createDeal(input: $input) { id version stageId }
      }`,
      {
        input: {
          title: "Enterprise Concurrency Deal",
          value: "12000.00",
          stageId: stage1.id,
        },
      },
    );
    expect(createRes.errors).toBeUndefined();
    const deal = createRes.data!.createDeal;

    const mutation = `mutation Move($input: MoveDealStageInput!) {
      moveDealStage(input: $input) {
        deal { id version stageId }
        stageHistory { id fromStageId toStageId }
      }
    }`;

    const [r1, r2] = await Promise.all([
      graphqlRequest(harness, org.token, mutation, {
        input: { dealId: deal.id, toStageId: stage2.id, expectedVersion: deal.version },
      }),
      graphqlRequest(harness, org.token, mutation, {
        input: { dealId: deal.id, toStageId: stage2.id, expectedVersion: deal.version },
      }),
    ]);

    const successes = [r1, r2].filter((r) => !r.errors?.length);
    const failures = [r1, r2].filter((r) => Boolean(r.errors?.length));
    expect(successes).toHaveLength(1);
    expect(failures).toHaveLength(1);
    expect(failures[0]!.errors![0]!.extensions?.code).toBe(ErrorCode.VERSION_CONFLICT);

    const histories = await harness.prisma.dealStageHistory.findMany({
      where: { organizationId: org.id, dealId: deal.id },
    });
    // 1 initial history on create + 1 history from the single winning move
    expect(histories).toHaveLength(2);
  });

  it("requires WON reason on Closed Won, transitions Company to ACTIVE_CUSTOMER, creates Notification, and audits reopen", async () => {
    const org = await registerOrganization(harness, "KanbanWonOrg");
    const stages = await harness.prisma.pipelineStage.findMany({
      where: { organizationId: org.id, isActive: true },
      orderBy: { order: "asc" },
    });
    const openStage = stages.find((s) => !s.isClosed)!;
    const wonStage = stages.find((s) => s.isClosed && s.isWon)!;
    const wonReason = await harness.prisma.winLossReason.findFirstOrThrow({
      where: { organizationId: org.id, type: "WON", isActive: true },
    });
    const lostReason = await harness.prisma.winLossReason.findFirstOrThrow({
      where: { organizationId: org.id, type: "LOST", isActive: true },
    });

    const company = await harness.prisma.company.create({
      data: {
        organizationId: org.id,
        name: "Prospect Co",
        normalizedName: "prospect co",
        lifecycleStatus: "PROSPECT",
        ownerId: org.userId,
      },
    });

    const createRes = await graphqlRequest<{
      createDeal: { id: string; version: number };
    }>(
      harness,
      org.token,
      `mutation CreateDeal($input: CreateDealInput!) {
        createDeal(input: $input) { id version }
      }`,
      {
        input: {
          title: "Closing Deal",
          value: "5000.00",
          stageId: openStage.id,
          companyId: company.id,
        },
      },
    );
    const deal = createRes.data!.createDeal;

    // Missing winLossReasonId fails
    const missingReasonRes = await graphqlRequest(
      harness,
      org.token,
      `mutation Move($input: MoveDealStageInput!) {
        moveDealStage(input: $input) { deal { id } }
      }`,
      {
        input: { dealId: deal.id, toStageId: wonStage.id, expectedVersion: deal.version },
      },
    );
    expect(missingReasonRes.errors?.[0]?.extensions?.code).toBe(ErrorCode.BAD_REQUEST);

    // Mismatched LOST reason on WON stage fails
    const wrongTypeRes = await graphqlRequest(
      harness,
      org.token,
      `mutation Move($input: MoveDealStageInput!) {
        moveDealStage(input: $input) { deal { id } }
      }`,
      {
        input: {
          dealId: deal.id,
          toStageId: wonStage.id,
          expectedVersion: deal.version,
          winLossReasonId: lostReason.id,
        },
      },
    );
    expect(wrongTypeRes.errors?.[0]?.extensions?.code).toBe(ErrorCode.BAD_REQUEST);

    // Valid WON move succeeds
    const wonRes = await graphqlRequest<{
      moveDealStage: { deal: { id: string; status: string; version: number } };
    }>(
      harness,
      org.token,
      `mutation Move($input: MoveDealStageInput!) {
        moveDealStage(input: $input) { deal { id status version } }
      }`,
      {
        input: {
          dealId: deal.id,
          toStageId: wonStage.id,
          expectedVersion: deal.version,
          winLossReasonId: wonReason.id,
          winLossNote: "Signed annual contract",
        },
      },
    );
    expect(wonRes.errors).toBeUndefined();
    expect(wonRes.data!.moveDealStage.deal.status).toBe("WON");

    const updatedCompany = await harness.prisma.company.findUniqueOrThrow({
      where: { id: company.id },
    });
    expect(updatedCompany.lifecycleStatus).toBe("ACTIVE_CUSTOMER");

    // Verify persistent Notification created & unread count
    const unreadRes = await graphqlRequest<{ unreadNotificationCount: number }>(
      harness,
      org.token,
      `query { unreadNotificationCount }`,
    );
    expect(unreadRes.data!.unreadNotificationCount).toBe(1);

    const listNotifRes = await graphqlRequest<{
      notifications: { items: Array<{ id: string; type: string; isRead: boolean }> };
    }>(
      harness,
      org.token,
      `query { notifications(unreadOnly: true) { items { id type isRead } } }`,
    );
    expect(listNotifRes.data!.notifications.items).toHaveLength(1);
    expect(listNotifRes.data!.notifications.items[0]!.type).toBe("DEAL_WON");

    // Mark notification read
    const notifId = listNotifRes.data!.notifications.items[0]!.id;
    const markRes = await graphqlRequest<{ markNotificationRead: { isRead: boolean } }>(
      harness,
      org.token,
      `mutation MarkRead($id: UUID!) { markNotificationRead(id: $id) { isRead } }`,
      { id: notifId },
    );
    expect(markRes.data!.markNotificationRead.isRead).toBe(true);

    const unreadAfter = await graphqlRequest<{ unreadNotificationCount: number }>(
      harness,
      org.token,
      `query { unreadNotificationCount }`,
    );
    expect(unreadAfter.data!.unreadNotificationCount).toBe(0);

    // Reopen closed deal -> audits DEAL_STAGE_ROLLED_BACK
    const reopenRes = await graphqlRequest<{
      moveDealStage: { deal: { status: string; closedAt: string | null } };
    }>(
      harness,
      org.token,
      `mutation Move($input: MoveDealStageInput!) {
        moveDealStage(input: $input) { deal { status closedAt } }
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
    expect(reopenRes.data!.moveDealStage.deal.status).toBe("OPEN");
    expect(reopenRes.data!.moveDealStage.deal.closedAt).toBeNull();

    const rollbackAudit = await harness.prisma.auditLog.findFirst({
      where: { organizationId: org.id, entityId: deal.id, action: "DEAL_STAGE_ROLLED_BACK" },
    });
    expect(rollbackAudit).not.toBeNull();

    // Verify DealWorkspace query (stageHistory, attachments, timeline)
    const workspaceRes = await graphqlRequest<{
      deal: {
        id: string;
        stageHistory: Array<{ id: string }>;
        attachments: Array<{ id: string }>;
        timeline: { totalCount: number; items: Array<{ id: string; type: string }> };
      };
    }>(
      harness,
      org.token,
      `query DealWorkspace($id: UUID!) {
        deal(id: $id) {
          id
          stageHistory { id }
          attachments { id }
          timeline { totalCount items { id type } }
        }
      }`,
      { id: deal.id },
    );
    expect(workspaceRes.errors).toBeUndefined();
    expect(workspaceRes.data!.deal.stageHistory.length).toBeGreaterThanOrEqual(3);
    expect(workspaceRes.data!.deal.timeline.totalCount).toBeGreaterThanOrEqual(2);
  });

  it("computes gap positioning midpoints and rebalances column positions when gap < 0.0001", async () => {
    const org = await registerOrganization(harness, "KanbanGapOrg");
    const stage = await harness.prisma.pipelineStage.findFirstOrThrow({
      where: { organizationId: org.id, isActive: true, isClosed: false },
      orderBy: { order: "asc" },
    });

    const d1 = await harness.prisma.deal.create({
      data: {
        organizationId: org.id,
        title: "Deal A",
        value: "100.00",
        amount: "100.00",
        baseAmount: "100.00",
        currency: "USD",
        stageId: stage.id,
        position: "1000.00000000",
        ownerId: org.userId,
      },
    });
    const d2 = await harness.prisma.deal.create({
      data: {
        organizationId: org.id,
        title: "Deal B",
        value: "200.00",
        amount: "200.00",
        baseAmount: "200.00",
        currency: "USD",
        stageId: stage.id,
        position: "1000.00005000",
        ownerId: org.userId,
      },
    });
    const d3 = await harness.prisma.deal.create({
      data: {
        organizationId: org.id,
        title: "Deal C",
        value: "300.00",
        amount: "300.00",
        baseAmount: "300.00",
        currency: "USD",
        stageId: stage.id,
        position: "2000.00000000",
        ownerId: org.userId,
      },
    });

    // Move d3 between d1 (afterDealId) and d2 (beforeDealId) whose gap is 0.00005 < 0.0001
    const moveRes = await graphqlRequest<{
      moveDealStage: { deal: { position: string } };
    }>(
      harness,
      org.token,
      `mutation Move($input: MoveDealStageInput!) {
        moveDealStage(input: $input) { deal { position } }
      }`,
      {
        input: {
          dealId: d3.id,
          toStageId: stage.id,
          afterDealId: d1.id,
          beforeDealId: d2.id,
          expectedVersion: d3.version,
        },
      },
    );
    expect(moveRes.errors).toBeUndefined();

    const refreshed = await harness.prisma.deal.findMany({
      where: { organizationId: org.id, stageId: stage.id, deletedAt: null },
      orderBy: { position: "asc" },
      select: { id: true, position: true },
    });
    expect(refreshed.map((d) => d.id)).toEqual([d1.id, d3.id, d2.id]);
    expect(Number(refreshed[1]!.position)).toBeCloseTo(1500, 4);

    // Also verify pipelineBoard aggregates
    const boardRes = await graphqlRequest<{
      pipelineBoard: {
        stages: Array<{
          stage: { id: string };
          dealCount: number;
          totalAmountBase: string;
        }>;
      };
    }>(
      harness,
      org.token,
      `query { pipelineBoard { stages { stage { id } dealCount totalAmountBase } } }`,
    );
    const col = boardRes.data!.pipelineBoard.stages.find((s) => s.stage.id === stage.id)!;
    expect(col.dealCount).toBe(3);
    expect(Number(col.totalAmountBase)).toBe(600);
  });

  it("denies cross-organization Socket.IO room joins in canJoinRoom", () => {
    const auth = {
      userId: "user-1",
      organizationId: "org-1",
      email: "rep@example.com",
      role: "REP" as const,
      sessionId: "sess-1",
    };
    expect(canJoinRoom(auth, "org:org-1:pipeline")).toBe(true);
    expect(canJoinRoom(auth, "org:org-1:user:user-1")).toBe(true);
    expect(canJoinRoom(auth, "org:org-1:deal:deal-1")).toBe(true);

    expect(canJoinRoom(auth, "org:org-2:pipeline")).toBe(false);
    expect(canJoinRoom(auth, "org:org-1:user:user-2")).toBe(false);
    expect(canJoinRoom(auth, "global:pipeline")).toBe(false);
  });

  it("blocks direct stageId/status bypass in updateDeal, emits quota:updated on WON edit, and allows closed-stage reorder without reason", async () => {
    const org = await registerOrganization(harness, "DealInvariantOrg");
    const stages = await harness.prisma.pipelineStage.findMany({
      where: { organizationId: org.id, isActive: true },
      orderBy: { order: "asc" },
    });
    const openStage = stages.find((s) => !s.isClosed)!;
    const wonStage = stages.find((s) => s.isClosed && s.isWon)!;
    const wonReason = await harness.prisma.winLossReason.findFirstOrThrow({
      where: { organizationId: org.id, type: "WON", isActive: true },
    });

    const createRes = await graphqlRequest<{
      createDeal: { id: string; version: number };
    }>(
      harness,
      org.token,
      `mutation CreateDeal($input: CreateDealInput!) {
        createDeal(input: $input) { id version }
      }`,
      {
        input: {
          title: "Invariant Deal",
          value: "1000.00",
          stageId: openStage.id,
        },
      },
    );
    const deal = createRes.data!.createDeal;

    // 1. Direct stageId change via updateDeal is rejected
    const stageBypassRes = await graphqlRequest(
      harness,
      org.token,
      `mutation UpdateDeal($id: UUID!, $input: UpdateDealInput!) {
        updateDeal(id: $id, input: $input) { id }
      }`,
      {
        id: deal.id,
        input: { version: deal.version, stageId: wonStage.id },
      },
    );
    expect(stageBypassRes.errors?.[0]?.extensions?.code).toBe(ErrorCode.BAD_REQUEST);

    // 2. Direct status change via updateDeal is rejected
    const statusBypassRes = await graphqlRequest(
      harness,
      org.token,
      `mutation UpdateDeal($id: UUID!, $input: UpdateDealInput!) {
        updateDeal(id: $id, input: $input) { id }
      }`,
      {
        id: deal.id,
        input: { version: deal.version, status: "WON" },
      },
    );
    expect(statusBypassRes.errors?.[0]?.extensions?.code).toBe(ErrorCode.BAD_REQUEST);

    // Close legitimately via moveDealStage
    const moveWonRes = await graphqlRequest<{
      moveDealStage: { deal: { version: number; closedAt: string; winLossReasonId: string } };
    }>(
      harness,
      org.token,
      `mutation Move($input: MoveDealStageInput!) {
        moveDealStage(input: $input) { deal { version closedAt winLossReasonId } }
      }`,
      {
        input: {
          dealId: deal.id,
          toStageId: wonStage.id,
          expectedVersion: deal.version,
          winLossReasonId: wonReason.id,
          winLossNote: "Original close note",
        },
      },
    );
    expect(moveWonRes.errors).toBeUndefined();
    const wonDeal = moveWonRes.data!.moveDealStage.deal;

    // 3. Reorder within the already-closed stage without winLossReasonId succeeds & preserves metadata
    const reorderRes = await graphqlRequest<{
      moveDealStage: {
        deal: {
          version: number;
          closedAt: string;
          winLossReasonId: string;
          winLossNote: string | null;
        };
      };
    }>(
      harness,
      org.token,
      `mutation Move($input: MoveDealStageInput!) {
        moveDealStage(input: $input) {
          deal { version closedAt winLossReasonId winLossNote }
        }
      }`,
      {
        input: {
          dealId: deal.id,
          toStageId: wonStage.id,
          expectedVersion: wonDeal.version,
        },
      },
    );
    expect(reorderRes.errors).toBeUndefined();
    expect(reorderRes.data!.moveDealStage.deal.winLossReasonId).toBe(wonReason.id);
    expect(reorderRes.data!.moveDealStage.deal.closedAt).toBe(wonDeal.closedAt);
    expect(reorderRes.data!.moveDealStage.deal.winLossNote).toBe("Original close note");

    // 4. Editing a WON deal's value via updateDeal emits quota:updated
    const emitSpy = vi.spyOn(harness.runtime.eventBus, "emitToRoom");
    const editWonRes = await graphqlRequest<{
      updateDeal: { id: string; value: string; status: string };
    }>(
      harness,
      org.token,
      `mutation UpdateDeal($id: UUID!, $input: UpdateDealInput!) {
        updateDeal(id: $id, input: $input) { id value status }
      }`,
      {
        id: deal.id,
        input: { version: reorderRes.data!.moveDealStage.deal.version, value: "2500.00" },
      },
    );
    expect(editWonRes.errors).toBeUndefined();
    expect(editWonRes.data!.updateDeal.status).toBe("WON");
    expect(emitSpy.mock.calls.some((call) => call[1] === "quota:updated")).toBe(true);
    emitSpy.mockRestore();
  });
});
