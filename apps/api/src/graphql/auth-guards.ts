import { assertPermission, type PermissionType } from "@bizpilot/shared";
import { resolveActiveAuthContext } from "../middleware/rbac-guard.js";
import type { AuthContext } from "../types/express.d.js";
import type { GraphQLContext } from "./context.js";

const requestAuthCache = new WeakMap<GraphQLContext, Promise<AuthContext>>();

export async function requireGqlAuth(ctx: GraphQLContext): Promise<AuthContext> {
  let pending = requestAuthCache.get(ctx);
  if (!pending) {
    pending = resolveActiveAuthContext(ctx.prisma, ctx.auth).then((liveAuth) => {
      ctx.auth = liveAuth;
      return liveAuth;
    });
    requestAuthCache.set(ctx, pending);
  }
  return pending;
}

export async function requireGqlPermission(
  ctx: GraphQLContext,
  permission: PermissionType,
): Promise<AuthContext> {
  const liveAuth = await requireGqlAuth(ctx);
  assertPermission(liveAuth.role, permission);
  return liveAuth;
}
