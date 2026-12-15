import { ErrorCode, type ErrorCodeType } from "./error-codes.js";

export interface AppErrorOptions {
  code: ErrorCodeType;
  statusCode: number;
  details?: Record<string, unknown>;
  cause?: unknown;
}

/**
 * Base operational error carrying deterministic HTTP status and structured extension code.
 */
export class AppError extends Error {
  public readonly code: ErrorCodeType;
  public readonly statusCode: number;
  public readonly details?: Record<string, unknown>;
  public readonly isOperational = true;

  constructor(message: string, options: AppErrorOptions) {
    super(message, options.cause !== undefined ? { cause: options.cause } : undefined);
    this.name = new.target.name;
    this.code = options.code;
    this.statusCode = options.statusCode;
    if (options.details !== undefined) {
      this.details = options.details;
    }
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

export class BadRequestError extends AppError {
  constructor(message = "Bad request", details?: Record<string, unknown>, cause?: unknown) {
    super(message, {
      code: ErrorCode.BAD_REQUEST,
      statusCode: 400,
      details,
      cause,
    });
  }
}

export class ValidationError extends AppError {
  constructor(message = "Validation failed", details?: Record<string, unknown>, cause?: unknown) {
    super(message, {
      code: ErrorCode.VALIDATION_ERROR,
      statusCode: 400,
      details,
      cause,
    });
  }
}

export class UnauthorizedError extends AppError {
  constructor(
    message = "Authentication required",
    code: ErrorCodeType = ErrorCode.UNAUTHENTICATED,
    details?: Record<string, unknown>,
  ) {
    super(message, {
      code,
      statusCode: 401,
      details,
    });
  }
}

export class ForbiddenError extends AppError {
  constructor(
    message = "You do not have permission to perform this action",
    details?: Record<string, unknown>,
  ) {
    super(message, {
      code: ErrorCode.FORBIDDEN,
      statusCode: 403,
      details,
    });
  }
}

export class NotFoundError extends AppError {
  constructor(message = "Resource not found", details?: Record<string, unknown>) {
    super(message, {
      code: ErrorCode.NOT_FOUND,
      statusCode: 404,
      details,
    });
  }
}

export class ConflictError extends AppError {
  constructor(
    message = "Resource conflict",
    details?: Record<string, unknown>,
    code: ErrorCodeType = ErrorCode.CONFLICT,
  ) {
    super(message, {
      code,
      statusCode: 409,
      details,
    });
  }
}

export class VersionConflictError extends ConflictError {
  public readonly expectedVersion: number;
  public readonly currentVersion: number;

  constructor(
    expectedVersion: number,
    currentVersion: number,
    message = "Record was modified concurrently; please refresh and retry",
  ) {
    super(message, { expectedVersion, currentVersion }, ErrorCode.VERSION_CONFLICT);
    this.expectedVersion = expectedVersion;
    this.currentVersion = currentVersion;
  }
}

export class RateLimitedError extends AppError {
  public readonly retryAfterSeconds?: number;

  constructor(
    message = "Too many requests; please retry later",
    retryAfterSeconds?: number,
    details?: Record<string, unknown>,
  ) {
    super(message, {
      code: ErrorCode.RATE_LIMITED,
      statusCode: 429,
      details: retryAfterSeconds !== undefined ? { ...details, retryAfterSeconds } : details,
    });
    if (retryAfterSeconds !== undefined) {
      this.retryAfterSeconds = retryAfterSeconds;
    }
  }
}

export class ExternalServiceError extends AppError {
  constructor(
    message = "Upstream external service failure",
    details?: Record<string, unknown>,
    cause?: unknown,
  ) {
    super(message, {
      code: ErrorCode.EXTERNAL_SERVICE_ERROR,
      statusCode: 502,
      details,
      cause,
    });
  }
}

export class ServiceUnavailableError extends AppError {
  public readonly retryAfterSeconds?: number;

  constructor(
    message = "Service temporarily unavailable",
    retryAfterSeconds?: number,
    details?: Record<string, unknown>,
  ) {
    super(message, {
      code: ErrorCode.SERVICE_UNAVAILABLE,
      statusCode: 503,
      details: retryAfterSeconds !== undefined ? { ...details, retryAfterSeconds } : details,
    });
    if (retryAfterSeconds !== undefined) {
      this.retryAfterSeconds = retryAfterSeconds;
    }
  }
}

export function isAppError(err: unknown): err is AppError {
  return err instanceof AppError;
}
