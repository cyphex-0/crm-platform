import { USER_ROLES, type UserRole } from "@bizpilot/shared";
import type { NextFunction, Request, Response } from "express";
import { jwtVerify } from "jose";
import type { AppEnv } from "../config/env.js";
import type { AuthContext } from "../types/express.d.js";

function isUserRole(value: unknown): value is UserRole {
  return typeof value === "string" && (USER_ROLES as readonly string[]).includes(value);
}

export async function verifyAccessToken(
  token: string,
  jwtAccessSecret: string,
): Promise<AuthContext | null> {
  try {
    const key = new TextEncoder().encode(jwtAccessSecret);
    const { payload } = await jwtVerify(token, key, {
      algorithms: ["HS256"],
    });

    const userId = payload.sub;
    const organizationId = payload["organizationId"];
    const role = payload["role"];
    const email = payload["email"];

    if (
      typeof userId !== "string" ||
      typeof organizationId !== "string" ||
      !isUserRole(role) ||
      typeof email !== "string"
    ) {
      return null;
    }

    return { userId, organizationId, role, email };
  } catch {
    return null;
  }
}

export function createAuthContextMiddleware(env: Pick<AppEnv, "JWT_ACCESS_SECRET">) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    req.auth = null;
    const header = req.header("authorization");
    if (!header || !header.startsWith("Bearer ")) {
      next();
      return;
    }

    const token = header.slice("Bearer ".length).trim();
    if (token.length === 0) {
      next();
      return;
    }

    req.auth = await verifyAccessToken(token, env.JWT_ACCESS_SECRET);
    next();
  };
}
