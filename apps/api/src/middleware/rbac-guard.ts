import {
  ForbiddenError,
  UnauthorizedError,
  assertPermission,
  type PermissionType,
} from "@bizpilot/shared";
import type { BizPilotPrismaClient } from "@bizpilot/database";
import type { NextFunction, Request, Response } from "express";
import type { AuthContext } from "../types/express.d.js";

/**
 * Verifies against PostgreSQL that the authenticated user and organization remain `ACTIVE`
 * and synchronizes the live role so demotions/deactivations take effect immediately.
 */
export async function resolveActiveAuthContext(
  prisma: BizPilotPrismaClient,
  auth: AuthContext | null | undefined,
): Promise<AuthContext> {
  if (!auth) {
    throw new UnauthorizedError("Valid access token is required");
  }

  const user = await prisma.user.findUnique({
    where: { id: auth.userId },
    select: {
      id: true,
      organizationId: true,
      role: true,
      email: true,
      status: true,
      organization: {
        select: {
          status: true,
        },
      },
    },
  });

  if (!user || user.organizationId !== auth.organizationId) {
    throw new UnauthorizedError("Session is no longer valid");
  }
  if (user.organization.status !== "ACTIVE") {
    throw new ForbiddenError("Organization workspace is suspended");
  }
  if (user.status !== "ACTIVE") {
    throw new UnauthorizedError("User account is no longer active");
  }

  return {
    userId: user.id,
    organizationId: user.organizationId,
    role: user.role,
    email: user.email,
  };
}

export function requireAuth(req: Request, _res: Response, next: NextFunction): void {
  if (!req.auth) {
    next(new UnauthorizedError("Valid access token is required"));
    return;
  }
  next();
}

export function requirePermission(permission: PermissionType) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.auth) {
      next(new UnauthorizedError("Valid access token is required"));
      return;
    }
    try {
      assertPermission(req.auth.role, permission);
      next();
    } catch (error) {
      next(error);
    }
  };
}

export function createRequireAuth(prisma: BizPilotPrismaClient) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    try {
      req.auth = await resolveActiveAuthContext(prisma, req.auth);
      next();
    } catch (error) {
      next(error);
    }
  };
}

export function createRequirePermission(prisma: BizPilotPrismaClient, permission: PermissionType) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    try {
      const liveAuth = await resolveActiveAuthContext(prisma, req.auth);
      req.auth = liveAuth;
      assertPermission(liveAuth.role, permission);
      next();
    } catch (error) {
      next(error);
    }
  };
}
