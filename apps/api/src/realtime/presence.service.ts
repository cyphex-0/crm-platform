import type { Logger } from "pino";
import type { RedisClient } from "../infrastructure/redis.js";

export const DEFAULT_PRESENCE_ROOM_TTL_SECONDS = 3600;

export interface PresenceService {
  join(roomKey: string, userId: string, socketId: string): Promise<string[]>;
  leave(roomKey: string, userId: string, socketId: string): Promise<string[]>;
  disconnectSocket(socketId: string): Promise<Array<{ roomKey: string; userIds: string[] }>>;
  getRoomUserIds(roomKey: string): Promise<string[]>;
}

/**
 * In-memory multi-tab presence tracker (`Map<roomKey, Map<userId, Set<socketId>>>`)
 * used directly in single-node mode (`REDIS_REQUIRED=false`).
 */
export class InMemoryPresenceService implements PresenceService {
  private readonly rooms = new Map<string, Map<string, Set<string>>>();

  async join(roomKey: string, userId: string, socketId: string): Promise<string[]> {
    let roomUsers = this.rooms.get(roomKey);
    if (!roomUsers) {
      roomUsers = new Map<string, Set<string>>();
      this.rooms.set(roomKey, roomUsers);
    }

    let sockets = roomUsers.get(userId);
    if (!sockets) {
      sockets = new Set<string>();
      roomUsers.set(userId, sockets);
    }
    sockets.add(socketId);

    return Array.from(roomUsers.keys());
  }

  async leave(roomKey: string, userId: string, socketId: string): Promise<string[]> {
    const roomUsers = this.rooms.get(roomKey);
    if (!roomUsers) {
      return [];
    }

    const sockets = roomUsers.get(userId);
    if (sockets) {
      sockets.delete(socketId);
      if (sockets.size === 0) {
        roomUsers.delete(userId);
      }
    }

    if (roomUsers.size === 0) {
      this.rooms.delete(roomKey);
      return [];
    }

    return Array.from(roomUsers.keys());
  }

  async disconnectSocket(socketId: string): Promise<Array<{ roomKey: string; userIds: string[] }>> {
    const affected: Array<{ roomKey: string; userIds: string[] }> = [];

    for (const [roomKey, roomUsers] of this.rooms.entries()) {
      let changed = false;
      for (const [userId, sockets] of roomUsers.entries()) {
        if (sockets.delete(socketId)) {
          changed = true;
          if (sockets.size === 0) {
            roomUsers.delete(userId);
          }
        }
      }
      if (changed) {
        if (roomUsers.size === 0) {
          this.rooms.delete(roomKey);
          affected.push({ roomKey, userIds: [] });
        } else {
          affected.push({ roomKey, userIds: Array.from(roomUsers.keys()) });
        }
      }
    }

    return affected;
  }

  async getRoomUserIds(roomKey: string): Promise<string[]> {
    const roomUsers = this.rooms.get(roomKey);
    return roomUsers ? Array.from(roomUsers.keys()) : [];
  }
}

/**
 * Redis hash + TTL multi-tab presence tracker for horizontally scaled deployments.
 * Stores `HSET <prefix>:presence:room:<roomKey> <socketId> <userId>` and a reverse index
 * `SADD <prefix>:presence:socket:<socketId> <roomKey>` for O(rooms) disconnect cleanup.
 * Practical 1h TTL avoids premature eviction of active viewers while guaranteeing leak cleanup on crash.
 */
export class RedisPresenceService implements PresenceService {
  constructor(
    private readonly redis: RedisClient,
    private readonly keyPrefix = "bizpilot",
    private readonly ttlSeconds = DEFAULT_PRESENCE_ROOM_TTL_SECONDS,
  ) {}

  private roomRedisKey(roomKey: string): string {
    return `${this.keyPrefix}:presence:room:${roomKey}`;
  }

  private socketRedisKey(socketId: string): string {
    return `${this.keyPrefix}:presence:socket:${socketId}`;
  }

  async join(roomKey: string, userId: string, socketId: string): Promise<string[]> {
    const rKey = this.roomRedisKey(roomKey);
    const sKey = this.socketRedisKey(socketId);

    const pipeline = this.redis.pipeline();
    pipeline.hset(rKey, socketId, userId);
    pipeline.expire(rKey, this.ttlSeconds);
    pipeline.sadd(sKey, roomKey);
    pipeline.expire(sKey, this.ttlSeconds);
    await pipeline.exec();

    return this.getRoomUserIds(roomKey);
  }

  async leave(roomKey: string, _userId: string, socketId: string): Promise<string[]> {
    const rKey = this.roomRedisKey(roomKey);
    const sKey = this.socketRedisKey(socketId);

    const pipeline = this.redis.pipeline();
    pipeline.hdel(rKey, socketId);
    pipeline.srem(sKey, roomKey);
    await pipeline.exec();

    const userIds = await this.getRoomUserIds(roomKey);
    if (userIds.length > 0) {
      await this.redis.expire(rKey, this.ttlSeconds);
    } else {
      await this.redis.del(rKey);
    }
    return userIds;
  }

  async disconnectSocket(socketId: string): Promise<Array<{ roomKey: string; userIds: string[] }>> {
    const sKey = this.socketRedisKey(socketId);
    const roomKeys = await this.redis.smembers(sKey);
    await this.redis.del(sKey);

    if (roomKeys.length === 0) {
      return [];
    }

    const affected: Array<{ roomKey: string; userIds: string[] }> = [];
    for (const roomKey of roomKeys) {
      const rKey = this.roomRedisKey(roomKey);
      await this.redis.hdel(rKey, socketId);
      const userIds = await this.getRoomUserIds(roomKey);
      if (userIds.length > 0) {
        await this.redis.expire(rKey, this.ttlSeconds);
      } else {
        await this.redis.del(rKey);
      }
      affected.push({ roomKey, userIds });
    }
    return affected;
  }

  async getRoomUserIds(roomKey: string): Promise<string[]> {
    const entries = await this.redis.hgetall(this.roomRedisKey(roomKey));
    return Array.from(new Set(Object.values(entries)));
  }
}

export function createPresenceService(
  redis: RedisClient | null,
  logger?: Logger,
  keyPrefix = "bizpilot",
  ttlSeconds = DEFAULT_PRESENCE_ROOM_TTL_SECONDS,
): PresenceService {
  if (redis) {
    logger?.info({ ttlSeconds }, "Deal presence backed by Redis hash + TTL");
    return new RedisPresenceService(redis, keyPrefix, ttlSeconds);
  }
  logger?.info("Deal presence using in-memory store (single-node mode)");
  return new InMemoryPresenceService();
}
