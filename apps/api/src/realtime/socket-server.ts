import type { Server as HttpServer } from "node:http";
import type { BizPilotPrismaClient } from "@bizpilot/database";
import {
  orgPipelineRoom,
  orgUserRoom,
  type ClientToServerEvents,
  type ServerToClientEvents,
} from "@bizpilot/shared";
import { createAdapter } from "@socket.io/redis-adapter";
import type { Logger } from "pino";
import { Server as SocketIOServer } from "socket.io";
import type { AppEnv } from "../config/env.js";
import type { RedisClient } from "../infrastructure/redis.js";
import { verifyAccessToken } from "../middleware/auth-context.js";
import { resolveActiveAuthContext } from "../middleware/rbac-guard.js";
import type { AuthContext } from "../types/express.d.js";

export interface SocketRuntime {
  io: SocketIOServer<ClientToServerEvents, ServerToClientEvents>;
  disconnectUserSockets: (organizationId: string, userId: string) => Promise<void>;
  close: () => Promise<void>;
}

/**
 * Attaches Socket.IO to the Node `http.Server` with strict JWT + PostgreSQL active
 * user/org verification on handshake and `auth:refresh`, plus immediate offboarding disconnect.
 */
export function createSocketServer(deps: {
  httpServer: HttpServer;
  env: Pick<AppEnv, "CORS_ALLOWED_ORIGINS" | "JWT_ACCESS_SECRET">;
  prisma: BizPilotPrismaClient;
  redis: RedisClient | null;
  logger: Logger;
}): SocketRuntime {
  const io = new SocketIOServer<ClientToServerEvents, ServerToClientEvents>(deps.httpServer, {
    cors: {
      origin: deps.env.CORS_ALLOWED_ORIGINS,
      credentials: true,
    },
    transports: ["websocket", "polling"],
  });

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
  });

  return {
    io,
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
