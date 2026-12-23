import type { BizPilotPrismaClient } from "@bizpilot/database";
import { Permission, hasPermission, orgDealRoom, uuidSchema } from "@bizpilot/shared";
import { getRepVisibilityWhere } from "../modules/common/rep-visibility.js";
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

/**
 * Strictly authorizes joining `org:<orgId>:deal:<dealId>` by verifying UUID format,
 * `DEALS_READ` permission, non-deleted deal existence in the caller's tenant, and RBAC visibility.
 */
export async function authorizeDealRoomJoin(
  prisma: BizPilotPrismaClient,
  auth: AuthContext,
  dealId: unknown,
): Promise<{ allowed: true; roomName: string; dealId: string } | { allowed: false }> {
  const parsed = uuidSchema.safeParse(dealId);
  if (!parsed.success) {
    return { allowed: false };
  }

  if (!hasPermission(auth.role, Permission.DEALS_READ)) {
    return { allowed: false };
  }

  const validDealId = parsed.data;
  const roomName = orgDealRoom(auth.organizationId, validDealId);
  if (!canJoinRoom(auth, roomName)) {
    return { allowed: false };
  }

  const visibilityWhere = await getRepVisibilityWhere(prisma, auth);
  const deal = await prisma.deal.findFirst({
    where: {
      id: validDealId,
      organizationId: auth.organizationId,
      deletedAt: null,
      ...visibilityWhere,
    },
    select: { id: true },
  });

  if (!deal) {
    return { allowed: false };
  }

  return { allowed: true, roomName, dealId: validDealId };
}
