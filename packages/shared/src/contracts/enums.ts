export const USER_ROLES = ["ADMIN", "MANAGER", "REP"] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const USER_STATUSES = ["INVITED", "ACTIVE", "DEACTIVATED"] as const;
export type UserStatus = (typeof USER_STATUSES)[number];

export const ORGANIZATION_STATUSES = ["ACTIVE", "SUSPENDED"] as const;
export type OrganizationStatus = (typeof ORGANIZATION_STATUSES)[number];

export const REP_VISIBILITY_SCOPES = ["OWN_ASSIGNED", "TEAM_ALL"] as const;
export type RepVisibilityScope = (typeof REP_VISIBILITY_SCOPES)[number];

export const LEAD_SOURCES = [
  "WEBSITE",
  "FACEBOOK",
  "REFERRAL",
  "COLD_CALL",
  "EVENT",
  "OTHER",
] as const;
export type LeadSource = (typeof LEAD_SOURCES)[number];

export const LEAD_STATUSES = ["NEW", "CONTACTED", "QUALIFIED", "UNQUALIFIED", "CONVERTED"] as const;
export type LeadStatus = (typeof LEAD_STATUSES)[number];

export const LEAD_SCORE_TIERS = ["HOT", "WARM", "COLD"] as const;
export type LeadScoreTier = (typeof LEAD_SCORE_TIERS)[number];

export const COMPANY_LIFECYCLE_STATUSES = [
  "PROSPECT",
  "ACTIVE_CUSTOMER",
  "CHURNED",
  "INACTIVE",
] as const;
export type CompanyLifecycleStatus = (typeof COMPANY_LIFECYCLE_STATUSES)[number];

export const ACTIVITY_TYPES = [
  "CALL",
  "MEETING",
  "EMAIL",
  "NOTE",
  "TASK_COMPLETED",
  "STAGE_CHANGE",
  "QUOTATION_EVENT",
  "EMAIL_ENGAGEMENT",
  "SYSTEM",
] as const;
export type ActivityType = (typeof ACTIVITY_TYPES)[number];

export const TASK_TYPES = ["CALL", "MEETING", "DEMO", "EMAIL", "FOLLOW_UP"] as const;
export type TaskType = (typeof TASK_TYPES)[number];

export const TASK_PRIORITIES = ["LOW", "MEDIUM", "HIGH", "URGENT"] as const;
export type TaskPriority = (typeof TASK_PRIORITIES)[number];

export const TASK_STATUSES = ["PENDING", "IN_PROGRESS", "COMPLETED", "CANCELLED"] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

export const QUOTATION_STATUSES = [
  "DRAFT",
  "SENT",
  "VIEWED",
  "ACCEPTED",
  "REJECTED",
  "EXPIRED",
] as const;
export type QuotationStatus = (typeof QUOTATION_STATUSES)[number];

export const QUOTA_SCOPES = ["INDIVIDUAL", "TEAM"] as const;
export type QuotaScope = (typeof QUOTA_SCOPES)[number];

export const QUOTA_PERIOD_TYPES = ["MONTHLY", "QUARTERLY"] as const;
export type QuotaPeriodType = (typeof QUOTA_PERIOD_TYPES)[number];

export const ROUTING_STRATEGIES = ["ROUND_ROBIN", "LEAST_ACTIVE_LOAD"] as const;
export type RoutingStrategy = (typeof ROUTING_STRATEGIES)[number];

export const WIN_LOSS_TYPES = ["WON", "LOST"] as const;
export type WinLossType = (typeof WIN_LOSS_TYPES)[number];

export const LEAD_SCORING_RULE_TYPES = [
  "FIELD_PRESENT",
  "SOURCE_EQUALS",
  "ACTIVITY_COUNT_GTE",
  "EMAIL_ENGAGED",
  "INACTIVITY_PENALTY",
] as const;
export type LeadScoringRuleType = (typeof LEAD_SCORING_RULE_TYPES)[number];

export const NOTIFICATION_TYPES = [
  "LEAD_ASSIGNED",
  "TASK_REMINDER",
  "TASK_OVERDUE",
  "DEAL_AT_RISK",
  "DEAL_WON",
  "MENTION",
  "EMAIL_OPENED",
  "EMAIL_CLICKED",
  "CONTRACT_RENEWAL",
  "ROUTING_ATTENTION",
  "SYSTEM",
] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export const DUPLICATE_POLICIES = ["ATTACH_NOTE_AND_NOTIFY", "CREATE_NEW_LEAD"] as const;
export type DuplicatePolicy = (typeof DUPLICATE_POLICIES)[number];

export const ENTITY_TYPES = [
  "LEAD",
  "CONTACT",
  "COMPANY",
  "DEAL",
  "TASK",
  "QUOTATION",
  "CATALOG_ITEM",
  "EMAIL_TEMPLATE",
] as const;
export type EntityType = (typeof ENTITY_TYPES)[number];
export type RecycleBinEntityType = EntityType;

export const JOB_EXECUTION_STATUSES = [
  "RUNNING",
  "SUCCEEDED",
  "FAILED",
  "SKIPPED_LOCK_HELD",
] as const;
export type JobExecutionStatus = (typeof JOB_EXECUTION_STATUSES)[number];

export const SEQUENCE_TYPES = ["QUOTATION"] as const;
export type SequenceType = (typeof SEQUENCE_TYPES)[number];

export const SAVED_VIEW_ENTITY_TYPES = ["LEAD", "CONTACT", "COMPANY", "DEAL", "TASK"] as const;
export type SavedViewEntityType = (typeof SAVED_VIEW_ENTITY_TYPES)[number];

export const AI_SUMMARY_ENTITY_TYPES = ["LEAD", "CONTACT", "DEAL"] as const;
export type AiSummaryEntityType = (typeof AI_SUMMARY_ENTITY_TYPES)[number];

export const AI_FEATURES = ["EMAIL_DRAFT", "INTERACTION_SUMMARY"] as const;
export type AiFeature = (typeof AI_FEATURES)[number];

export const AI_USAGE_STATUSES = [
  "SUCCEEDED",
  "FAILED",
  "RATE_LIMITED",
  "CIRCUIT_OPEN",
] as const;
export type AiUsageStatus = (typeof AI_USAGE_STATUSES)[number];

export const EMAIL_DRAFT_INTENTS = [
  "FOLLOW_UP",
  "PROPOSAL_COVER",
  "MEETING_RECAP",
  "RE_ENGAGEMENT",
  "CUSTOM",
] as const;
export type EmailDraftIntent = (typeof EMAIL_DRAFT_INTENTS)[number];

export const EMAIL_DRAFT_TONES = ["PROFESSIONAL", "FRIENDLY", "CONCISE"] as const;
export type EmailDraftTone = (typeof EMAIL_DRAFT_TONES)[number];
