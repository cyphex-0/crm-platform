import { randomUUID } from "node:crypto";
import type { Server as HttpServer } from "node:http";
import type { BizPilotPrismaClient } from "@bizpilot/database";
import {
  orgDealRoom,
  orgPipelineRoom,
  orgUserRoom,
  uuidSchema,
  type ClientToServerEvents,
  type DealPresenceParticipant,
  type ServerToClientEvents,
} from "@bizpilot/shared";
import { createAdapter } from "@socket.io/redis-adapter";
import type { Logger } from "pino";
import { Server as SocketIOServer } from "socket.io";
import type { AppEnv } from "../config/env.js";
import type { AppMetrics } from "../infrastructure/metrics.js";
import type { RedisClient } from "../infrastructure/redis.js";
import { verifyAccessToken } from "../middleware/auth-context.js";
import { resolveActiveAuthContext } from "../middleware/rbac-guard.js";
import type { AuthContext } from "../types/express.d.js";
import { createPresenceService, type PresenceService } from "./presence.service.js";
import { authorizeDealRoomJoin } from "./room-authorizer.js";

export interface SocketRuntime {
  io: SocketIOServer<ClientToServerEvents, ServerToClientEvents>;
  presence: PresenceService;
  getCounts: () => { connections: number; rooms: number };
  disconnectUserSockets: (organizationId: string, userId: string) => Promise<void>;
  close: () => Promise<void>;
}

function parseDealRoom(roomKey: string): { organizationId: string; dealId: string } | null {
  const parts = roomKey.split(":");
  if (parts.length !== 4 || parts[0] !== "org" || parts[2] !== "deal") {
    return null;
  }
  const orgId = parts[1];
  const dealId = parts[3];
  if (!orgId || !dealId) {
    return null;
  }
  return { organizationId: orgId, dealId };
}

/**
 * Attaches Socket.IO to the Node `http.Server` with strict JWT + PostgreSQL active
 * user/org verification on handshake and `auth:refresh`, authorized multi-tab deal
 * presence (`deal:join`/`deal:leave`/`disconnect`), and immediate offboarding disconnect.
 */
