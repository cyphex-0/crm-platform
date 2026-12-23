import { randomUUID } from "node:crypto";
import { orgDealRoom, orgUserRoom } from "@bizpilot/shared";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import {
  extractMentionedUserIds,
  formatMentionPreview,
} from "../modules/activities/mention.helper.js";
import {
  DEFAULT_PRESENCE_ROOM_TTL_SECONDS,
  InMemoryPresenceService,
  RedisPresenceService,
} from "../realtime/presence.service.js";
import { authorizeDealRoomJoin } from "../realtime/room-authorizer.js";
import type { RedisClient } from "../infrastructure/redis.js";
import { createLiveTestHarness, type LiveTestHarness } from "./phase1-helpers.js";

async function registerWorkspace(app: LiveTestHarness["runtime"]["app"], prefix: string) {
  const email = `${prefix}-${randomUUID().slice(0, 8)}@bizpilot.test`;
  const res = await request(app)
    .post("/api/v1/auth/register-workspace")
    .set("Origin", "http://localhost:3000")
    .set("X-BizPilot-Client", "web")
    .send({
      organizationName: `Org ${prefix} ${randomUUID().slice(0, 6)}`,
      fullName: `Admin ${prefix}`,
      email,
      password: "Password123!",
    });
  expect(res.status).toBe(201);
  return {
    orgId: res.body.organization.id as string,
    userId: res.body.user.id as string,
    email,
    accessToken: res.body.accessToken as string,
  };
}

function createFakeRedis() {
  const hashes = new Map<string, Map<string, string>>();
  const sets = new Map<string, Set<string>>();
  const ttls = new Map<string, number>();

  const ops = {
    hset: async (key: string, field: string, value: string) => {
      let map = hashes.get(key);
      if (!map) {
        map = new Map<string, string>();
        hashes.set(key, map);
      }
      map.set(field, value);
      return 1;
    },
    hdel: async (key: string, field: string) => {
      return hashes.get(key)?.delete(field) ? 1 : 0;
    },
    hgetall: async (key: string) => {
      const map = hashes.get(key);
      return map ? Object.fromEntries(map.entries()) : {};
    },
    sadd: async (key: string, member: string) => {
      let set = sets.get(key);
      if (!set) {
        set = new Set<string>();
        sets.set(key, set);
      }
      set.add(member);
      return 1;
    },
    srem: async (key: string, member: string) => {
      return sets.get(key)?.delete(member) ? 1 : 0;
    },
    smembers: async (key: string) => {
      return Array.from(sets.get(key) ?? []);
    },
    expire: async (key: string, seconds: number) => {
      ttls.set(key, seconds);
      return 1;
    },
    del: async (key: string) => {
      hashes.delete(key);
      sets.delete(key);
      ttls.delete(key);
      return 1;
    },
  };

  const client = {
    ...ops,
    pipeline: () => {
      const queue: Array<() => Promise<unknown>> = [];
      const pipe = {
        hset: (k: string, f: string, v: string) => {
          queue.push(() => ops.hset(k, f, v));
          return pipe;
        },
        hdel: (k: string, f: string) => {
          queue.push(() => ops.hdel(k, f));
          return pipe;
        },
        sadd: (k: string, m: string) => {
          queue.push(() => ops.sadd(k, m));
          return pipe;
        },
        srem: (k: string, m: string) => {
          queue.push(() => ops.srem(k, m));
          return pipe;
        },
        expire: (k: string, s: number) => {
          queue.push(() => ops.expire(k, s));
          return pipe;
        },
        exec: async () => {
          const results: Array<[null, unknown]> = [];
          for (const fn of queue) {
            results.push([null, await fn()]);
          }
          return results;
        },
      };
      return pipe;
    },
  };

  return { client: client as unknown as RedisClient, hashes, sets, ttls };
}

