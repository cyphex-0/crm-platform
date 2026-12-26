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
import type { GraphQLContext, GraphQLServices } from "./graphql/context.js";
import { createDataLoaders } from "./graphql/dataloaders.js";
import { createDepthComplexityValidationRule } from "./graphql/plugins/complexity.plugin.js";
import { createGraphQLErrorFormatter } from "./graphql/plugins/error-formatter.js";
import { createGraphQLMetricsPlugin } from "./graphql/plugins/metrics.plugin.js";
import { buildGraphQLSchema } from "./graphql/schema.js";
import {
  AiGatewayService,
  createAiUserRateLimiter,
  createLlmProviderAdapter,
} from "./infrastructure/ai/ai-gateway.service.js";
import type { LlmProviderAdapter } from "./infrastructure/ai/llm.interface.js";
import { createEmailProvider } from "./infrastructure/email/email.factory.js";
import type { EmailProviderAdapter } from "./infrastructure/email/email.interface.js";
import { EmailOutboxService } from "./infrastructure/email/outbox.service.js";
import type { AppMetrics } from "./infrastructure/metrics.js";
import { PdfEngineService } from "./infrastructure/pdf/pdf-engine.service.js";
import type { RedisClient } from "./infrastructure/redis.js";
import { S3StorageService } from "./infrastructure/storage/s3-storage.service.js";
import type { StorageProvider } from "./infrastructure/storage/storage.interface.js";
import { createAuthContextMiddleware } from "./middleware/auth-context.js";
import { createGlobalErrorHandler, notFoundHandler } from "./middleware/error-handler.js";
import { createRateLimiter } from "./middleware/rate-limit.js";
import { requestIdMiddleware } from "./middleware/request-id.js";
import { AuditLogService } from "./modules/audit-recycle/audit-log.service.js";
import { registerPhase2RecycleBinAdapters } from "./modules/audit-recycle/recycle-bin.adapters.js";
import { ActivityService } from "./modules/activities/activity.service.js";
import { AiCopilotService } from "./modules/ai-copilot/ai-copilot.service.js";
import { EmailTemplateService } from "./modules/email-engagement/email-template.service.js";
import { createEmailTrackingRouter } from "./modules/email-engagement/email-tracking.routes.js";
import { EmailTrackingService } from "./modules/email-engagement/email-tracking.service.js";
import { RenewalService } from "./modules/renewals/renewal.service.js";
import { createAttachmentRouter } from "./modules/attachments/attachment.route.js";
import { AttachmentService } from "./modules/attachments/attachment.service.js";
import {
  RecycleBinRegistry,
  RecycleBinService,
} from "./modules/audit-recycle/recycle-bin.service.js";
import { AuthService } from "./modules/auth/auth.service.js";
import { GoogleOAuthService, type GoogleOidcAdapter } from "./modules/auth/google-oauth.service.js";
import { CompanyService } from "./modules/companies/company.service.js";
import { ContactService } from "./modules/contacts/contact.service.js";
import { DealService } from "./modules/deals/deal.service.js";
import { LeadService } from "./modules/leads/lead.service.js";
import { createLeadRouter } from "./modules/leads/lead.route.js";
import { NotificationService } from "./modules/notifications/notification.service.js";
import { RealtimeEventBus } from "./realtime/event-bus.js";
import { OrganizationService } from "./modules/organizations/organization.service.js";
import { PipelineStageService } from "./modules/organizations/pipeline-stage.service.js";
import {
  registerPhase2PortfolioHandlers,
  registerPhase2StageMigrationHook,
} from "./modules/organizations/phase2-hooks.js";
import { PortfolioReassignmentRegistry } from "./modules/organizations/portfolio-reassignment.registry.js";
import { StageDealMigrationRegistry } from "./modules/organizations/stage-deal-migration.registry.js";
import { UserManagementService } from "./modules/organizations/user-management.service.js";
import { WorkspaceBootstrapService } from "./modules/organizations/workspace-bootstrap.service.js";
import { SavedViewService } from "./modules/saved-views/saved-view.service.js";
import { GlobalSearchService } from "./modules/search/global-search.service.js";
import { QuotaService } from "./modules/quotas/quota.service.js";
import { CatalogService } from "./modules/catalog-quotations/catalog.service.js";
import { QuotationService } from "./modules/catalog-quotations/quotation.service.js";
import { createQuotationPdfRouter } from "./modules/catalog-quotations/quotation-pdf.routes.js";
import { WebLeadFormService } from "./modules/web-to-lead/web-lead-form.service.js";
import { WebLeadIngestionService } from "./modules/web-to-lead/web-lead-ingestion.service.js";
import { createWebLeadRouter } from "./modules/web-to-lead/web-to-lead.routes.js";
import { RoutingService } from "./modules/routing/routing.service.js";
import { LeadScoringService } from "./modules/scoring-risk/lead-scoring.service.js";
import { StaleDealRiskService } from "./modules/scoring-risk/stale-deal-risk.service.js";
import { TaskService } from "./modules/tasks/task.service.js";
import { createAuthRouter } from "./rest/auth.routes.js";
import { createHealthRouter } from "./rest/health.routes.js";
import { createOrganizationsRouter } from "./rest/organizations.routes.js";
import { createAnalyticsReportRouter } from "./modules/analytics/analytics.routes.js";
import { AnalyticsService } from "./modules/analytics/analytics.service.js";

