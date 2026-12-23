import type { BizPilotPrismaClient } from "@bizpilot/database";
import type { Logger } from "pino";
import type { AppEnv } from "../config/env.js";
import type { AiCopilotService } from "../modules/ai-copilot/ai-copilot.service.js";
import type { AuditLogService } from "../modules/audit-recycle/audit-log.service.js";
import type { RecycleBinService } from "../modules/audit-recycle/recycle-bin.service.js";
import type { AuthService } from "../modules/auth/auth.service.js";
import type { ActivityService } from "../modules/activities/activity.service.js";
import type { AttachmentService } from "../modules/attachments/attachment.service.js";
import type { CompanyService } from "../modules/companies/company.service.js";
import type { RequestMeta } from "../modules/common/request-meta.js";
import type { ContactService } from "../modules/contacts/contact.service.js";
import type { DealService } from "../modules/deals/deal.service.js";
import type { LeadService } from "../modules/leads/lead.service.js";
import type { NotificationService } from "../modules/notifications/notification.service.js";
import type { OrganizationService } from "../modules/organizations/organization.service.js";
import type { PipelineStageService } from "../modules/organizations/pipeline-stage.service.js";
import type { UserManagementService } from "../modules/organizations/user-management.service.js";
import type { QuotaService } from "../modules/quotas/quota.service.js";
import type { CatalogService } from "../modules/catalog-quotations/catalog.service.js";
import type { QuotationService } from "../modules/catalog-quotations/quotation.service.js";
import type { WebLeadFormService } from "../modules/web-to-lead/web-lead-form.service.js";
import type { RoutingService } from "../modules/routing/routing.service.js";
import type { SavedViewService } from "../modules/saved-views/saved-view.service.js";
import type { LeadScoringService } from "../modules/scoring-risk/lead-scoring.service.js";
import type { GlobalSearchService } from "../modules/search/global-search.service.js";
import type { TaskService } from "../modules/tasks/task.service.js";
import type { AuthContext } from "../types/express.d.js";
import type { AppDataLoaders } from "./dataloaders.js";

export interface GraphQLServices {
  authService: AuthService;
  activityService: ActivityService;
  attachmentService: AttachmentService;
  companyService: CompanyService;
  contactService: ContactService;
  dealService: DealService;
  leadService: LeadService;
  notificationService: NotificationService;
  organizationService: OrganizationService;
  userManagementService: UserManagementService;
  pipelineStageService: PipelineStageService;
  auditLogService: AuditLogService;
  recycleBinService: RecycleBinService;
  globalSearchService: GlobalSearchService;
  savedViewService: SavedViewService;
  routingService: RoutingService;
  taskService: TaskService;
  quotaService: QuotaService;
  catalogService: CatalogService;
  quotationService: QuotationService;
  webLeadFormService: WebLeadFormService;
  leadScoringService: LeadScoringService;
  aiCopilotService: AiCopilotService;
}

export interface GraphQLContext {
  requestId: string;
  requestMeta: RequestMeta;
  auth: AuthContext | null;
  prisma: BizPilotPrismaClient;
  loaders: AppDataLoaders;
  services: GraphQLServices;
  env: AppEnv;
  logger: Logger;
}