describe("Phase 8B — Deal Presence & Validated @mentions", () => {
  let harness: LiveTestHarness;
  const createdOrgIds: string[] = [];

  beforeAll(async () => {
    harness = await createLiveTestHarness();
  });

  afterAll(async () => {
    if (createdOrgIds.length > 0) {
      await harness.prisma.organization.deleteMany({
        where: { id: { in: createdOrgIds } },
      });
    }
    await harness.close();
  });

  it("deduplicates multi-tab presence in memory and Redis hash + TTL stores", async () => {
    const roomKey = orgDealRoom(randomUUID(), randomUUID());
    const userA = randomUUID();
    const userB = randomUUID();

    // In-memory store
    const mem = new InMemoryPresenceService();
    expect(await mem.join(roomKey, userA, "sock-a1")).toEqual([userA]);
    expect(await mem.join(roomKey, userA, "sock-a2")).toEqual([userA]);
    expect(await mem.join(roomKey, userB, "sock-b1")).toHaveLength(2);

    // Closing one of userA's two tabs keeps userA present
    expect(await mem.leave(roomKey, userA, "sock-a1")).toHaveLength(2);
    // Disconnecting second tab removes userA cleanly
    const affectedMem = await mem.disconnectSocket("sock-a2");
    expect(affectedMem).toEqual([{ roomKey, userIds: [userB] }]);
    expect(await mem.getRoomUserIds(roomKey)).toEqual([userB]);

    // Redis hash + TTL store
    const fake = createFakeRedis();
    const redisPresence = new RedisPresenceService(fake.client, "test");
    expect(await redisPresence.join(roomKey, userA, "r-a1")).toEqual([userA]);
    expect(await redisPresence.join(roomKey, userA, "r-a2")).toEqual([userA]);
    expect(fake.ttls.get(`test:presence:room:${roomKey}`)).toBe(DEFAULT_PRESENCE_ROOM_TTL_SECONDS);
    expect(fake.ttls.get("test:presence:socket:r-a1")).toBe(DEFAULT_PRESENCE_ROOM_TTL_SECONDS);

    expect(await redisPresence.leave(roomKey, userA, "r-a1")).toEqual([userA]);
    const affectedRedis = await redisPresence.disconnectSocket("r-a2");
    expect(affectedRedis).toEqual([{ roomKey, userIds: [] }]);
    expect(await redisPresence.getRoomUserIds(roomKey)).toEqual([]);
    expect(fake.hashes.size).toBe(0);
  });

  it("extracts valid mention UUIDs and formats clean previews", () => {
    const id1 = randomUUID().toLowerCase();
    const id2 = randomUUID().toLowerCase();
    const raw = `Hey @[Alice Manager](${id1}) and @[Bob Rep](${id2}), ignore @[Bad](not-a-uuid) and duplicate @[Alice](${id1}).`;

    expect(extractMentionedUserIds(raw)).toEqual([id1, id2]);
    expect(formatMentionPreview(raw)).toContain("@Alice Manager");
    expect(formatMentionPreview(raw)).not.toContain(id1);
  });

  it("denies cross-org, invalid UUID, and unauthorized rep deal:join attempts", async () => {
    const orgA = await registerWorkspace(harness.runtime.app, "collab-a");
    const orgB = await registerWorkspace(harness.runtime.app, "collab-b");
    createdOrgIds.push(orgA.orgId, orgB.orgId);

    const repA = await harness.prisma.user.create({
      data: {
        organizationId: orgA.orgId,
        email: `rep-${randomUUID()}@example.com`,
        normalizedEmail: `rep-${randomUUID()}@example.com`,
        fullName: "Rep A",
        role: "REP",
        status: "ACTIVE",
      },
    });
    const managerA = await harness.prisma.user.create({
      data: {
        organizationId: orgA.orgId,
        email: `mgr-${randomUUID()}@example.com`,
        normalizedEmail: `mgr-${randomUUID()}@example.com`,
        fullName: "Manager A",
        role: "MANAGER",
        status: "ACTIVE",
      },
    });

    await harness.prisma.organizationSettings.update({
      where: { organizationId: orgA.orgId },
      data: { repVisibilityScope: "OWN_ASSIGNED" },
    });

    const stage = await harness.prisma.pipelineStage.findFirstOrThrow({
      where: { organizationId: orgA.orgId, isActive: true, isClosed: false },
      orderBy: { order: "asc" },
    });

    const dealOwnedByAdmin = await harness.prisma.deal.create({
      data: {
        organizationId: orgA.orgId,
        title: "Admin Enterprise Deal",
        value: "5000.00",
        amount: "5000.00",
        baseAmount: "5000.00",
        exchangeRateToBase: "1.000000",
        currency: "USD",
        stageId: stage.id,
        ownerId: orgA.userId,
      },
    });

    // Manager A in same org -> allowed
    const allowMgr = await authorizeDealRoomJoin(
      harness.prisma,
      { userId: managerA.id, organizationId: orgA.orgId, role: "MANAGER", email: managerA.email },
      dealOwnedByAdmin.id,
    );
    expect(allowMgr.allowed).toBe(true);

    // Org B Admin -> denied
    const denyCrossOrg = await authorizeDealRoomJoin(
      harness.prisma,
      { userId: orgB.userId, organizationId: orgB.orgId, role: "ADMIN", email: orgB.email },
      dealOwnedByAdmin.id,
    );
    expect(denyCrossOrg.allowed).toBe(false);

    // Invalid UUID -> denied
    const denyBadUuid = await authorizeDealRoomJoin(
      harness.prisma,
      { userId: orgA.userId, organizationId: orgA.orgId, role: "ADMIN", email: orgA.email },
      "not-a-uuid",
    );
    expect(denyBadUuid.allowed).toBe(false);

    // Rep A under OWN_ASSIGNED -> denied on Admin's deal
    const denyOtherRep = await authorizeDealRoomJoin(
      harness.prisma,
      { userId: repA.id, organizationId: orgA.orgId, role: "REP", email: repA.email },
      dealOwnedByAdmin.id,
    );
    expect(denyOtherRep.allowed).toBe(false);
  });

  it("persists valid @mentions, notifies post-commit with deep link, ignores cross-org/inactive UUIDs, and avoids duplicates on edit", async () => {
    const orgA = await registerWorkspace(harness.runtime.app, "mention-a");
    const orgB = await registerWorkspace(harness.runtime.app, "mention-b");
    createdOrgIds.push(orgA.orgId, orgB.orgId);

    const activeManager = await harness.prisma.user.create({
      data: {
        organizationId: orgA.orgId,
        email: `active-mgr-${randomUUID()}@example.com`,
        normalizedEmail: `active-mgr-${randomUUID()}@example.com`,
        fullName: "Active Manager",
        role: "MANAGER",
        status: "ACTIVE",
      },
    });
    const inactiveUser = await harness.prisma.user.create({
      data: {
        organizationId: orgA.orgId,
        email: `inactive-${randomUUID()}@example.com`,
        normalizedEmail: `inactive-${randomUUID()}@example.com`,
        fullName: "Inactive User",
        role: "REP",
        status: "DEACTIVATED",
      },
    });

    const stage = await harness.prisma.pipelineStage.findFirstOrThrow({
      where: { organizationId: orgA.orgId, isActive: true, isClosed: false },
      orderBy: { order: "asc" },
    });
    const deal = await harness.prisma.deal.create({
      data: {
        organizationId: orgA.orgId,
        title: "Mention Deal",
        value: "12000.00",
        amount: "12000.00",
        baseAmount: "12000.00",
        exchangeRateToBase: "1.000000",
        currency: "USD",
        stageId: stage.id,
        ownerId: orgA.userId,
      },
    });

    const emitSpy = vi.spyOn(harness.runtime.eventBus, "emitToRoom");
    const actor = {
      userId: orgA.userId,
      organizationId: orgA.orgId,
      role: "ADMIN" as const,
      email: orgA.email,
    };

    const activity = await harness.runtime.services.activityService.create(actor, {
      type: "NOTE",
      subject: "Pricing approval check",
      body: `Please review @[Active Manager](${activeManager.id}), @[Self](${orgA.userId}), @[Ghost](${inactiveUser.id}), @[CrossOrg](${orgB.userId}), @[Invalid](bad-id).`,
      occurredAt: new Date(),
      dealId: deal.id,
    });

    // Only active same-org users are stored in ActivityMention (activeManager + self)
    const mentions = await harness.prisma.activityMention.findMany({
      where: { activityId: activity.id },
    });
    const mentionedIds = mentions.map((m) => m.mentionedUserId).sort();
    expect(mentionedIds).toEqual([activeManager.id, orgA.userId].sort());

    // Notification created only for non-self active same-org user
    const notifications = await harness.prisma.notification.findMany({
      where: { organizationId: orgA.orgId, type: "MENTION" },
    });
    expect(notifications).toHaveLength(1);
    expect(notifications[0]?.recipientId).toBe(activeManager.id);
    expect(notifications[0]?.actionUrl).toBe(`/deals/${deal.id}?activity=${activity.id}`);

    // Post-commit socket emit dispatched to activeManager's room
    expect(emitSpy).toHaveBeenCalledWith(
      orgUserRoom(orgA.orgId, activeManager.id),
      "notification:new",
      expect.objectContaining({
        organizationId: orgA.orgId,
        payload: expect.objectContaining({
          type: "MENTION",
          actionUrl: `/deals/${deal.id}?activity=${activity.id}`,
        }),
      }),
    );

    // Updating the note with the same mention must NOT create a duplicate notification
    await harness.runtime.services.activityService.updateNote(actor, activity.id, {
      body: `Updated note keeping @[Active Manager](${activeManager.id}).`,
    });
    const afterEditCount = await harness.prisma.notification.count({
      where: { organizationId: orgA.orgId, type: "MENTION" },
    });
    expect(afterEditCount).toBe(1);

    emitSpy.mockRestore();
  });
});