export function createSocketServer(deps: {
  httpServer: HttpServer;
  env: Pick<AppEnv, "CORS_ALLOWED_ORIGINS" | "JWT_ACCESS_SECRET" | "REDIS_KEY_PREFIX">;
  prisma: BizPilotPrismaClient;
  redis: RedisClient | null;
  logger: Logger;
  metrics?: AppMetrics;
  presenceService?: PresenceService;
}): SocketRuntime {
  const io = new SocketIOServer<ClientToServerEvents, ServerToClientEvents>(deps.httpServer, {
    cors: {
      origin: deps.env.CORS_ALLOWED_ORIGINS,
      credentials: true,
    },
    transports: ["websocket", "polling"],
  });

  const presence =
    deps.presenceService ??
    createPresenceService(deps.redis, deps.logger, deps.env.REDIS_KEY_PREFIX);

  const getCounts = (): { connections: number; rooms: number } => {
    const sockets = io.sockets.sockets;
    let activeRooms = 0;
    for (const [roomName] of io.sockets.adapter.rooms) {
      if (!sockets.has(roomName)) {
        activeRooms += 1;
      }
    }
    return { connections: sockets.size, rooms: activeRooms };
  };

  const syncSocketMetrics = (): void => {
    if (!deps.metrics) {
      return;
    }
    const counts = getCounts();
    deps.metrics.socketioActiveConnections.set(counts.connections);
    deps.metrics.socketioActiveRooms.set(counts.rooms);
  };

  let pubClient: RedisClient | null = null;
  let subClient: RedisClient | null = null;

  if (deps.redis) {
    pubClient = deps.redis.duplicate();
    subClient = deps.redis.duplicate();
    io.adapter(createAdapter(pubClient, subClient));
    deps.logger.info("Socket.IO Redis adapter enabled");
  } else {
    deps.logger.info("Socket.IO running with built-in in-memory adapter (single-node mode)");
  }

  async function broadcastDealPresence(
    organizationId: string,
    dealId: string,
    userIds: string[],
    actorId: string | null,
  ): Promise<void> {
    const uniqueIds = Array.from(new Set(userIds));
    let viewers: DealPresenceParticipant[] = [];
    if (uniqueIds.length > 0) {
      const users = await deps.prisma.user.findMany({
        where: {
          id: { in: uniqueIds },
          organizationId,
          status: "ACTIVE",
        },
        select: {
          id: true,
          fullName: true,
        },
        orderBy: { fullName: "asc" },
      });
      viewers = users.map((u) => ({
        userId: u.id,
        fullName: u.fullName,
        avatarUrl: null,
      }));
    }

    const roomName = orgDealRoom(organizationId, dealId);
    io.to(roomName).emit("deal:presence_sync", {
      eventId: randomUUID(),
      organizationId,
      actorId,
      version: 1,
      occurredAt: new Date().toISOString(),
      payload: {
        dealId,
        viewers,
      },
    });
  }

  io.use(async (socket, next) => {
    const rawToken =
      typeof socket.handshake.auth?.["token"] === "string"
        ? socket.handshake.auth["token"]
        : socket.handshake.headers.authorization?.replace(/^Bearer\s+/i, "");

    if (!rawToken) {
      next(new Error("UNAUTHORIZED"));
      return;
    }

    const tokenAuth = await verifyAccessToken(rawToken, deps.env.JWT_ACCESS_SECRET);
    if (!tokenAuth) {
      next(new Error("UNAUTHORIZED"));
      return;
    }

    try {
      const liveAuth = await resolveActiveAuthContext(deps.prisma, tokenAuth);
      (socket.data as { auth?: AuthContext }).auth = liveAuth;
      next();
    } catch {
      next(new Error("UNAUTHORIZED"));
    }
  });

  io.on("connection", async (socket) => {
    const auth = (socket.data as { auth?: AuthContext }).auth;
    if (!auth) {
      socket.disconnect(true);
      return;
    }

    await socket.join(orgPipelineRoom(auth.organizationId));
    await socket.join(orgUserRoom(auth.organizationId, auth.userId));
    syncSocketMetrics();

    socket.on("auth:refresh", async (payload) => {
      if (!payload || typeof payload.accessToken !== "string") {
        socket.disconnect(true);
        return;
      }
      const updated = await verifyAccessToken(payload.accessToken, deps.env.JWT_ACCESS_SECRET);
      if (
        !updated ||
        updated.userId !== auth.userId ||
        updated.organizationId !== auth.organizationId
      ) {
        socket.disconnect(true);
        return;
      }

      try {
        const liveAuth = await resolveActiveAuthContext(deps.prisma, updated);
        (socket.data as { auth?: AuthContext }).auth = liveAuth;
      } catch {
        socket.disconnect(true);
      }
    });

    socket.on("deal:join", async (payload) => {
      try {
        const currentAuth = (socket.data as { auth?: AuthContext }).auth;
        if (!currentAuth || !payload) {
          return;
        }
        const decision = await authorizeDealRoomJoin(deps.prisma, currentAuth, payload.dealId);
        if (!decision.allowed) {
          deps.logger.debug(
            { userId: currentAuth.userId, orgId: currentAuth.organizationId },
            "Denied unauthorized deal:join attempt",
          );
          return;
        }
        await socket.join(decision.roomName);
        const userIds = await presence.join(decision.roomName, currentAuth.userId, socket.id);
        syncSocketMetrics();
        await broadcastDealPresence(
          currentAuth.organizationId,
          decision.dealId,
          userIds,
          currentAuth.userId,
        );
      } catch (err) {
        deps.logger.warn({ err, socketId: socket.id }, "deal:join handler failed");
      }
    });

    socket.on("deal:leave", async (payload) => {
      try {
        const currentAuth = (socket.data as { auth?: AuthContext }).auth;
        if (!currentAuth || !payload) {
          return;
        }
        const parsed = uuidSchema.safeParse(payload.dealId);
        if (!parsed.success) {
          return;
        }
        const roomName = orgDealRoom(currentAuth.organizationId, parsed.data);
        await socket.leave(roomName);
        const userIds = await presence.leave(roomName, currentAuth.userId, socket.id);
        syncSocketMetrics();
        await broadcastDealPresence(
          currentAuth.organizationId,
          parsed.data,
          userIds,
          currentAuth.userId,
        );
      } catch (err) {
        deps.logger.warn({ err, socketId: socket.id }, "deal:leave handler failed");
      }
    });

    socket.on("disconnect", async () => {
      try {
        const currentAuth = (socket.data as { auth?: AuthContext }).auth;
        const affected = await presence.disconnectSocket(socket.id);
        for (const entry of affected) {
          const parsed = parseDealRoom(entry.roomKey);
          if (!parsed) {
            continue;
          }
          await broadcastDealPresence(
            parsed.organizationId,
            parsed.dealId,
            entry.userIds,
            currentAuth?.userId ?? null,
          );
        }
      } catch (err) {
        deps.logger.warn({ err, socketId: socket.id }, "Socket disconnect presence cleanup failed");
      } finally {
        syncSocketMetrics();
      }
    });
  });

  return {
    io,
    presence,
    getCounts,
    disconnectUserSockets: async (organizationId: string, userId: string): Promise<void> => {
      io.in(orgUserRoom(organizationId, userId)).disconnectSockets(true);
    },
    close: async () => {
      await new Promise<void>((resolve) => {
        io.close(() => resolve());
      });
      await Promise.all([
        pubClient ? pubClient.quit().catch(() => pubClient?.disconnect()) : Promise.resolve(),
        subClient ? subClient.quit().catch(() => subClient?.disconnect()) : Promise.resolve(),
      ]);
    },
  };
}
