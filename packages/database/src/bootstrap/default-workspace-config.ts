import type {
  LeadScoringRuleType,
  RepVisibilityScope,
  SavedViewEntityType,
  WinLossType,
} from "@bizpilot/shared";

export interface DefaultOrganizationSettingsConfig {
  defaultCurrency: string;
  defaultTaxRate: string;
  timezone: string;
  defaultPhoneCountry: string;
  fiscalYearStartMonth: number;
  staleDealInactivityDays: number;
  staleDealStageDays: number;
  taskReminderLeadMinutes: number;
  renewalAlertLeadDaysJson: readonly number[];
  repVisibilityScope: RepVisibilityScope;
  leadScoreHotThreshold: number;
  leadScoreWarmThreshold: number;
  activityOutcomeTagsJson: readonly string[];
  rolePoliciesJson: {
    repMaxDiscountPercent: string;
    managerMaxDiscountPercent: string;
    repCanReopenClosedDeals: boolean;
  };
}

export interface DefaultPipelineStageConfig {
  name: string;
  slug: string;
  order: number;
  winProbability: string;
  color: string;
  isInitialQualified: boolean;
  isClosed: boolean;
  isWon: boolean;
  staleDaysOverride: number | null;
}

export interface DefaultWinLossReasonConfig {
  type: WinLossType;
  label: string;
  sortOrder: number;
}

export interface DefaultLeadScoringRuleConfig {
  name: string;
  ruleType: LeadScoringRuleType;
  conditionJson: Readonly<Record<string, unknown>>;
  points: number;
}

export const DEFAULT_ORGANIZATION_SETTINGS: DefaultOrganizationSettingsConfig = {
  defaultCurrency: "USD",
  defaultTaxRate: "0.00",
  timezone: "UTC",
  defaultPhoneCountry: "US",
  fiscalYearStartMonth: 1,
  staleDealInactivityDays: 7,
  staleDealStageDays: 14,
  taskReminderLeadMinutes: 15,
  renewalAlertLeadDaysJson: [30, 14, 7],
  repVisibilityScope: "OWN_ASSIGNED",
  leadScoreHotThreshold: 75,
  leadScoreWarmThreshold: 40,
  activityOutcomeTagsJson: [
    "Answered",
    "Voicemail",
    "No Answer",
    "Demo Completed",
    "Follow-Up Requested",
    "Proposal Sent",
  ],
  rolePoliciesJson: {
    repMaxDiscountPercent: "10.00",
    managerMaxDiscountPercent: "25.00",
    repCanReopenClosedDeals: false,
  },
};

export const DEFAULT_PIPELINE_STAGES: readonly DefaultPipelineStageConfig[] = [
  {
    name: "New",
    slug: "new",
    order: 1,
    winProbability: "10.00",
    color: "#64748B",
    isInitialQualified: false,
    isClosed: false,
    isWon: false,
    staleDaysOverride: null,
  },
  {
    name: "Contacted",
    slug: "contacted",
    order: 2,
    winProbability: "20.00",
    color: "#3B82F6",
    isInitialQualified: false,
    isClosed: false,
    isWon: false,
    staleDaysOverride: null,
  },
  {
    name: "Qualified",
    slug: "qualified",
    order: 3,
    winProbability: "40.00",
    color: "#8B5CF6",
    isInitialQualified: true,
    isClosed: false,
    isWon: false,
    staleDaysOverride: null,
  },
  {
    name: "Proposal",
    slug: "proposal",
    order: 4,
    winProbability: "60.00",
    color: "#F59E0B",
    isInitialQualified: false,
    isClosed: false,
    isWon: false,
    staleDaysOverride: null,
  },
  {
    name: "Negotiation",
    slug: "negotiation",
    order: 5,
    winProbability: "80.00",
    color: "#EC4899",
    isInitialQualified: false,
    isClosed: false,
    isWon: false,
    staleDaysOverride: null,
  },
  {
    name: "Closed Won",
    slug: "closed-won",
    order: 6,
    winProbability: "100.00",
    color: "#10B981",
    isInitialQualified: false,
    isClosed: true,
    isWon: true,
    staleDaysOverride: null,
  },
  {
    name: "Closed Lost",
    slug: "closed-lost",
    order: 7,
    winProbability: "0.00",
    color: "#EF4444",
    isInitialQualified: false,
    isClosed: true,
    isWon: false,
    staleDaysOverride: null,
  },
];

