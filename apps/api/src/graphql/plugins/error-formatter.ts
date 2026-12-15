import { ErrorCode, isAppError } from "@bizpilot/shared";
import type { GraphQLFormattedError } from "graphql";
import { unwrapResolverError } from "@apollo/server/errors";
import type { Logger } from "pino";
import { ZodError } from "zod";

export function createGraphQLErrorFormatter(options: { logger: Logger; isProduction: boolean }) {
  return (formattedError: GraphQLFormattedError, error: unknown): GraphQLFormattedError => {
    const originalError = unwrapResolverError(error);

    if (isAppError(originalError)) {
      if (originalError.statusCode >= 500) {
        options.logger.error({ err: originalError }, originalError.message);
      }
      return {
        message: originalError.message,
        locations: formattedError.locations,
        path: formattedError.path,
        extensions: {
          code: originalError.code,
          httpStatus: originalError.statusCode,
          details:
            options.isProduction && originalError.statusCode >= 500
              ? undefined
              : originalError.details,
        },
      };
    }

    if (originalError instanceof ZodError) {
      return {
        message: "Input validation failed",
        locations: formattedError.locations,
        path: formattedError.path,
        extensions: {
          code: ErrorCode.VALIDATION_ERROR,
          httpStatus: 400,
          details: { issues: originalError.issues },
        },
      };
    }

    const existingCode = formattedError.extensions?.code;
    const isClientValidation =
      existingCode === "GRAPHQL_VALIDATION_FAILED" ||
      existingCode === "GRAPHQL_PARSE_FAILED" ||
      existingCode === "BAD_USER_INPUT" ||
      existingCode === "GRAPHQL_DEPTH_LIMIT_EXCEEDED" ||
      existingCode === "GRAPHQL_COMPLEXITY_LIMIT_EXCEEDED";

    if (isClientValidation) {
      return {
        message: formattedError.message,
        locations: formattedError.locations,
        path: formattedError.path,
        extensions: {
          code: existingCode,
          httpStatus: 400,
        },
      };
    }

    options.logger.error({ err: originalError ?? error }, "Unhandled GraphQL error");
    return {
      message: options.isProduction ? "Internal server error" : formattedError.message,
      locations: formattedError.locations,
      path: formattedError.path,
      extensions: {
        code: ErrorCode.INTERNAL_ERROR,
        httpStatus: 500,
      },
    };
  };
}
