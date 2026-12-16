import { assertPermission, type PermissionType } from "@bizpilot/shared";
import { resolveActiveAuthContext } from "../middleware/rbac-guard.js";
import type { AuthContext } from "../types/express.d.js";
import type { GraphQLContext } from "./context.js";

export async function requireGqlAuth(ctx: GraphQLContext): Promise<AuthContext> {
  const liveAuth = await resolveActiveAuthContext(ctx.prisma, ctx.auth);
  ctx.auth = liveAuth;
  return liveAuth;
}

export async function requireGqlPermission(
  ctx: GraphQLContext,
  permission: PermissionType,
): Promise<AuthContext> {
  const liveAuth = await requireGqlAuth(ctx);
  assertPermission(liveAuth.role, permission);
  return liveAuth;
}