export const DEFAULT_WIN_LOSS_REASONS: readonly DefaultWinLossReasonConfig[] = [
  { type: "WON", label: "Best Pricing & Value", sortOrder: 1 },
  { type: "WON", label: "Strong Product Fit", sortOrder: 2 },
  { type: "WON", label: "Executive Relationship", sortOrder: 3 },
  { type: "WON", label: "Faster Delivery Timeline", sortOrder: 4 },
  { type: "LOST", label: "Budget Freeze", sortOrder: 1 },
  { type: "LOST", label: "Chose Competitor", sortOrder: 2 },
  { type: "LOST", label: "No Decision / Stalled", sortOrder: 3 },
  { type: "LOST", label: "Missing Capability", sortOrder: 4 },
];

export const DEFAULT_LEAD_SCORING_RULES: readonly DefaultLeadScoringRuleConfig[] = [
  {
    name: "Has Email Address",
    ruleType: "FIELD_PRESENT",
    conditionJson: { field: "email" },
    points: 15,
  },
  {
    name: "Has Phone Number",
    ruleType: "FIELD_PRESENT",
    conditionJson: { field: "phone" },
    points: 15,
  },
  {
    name: "Has Company Name",
    ruleType: "FIELD_PRESENT",
    conditionJson: { field: "companyName" },
    points: 10,
  },
  {
    name: "Referral Lead Source",
    ruleType: "SOURCE_EQUALS",
    conditionJson: { source: "REFERRAL" },
    points: 20,
  },
  {
    name: "Website Inbound Source",
    ruleType: "SOURCE_EQUALS",
    conditionJson: { source: "WEBSITE" },
    points: 15,
  },
  {
    name: "Active Conversation (2+ Activities)",
    ruleType: "ACTIVITY_COUNT_GTE",
    conditionJson: { minActivities: 2 },
    points: 20,
  },
  {
    name: "Opened or Clicked Sales Email",
    ruleType: "EMAIL_ENGAGED",
    conditionJson: { minEngagements: 1 },
    points: 20,
  },
  {
    name: "14-Day Inactivity Decay",
    ruleType: "INACTIVITY_PENALTY",
    conditionJson: { inactiveDays: 14 },
    points: -15,
  },
];

export interface DefaultSavedViewConfig {
  entityType: SavedViewEntityType;
  name: string;
  filtersJson: Readonly<Record<string, unknown>>;
  sortJson: Readonly<Record<string, unknown>>;
  columnsJson: readonly string[] | null;
}

export const DEFAULT_SAVED_VIEWS: readonly DefaultSavedViewConfig[] = [
  {
    entityType: "TASK",
    name: "My Overdue Tasks",
    filtersJson: { bucket: "OVERDUE", assignee: "ME" },
    sortJson: { field: "dueAt", direction: "asc" },
    columnsJson: ["title", "type", "priority", "dueAt", "linkedEntity"],
  },
  {
    entityType: "DEAL",
    name: "At Risk Deals",
    filtersJson: { isAtRisk: true, status: "OPEN" },
    sortJson: { field: "amount", direction: "desc" },
    columnsJson: ["title", "company", "stage", "amount", "owner", "atRiskReason"],
  },
  {
    entityType: "LEAD",
    name: "Hot Leads",
    filtersJson: { scoreTier: "HOT", statusNot: "CONVERTED" },
    sortJson: { field: "score", direction: "desc" },
    columnsJson: ["fullName", "companyName", "source", "score", "status", "owner"],
  },
  {
    entityType: "COMPANY",
    name: "Active Customers",
    filtersJson: { lifecycleStatus: "ACTIVE_CUSTOMER" },
    sortJson: { field: "name", direction: "asc" },
    columnsJson: ["name", "domain", "industry", "owner", "contractEndDate"],
  },
  {
    entityType: "CONTACT",
    name: "Recently Active Contacts",
    filtersJson: { hasRecentActivity: true },
    sortJson: { field: "lastActivityAt", direction: "desc" },
    columnsJson: ["fullName", "company", "email", "phone", "jobTitle", "lastActivityAt"],
  },
];