export interface AppDependencies {
  env: AppEnv;
  logger: Logger;
  metrics: AppMetrics;
  prisma: BizPilotPrismaClient;
  redis: RedisClient | null;
  httpServer?: HttpServer;
  checkPostgres?: () => Promise<void>;
  storageProvider?: StorageProvider;
  emailProvider?: EmailProviderAdapter;
  googleOidcAdapter?: GoogleOidcAdapter;
  llmProvider?: LlmProviderAdapter | null;
  disconnectUserSockets?: (organizationId: string, userId: string) => Promise<void>;
  getSocketCounts?: () => { connections: number; rooms: number };
  eventBus?: RealtimeEventBus;
  pdfEngineService?: PdfEngineService;
  portfolioReassignmentRegistry?: PortfolioReassignmentRegistry;
  stageDealMigrationRegistry?: StageDealMigrationRegistry;
  recycleBinRegistry?: RecycleBinRegistry;
}

export interface AppRuntime {
  app: Express;
  apolloServer: ApolloServer<GraphQLContext>;
  services: GraphQLServices;
  eventBus: RealtimeEventBus;
  registries: {
    portfolioReassignmentRegistry: PortfolioReassignmentRegistry;
    stageDealMigrationRegistry: StageDealMigrationRegistry;
    recycleBinRegistry: RecycleBinRegistry;
  };
}

