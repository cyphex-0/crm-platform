import { NotFoundError } from "@bizpilot/shared";
import type { BizPilotPrismaClient, Prisma } from "@bizpilot/database";
import type { AuthContext } from "../../types/express.d.js";

/**
 * Returns `{ ownerId: actor.userId }` when the actor is a REP and the
 * organization's `repVisibilityScope` is `OWN_ASSIGNED`; otherwise `{}`.
 */
export async function getRepVisibilityWhere(
  db: BizPilotPrismaClient | Prisma.TransactionClient,
  actor: AuthContext,
): Promise<{ ownerId?: string }> {
  if (actor.role !== "REP") return {};

  const settings = await db.organizationSettings.findUnique({
    where: { organizationId: actor.organizationId },
    select: { repVisibilityScope: true },
  });
  if (!settings) {
    throw new NotFoundError("Organization settings not found");
  }

  return settings.repVisibilityScope === "OWN_ASSIGNED" ? { ownerId: actor.userId } : {};
}
