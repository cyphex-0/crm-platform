import { ApolloServer } from "@apollo/server";
import { expressMiddleware } from "@apollo/server/express4";
import { ApolloServerPluginDrainHttpServer } from "@apollo/server/plugin/drainHttpServer";
import { ApolloServerPluginLandingPageDisabled } from "@apollo/server/plugin/disabled";
import type { Server as HttpServer } from "node:http";
import type { BizPilotPrismaClient } from "@bizpilot/database";
import compression from "compression";
import cookieParser from "cookie-parser";
import cors from "cors";
import express, { type Express, type Request, type Response } from "express";
import helmet from "helmet";
import type { Logger } from "pino";
import { pinoHttp } from "pino-http";
import type { AppEnv } from "./config/env.js";
import type { GraphQLContext } from "./graphql/context.js";
import { createDataLoaders } from "./graphql/dataloaders.js";
import { createDepthComplexityValidationRule } from "./graphql/plugins/complexity.plugin.js";
import { createGraphQLErrorFormatter } from "./graphql/plugins/error-formatter.js";
import { buildGraphQLSchema } from "./graphql/schema.js";
import type { AppMetrics } from "./infrastructure/metrics.js";
import type { RedisClient } from "./infrastructure/redis.js";
import { createAuthContextMiddleware } from "./middleware/auth-context.js";
import { createGlobalErrorHandler, notFoundHandler } from "./middleware/error-handler.js";
import { createRateLimiter } from "./middleware/rate-limit.js";
import { requestIdMiddleware } from "./middleware/request-id.js";
import { createHealthRouter } from "./rest/health.routes.js";

export interface AppDependencies {
  env: AppEnv;
  logger: Logger;
  metrics: AppMetrics;
  prisma: BizPilotPrismaClient;
  redis: RedisClient | null;
  httpServer?: HttpServer;
  checkPostgres?: () => Promise<void>;
}

export interface AppRuntime {
  app: Express;
  apolloServer: ApolloServer<GraphQLContext>;
}

export async function createApp(deps: AppDependencies): Promise<AppRuntime> {
  const { env, logger, metrics, prisma, redis } = deps;
  const isProduction = env.NODE_ENV === "production";

  const app = express();
  app.set("trust proxy", env.TRUST_PROXY_HOPS);

  // 1. Security headers
  app.use(
    helmet({
      contentSecurityPolicy: isProduction ? undefined : false,
    }),
  );

  // 2. Request correlation ID
  app.use(requestIdMiddleware);

  // 3. Structured request logging + HTTP duration histogram
  app.use(
    pinoHttp({
      logger,
      genReqId: (req) => (req as Request).requestId,
      autoLogging: env.NODE_ENV !== "test",
    }),
  );

  app.use((req: Request, res: Response, next) => {
    const start = process.hrtime.bigint();
    res.on("finish", () => {
      const elapsedSeconds = Number(process.hrtime.bigint() - start) / 1e9;
      const routeLabel = req.route?.path ? String(req.route.path) : req.path;
      metrics.httpRequestDurationSeconds
        .labels(req.method, routeLabel, String(res.statusCode))
        .observe(elapsedSeconds);
    });
    next();
  });

  // 4. CORS & compression
  app.use(
    cors({
      origin: env.CORS_ALLOWED_ORIGINS,
      credentials: true,
    }),
  );
  app.use(compression());
  app.use(cookieParser());

  // 5. Body parsers (retaining rawBody on /api/v1/webhooks/* for HMAC verification)
  app.use(
    express.json({
      limit: "2mb",
      verify: (req, _res, buf) => {
        if ((req as Request).originalUrl.startsWith("/api/v1/webhooks/")) {
          (req as Request).rawBody = buf;
        }
      },
    }),
  );
  app.use(express.urlencoded({ extended: true, limit: "1mb" }));

  // 6. Auth context extraction (verifies Bearer JWT when present)
  app.use(createAuthContextMiddleware(env));

  // 7. REST health & metrics probes
  const checkPostgres =
    deps.checkPostgres ??
    (async () => {
      await prisma.$queryRaw`SELECT 1`;
    });

  app.use(
    createHealthRouter({
      env,
      checkPostgres,
      redis,
      metrics,
    }),
  );

  // 8. Apollo Server v4 mounted at /graphql
  const plugins = [];
  if (deps.httpServer) {
    plugins.push(ApolloServerPluginDrainHttpServer({ httpServer: deps.httpServer }));
  }
  if (isProduction) {
    plugins.push(ApolloServerPluginLandingPageDisabled());
  }

  const apolloServer = new ApolloServer<GraphQLContext>({
    schema: buildGraphQLSchema(),
    introspection: env.GRAPHQL_INTROSPECTION_ENABLED && !isProduction,
    validationRules: [
      createDepthComplexityValidationRule({
        maxDepth: env.GRAPHQL_MAX_DEPTH,
        maxComplexity: env.GRAPHQL_MAX_COMPLEXITY,
      }),
    ],
    formatError: createGraphQLErrorFormatter({ logger, isProduction }),
    plugins,
  });

  await apolloServer.start();

  const graphqlRateLimiter = createRateLimiter({
    windowMs: env.RATE_LIMIT_GRAPHQL_WINDOW_MS,
    max: env.RATE_LIMIT_GRAPHQL_MAX,
    prefix: "rl:gql:",
    redis,
  });

  app.use(
    "/graphql",
    graphqlRateLimiter,
    expressMiddleware(apolloServer, {
      context: async ({ req }): Promise<GraphQLContext> => ({
        requestId: req.requestId,
        auth: req.auth,
        prisma,
        loaders: createDataLoaders({
          prisma,
          organizationId: req.auth?.organizationId ?? null,
        }),
        env,
        logger,
      }),
    }),
  );

  // 9. 404 & global error handler
  app.use(notFoundHandler);
  app.use(createGlobalErrorHandler({ logger, isProduction }));

  return { app, apolloServer };
}