export async function createApp(deps: AppDependencies): Promise<AppRuntime> {
  const { env, logger, metrics, prisma, redis } = deps;
  const isProduction = env.NODE_ENV === "production";

  const storageProvider = deps.storageProvider ?? new S3StorageService(env);
  const emailProvider = deps.emailProvider ?? createEmailProvider(env, logger);
  const portfolioReassignmentRegistry =
    deps.portfolioReassignmentRegistry ?? new PortfolioReassignmentRegistry();
  registerPhase2PortfolioHandlers(portfolioReassignmentRegistry);
  const stageDealMigrationRegistry =
    deps.stageDealMigrationRegistry ?? new StageDealMigrationRegistry();
  registerPhase2StageMigrationHook(stageDealMigrationRegistry);
  const recycleBinRegistry = deps.recycleBinRegistry ?? new RecycleBinRegistry();
  registerPhase2RecycleBinAdapters(recycleBinRegistry);

  const eventBus = deps.eventBus ?? new RealtimeEventBus(null);
  const auditLogService = new AuditLogService(prisma, env.GRAPHQL_MAX_PAGE_SIZE);
  const notificationService = new NotificationService(prisma, eventBus, env.GRAPHQL_MAX_PAGE_SIZE);
  const leadScoringService = new LeadScoringService(prisma, auditLogService);
  const staleDealRiskService = new StaleDealRiskService(
    prisma,
    notificationService,
    eventBus,
    logger,
  );
  const activityService = new ActivityService(
    prisma,
    auditLogService,
    env.GRAPHQL_MAX_PAGE_SIZE,
    leadScoringService,
    eventBus,
    notificationService,
  );
  const attachmentService = new AttachmentService(prisma, env, storageProvider, auditLogService);
  const companyService = new CompanyService(prisma, auditLogService, env.GRAPHQL_MAX_PAGE_SIZE);
  const contactService = new ContactService(prisma, auditLogService, env.GRAPHQL_MAX_PAGE_SIZE);
  const dealService = new DealService(
    prisma,
    auditLogService,
    env.GRAPHQL_MAX_PAGE_SIZE,
    eventBus,
    notificationService,
  );
  const routingService = new RoutingService(prisma, auditLogService, notificationService);
  const taskService = new TaskService(prisma, auditLogService, env.GRAPHQL_MAX_PAGE_SIZE, eventBus);
  const outboxService = new EmailOutboxService(
    prisma,
    emailProvider,
    logger,
    env.EMAIL_FROM_NAME,
    env.EMAIL_FROM_ADDRESS,
    env.OUTBOX_MAX_ATTEMPTS,
    env.OUTBOX_BATCH_SIZE,
  );
  const aiGatewayService = new AiGatewayService({
    prisma,
    provider: deps.llmProvider !== undefined ? deps.llmProvider : createLlmProviderAdapter(env),
    rateLimiter: createAiUserRateLimiter(redis),
    logger,
    requestTimeoutMs: env.AI_REQUEST_TIMEOUT_MS,
    maxCallsPerUserHour: env.AI_MAX_CALLS_PER_USER_HOUR,
    circuitBreakerThreshold: env.AI_CIRCUIT_BREAKER_THRESHOLD,
    circuitBreakerCooldownMs: env.AI_CIRCUIT_BREAKER_COOLDOWN_MS,
    configuredProviderLabel: env.AI_PROVIDER,
    configuredModelLabel:
      env.AI_PROVIDER === "gemini"
        ? env.GEMINI_MODEL
        : env.AI_PROVIDER === "openai"
          ? env.OPENAI_MODEL
          : "none",
    metrics,
  });
  const emailTemplateService = new EmailTemplateService(prisma, auditLogService);
  const emailTrackingService = new EmailTrackingService(
    prisma,
    notificationService,
    env.API_PUBLIC_URL,
    leadScoringService,
  );
  const renewalService = new RenewalService(
    prisma,
    auditLogService,
    notificationService,
    outboxService,
    eventBus,
    env.WEB_PUBLIC_URL,
    logger,
  );
  const aiCopilotService = new AiCopilotService(
    prisma,
    aiGatewayService,
    outboxService,
    auditLogService,
    taskService,
    leadScoringService,
    eventBus,
    emailTemplateService,
    emailTrackingService,
    env.API_PUBLIC_URL,
  );
  const quotaService = new QuotaService(prisma, auditLogService, eventBus);
  const pdfEngineService =
    deps.pdfEngineService ??
    new PdfEngineService({
      maxConcurrent: env.PDF_MAX_CONCURRENT_RENDERS,
      renderTimeoutMs: env.PDF_RENDER_TIMEOUT_MS,
    });
  const catalogService = new CatalogService(prisma, auditLogService, env.GRAPHQL_MAX_PAGE_SIZE);
  const quotationService = new QuotationService(
    prisma,
    auditLogService,
    storageProvider,
    pdfEngineService,
    eventBus,
    logger,
  );
  const webLeadFormService = new WebLeadFormService(
    prisma,
    auditLogService,
    env.WEBHOOK_ENCRYPTION_KEY,
  );
  const webLeadIngestionService = new WebLeadIngestionService(
    prisma,
    routingService,
    notificationService,
    env.WEBHOOK_ENCRYPTION_KEY,
    leadScoringService,
  );
  const leadService = new LeadService(
    prisma,
    auditLogService,
    env.GRAPHQL_MAX_PAGE_SIZE,
    routingService,
    notificationService,
    leadScoringService,
  );
  void staleDealRiskService;
  const workspaceBootstrapService = new WorkspaceBootstrapService();
  const authService = new AuthService(
    prisma,
    env,
    workspaceBootstrapService,
    auditLogService,
    emailProvider,
    logger,
  );
  const googleOAuthService = new GoogleOAuthService(
    prisma,
    env,
    authService,
    workspaceBootstrapService,
    auditLogService,
    {
      oidcAdapter: deps.googleOidcAdapter,
      redis,
    },
  );
  const organizationService = new OrganizationService(
    prisma,
    env,
    storageProvider,
    auditLogService,
    logger,
  );
  const userManagementService = new UserManagementService(
    prisma,
    auditLogService,
    portfolioReassignmentRegistry,
    env.GRAPHQL_MAX_PAGE_SIZE,
    deps.disconnectUserSockets,
  );
  const pipelineStageService = new PipelineStageService(
    prisma,
    auditLogService,
    stageDealMigrationRegistry,
  );
  const recycleBinService = new RecycleBinService(
    prisma,
    recycleBinRegistry,
    auditLogService,
    env.GRAPHQL_MAX_PAGE_SIZE,
    (err, entityType, id) => {
      logger.warn({ err, entityType, id }, "Post-commit Recycle Bin purge cleanup failed");
    },
  );
  const globalSearchService = new GlobalSearchService(prisma, env);
  const savedViewService = new SavedViewService(prisma, workspaceBootstrapService, auditLogService);
  const analyticsService = new AnalyticsService(prisma, storageProvider, pdfEngineService, logger);

  const services: GraphQLServices = {
    authService,
    activityService,
    attachmentService,
    companyService,
    contactService,
    dealService,
    leadService,
    notificationService,
    organizationService,
    userManagementService,
    pipelineStageService,
    auditLogService,
    recycleBinService,
    globalSearchService,
    savedViewService,
    routingService,
    taskService,
    quotaService,
    catalogService,
    quotationService,
    webLeadFormService,
    leadScoringService,
    aiCopilotService,
    emailTemplateService,
    emailTrackingService,
    renewalService,
    analyticsService,
  };

  const app = express();
  app.set("trust proxy", env.TRUST_PROXY_HOPS);

  // 1. Security headers (strict API CSP in production; cross-origin CORP for logos/pixels)
  app.use(
    helmet({
      contentSecurityPolicy: isProduction
        ? {
            directives: {
              defaultSrc: ["'none'"],
              frameAncestors: ["'none'"],
              baseUri: ["'none'"],
              formAction: ["'none'"],
            },
          }
        : false,
      crossOriginResourcePolicy: { policy: "cross-origin" },
    }),
  );

  // 2. Request correlation ID
  app.use(requestIdMiddleware);

  // 3. Structured request logging + HTTP duration histogram
  app.use(
    pinoHttp({
      logger,
      genReqId: (req) => (req as Request).requestId,
      autoLogging:
        env.NODE_ENV === "test"
          ? false
          : {
              ignore: (req) => (req.url ?? "").split("?")[0] === "/health/live",
            },
      serializers: {
        req(req: { id?: string; method?: string; url?: string }) {
          const rawUrl = req.url ?? "";
          const basePath = rawUrl.split("?")[0] ?? "";
          const redactedUrl = basePath.startsWith("/api/v1/auth/google")
            ? `${basePath}?[REDACTED]`
            : rawUrl;
          return {
            id: req.id,
            method: req.method,
            url: redactedUrl,
          };
        },
      },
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

  // 4. CORS & compression (bypass global credentials CORS on public embed/share endpoints)
  const appCors = cors({
    origin: env.CORS_ALLOWED_ORIGINS,
    credentials: true,
  });
  app.use((req, res, next) => {
    const path = req.path;
    if (
      path.startsWith("/api/v1/public/web-to-lead/") ||
      path.startsWith("/api/v1/public/quotations/") ||
      path.startsWith("/api/v1/webhooks/leads/") ||
      path.startsWith("/api/v1/track/")
    ) {
      next();
      return;
    }
    appCors(req, res, next);
  });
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

  // 7. REST routes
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
      prisma,
      getSocketCounts: deps.getSocketCounts,
    }),
  );

  const authRateLimiter = createRateLimiter({
    windowMs: env.RATE_LIMIT_AUTH_WINDOW_MS,
    max: env.RATE_LIMIT_AUTH_MAX,
    prefix: "rl:auth:",
    redis,
  });

  app.use(
    "/api/v1/auth",
    createAuthRouter({
      env,
      authService,
      googleOAuthService,
      authRateLimiter,
    }),
  );

  app.use(
    "/api/v1/organizations",
    createOrganizationsRouter({
      env,
      prisma,
      organizationService,
    }),
  );

  app.use(
    "/api/v1/attachments",
    createAttachmentRouter({
      prisma,
      attachmentService,
      maxAttachmentBytes: env.MAX_ATTACHMENT_BYTES,
    }),
  );

  app.use(
    "/api/v1/leads",
    createLeadRouter({
      prisma,
      leadService,
      storageProvider,
      auditLogService,
      maxCsvImportBytes: env.MAX_CSV_IMPORT_BYTES,
      maxCsvImportRows: env.MAX_CSV_IMPORT_ROWS,
    }),
  );

  const publicLeadRateLimiter = createRateLimiter({
    windowMs: env.RATE_LIMIT_PUBLIC_LEAD_WINDOW_MS,
    max: env.RATE_LIMIT_PUBLIC_LEAD_MAX,
    prefix: "rl:publead:",
    redis,
  });

  app.use(
    "/api/v1",
    createQuotationPdfRouter({
      prisma,
      quotationService,
      publicRateLimiter: publicLeadRateLimiter,
    }),
  );

  app.use(
    "/api/v1",
    createWebLeadRouter({
      ingestionService: webLeadIngestionService,
      publicRateLimiter: publicLeadRateLimiter,
      appAllowedOrigins: env.CORS_ALLOWED_ORIGINS,
    }),
  );

  const emailTrackingRateLimiter = createRateLimiter({
    windowMs: 60_000,
    max: 300,
    prefix: "rl:track:",
    redis,
  });

  app.use(
    "/api/v1/track",
    createEmailTrackingRouter({
      trackingService: emailTrackingService,
      rateLimiter: emailTrackingRateLimiter,
      logger,
    }),
  );

  app.use(
    "/api/v1",
    createAnalyticsReportRouter({
      prisma,
      analyticsService,
    }),
  );

  // 8. Apollo Server v4 mounted at /graphql
  const plugins = [createGraphQLMetricsPlugin(metrics)];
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
        requestMeta: {
          ipAddress: req.ip ?? null,
          userAgent: req.header("user-agent") ?? null,
          requestId: req.requestId,
        },
        auth: req.auth,
        prisma,
        loaders: createDataLoaders({
          prisma,
          organizationId: req.auth?.organizationId ?? null,
        }),
        services,
        env,
        logger,
      }),
    }),
  );

  // 9. 404 & global error handler
  app.use(notFoundHandler);
  app.use(createGlobalErrorHandler({ logger, isProduction }));

  return {
    app,
    apolloServer,
    services,
    eventBus,
    registries: {
      portfolioReassignmentRegistry,
      stageDealMigrationRegistry,
      recycleBinRegistry,
    },
  };
}
