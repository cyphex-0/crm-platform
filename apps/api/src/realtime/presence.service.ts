export interface PresenceService {
  join(roomKey: string, userId: string, socketId: string): Promise<string[]>;
  leave(roomKey: string, userId: string, socketId: string): Promise<string[]>;
  disconnectSocket(socketId: string): Promise<Array<{ roomKey: string; userIds: string[] }>>;
  getRoomUserIds(roomKey: string): Promise<string[]>;
}

/**
 * In-memory multi-tab presence tracker (`Map<roomKey, Map<userId, Set<socketId>>>`)
 * used directly in single-node mode and as the presence contract reference.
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
