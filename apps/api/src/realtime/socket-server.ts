import type { Server as HttpServer } from "node:http";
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
import type { AuthContext } from "../types/express.d.js";

export interface SocketRuntime {
  io: SocketIOServer<ClientToServerEvents, ServerToClientEvents>;
  close: () => Promise<void>;
}

/**
 * Attaches Socket.IO to the Node `http.Server` with JWT handshake authentication.
 * Wires `@socket.io/redis-adapter` when `redis` is configured, and falls back cleanly
 * to Socket.IO's built-in in-memory adapter in single-node mode (`redis === null`).
 */
export function createSocketServer(deps: {
  httpServer: HttpServer;
  env: Pick<AppEnv, "CORS_ALLOWED_ORIGINS" | "JWT_ACCESS_SECRET">;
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

    const auth = await verifyAccessToken(rawToken, deps.env.JWT_ACCESS_SECRET);
    if (!auth) {
      next(new Error("UNAUTHORIZED"));
      return;
    }

    (socket.data as { auth?: AuthContext }).auth = auth;
    next();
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
      (socket.data as { auth?: AuthContext }).auth = updated;
    });
  });

  return {
    io,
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
