import { UnauthorizedError, assertPermission, type PermissionType } from "@bizpilot/shared";
import type { NextFunction, Request, Response } from "express";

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
