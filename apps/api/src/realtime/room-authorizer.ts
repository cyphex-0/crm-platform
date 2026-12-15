import type { AuthContext } from "../types/express.d.js";

const ORG_ROOM_PREFIX = "org:";

/**
 * Authorizes Socket.IO room subscriptions strictly within the authenticated user's organization.
 */
export function canJoinRoom(auth: AuthContext, roomName: string): boolean {
  if (!roomName.startsWith(ORG_ROOM_PREFIX)) {
    return false;
  }

  const expectedPrefix = `org:${auth.organizationId}:`;
  if (!roomName.startsWith(expectedPrefix)) {
    return false;
  }

  const remainder = roomName.slice(expectedPrefix.length);
  if (remainder === "pipeline") {
    return true;
  }
  if (remainder === `user:${auth.userId}`) {
    return true;
  }
  if (remainder.startsWith("deal:") && remainder.length > "deal:".length) {
    return true;
  }

  return false;
}
