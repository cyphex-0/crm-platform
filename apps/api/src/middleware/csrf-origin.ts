import { ForbiddenError } from "@bizpilot/shared";
import type { NextFunction, Request, Response } from "express";

/**
 * Enforces strict `Origin` matching against `CORS_ALLOWED_ORIGINS` and the custom
 * `X-BizPilot-Client: web` header on cookie-authenticated mutation routes.
 */
export function createCsrfOriginMiddleware(allowedOrigins: readonly string[]) {
  const allowedSet = new Set(allowedOrigins);

  return (req: Request, _res: Response, next: NextFunction): void => {
    const clientHeader = req.header("x-bizpilot-client");
    if (clientHeader !== "web") {
      next(new ForbiddenError("Missing or invalid X-BizPilot-Client header"));
      return;
    }

    const origin = req.header("origin");
    if (!origin || !allowedSet.has(origin)) {
      next(new ForbiddenError("Request origin is not permitted"));
      return;
    }

    next();
  };
}
