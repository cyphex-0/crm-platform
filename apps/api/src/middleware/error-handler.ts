import { ErrorCode, NotFoundError, isAppError } from "@bizpilot/shared";
import type { NextFunction, Request, Response } from "express";
import type { Logger } from "pino";
import { ZodError } from "zod";

export function notFoundHandler(req: Request, _res: Response, next: NextFunction): void {
  next(new NotFoundError(`Route not found: ${req.method} ${req.originalUrl}`));
}

export function createGlobalErrorHandler(options: { logger: Logger; isProduction: boolean }) {
  return (err: unknown, req: Request, res: Response, _next: NextFunction): void => {
    const requestId = req.requestId ?? "unknown";

    if (isAppError(err)) {
      if (err.statusCode >= 500) {
        options.logger.error({ err, requestId }, err.message);
      }
      if ("retryAfterSeconds" in err && typeof err.retryAfterSeconds === "number") {
        res.setHeader("Retry-After", String(err.retryAfterSeconds));
      }
      res.status(err.statusCode).json({
        error: {
          code: err.code,
          message: err.message,
          details: options.isProduction && err.statusCode >= 500 ? undefined : err.details,
          requestId,
        },
      });
      return;
    }

    if (err instanceof ZodError) {
      res.status(400).json({
        error: {
          code: ErrorCode.VALIDATION_ERROR,
          message: "Request validation failed",
          details: { issues: err.issues },
          requestId,
        },
      });
      return;
    }

    options.logger.error({ err, requestId }, "Unhandled server error");
    res.status(500).json({
      error: {
        code: ErrorCode.INTERNAL_ERROR,
        message: options.isProduction
          ? "An internal server error occurred"
          : err instanceof Error
            ? err.message
            : "Unknown error",
        requestId,
      },
    });
  };
}
