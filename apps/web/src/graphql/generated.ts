import { gql } from '@apollo/client';
import * as Apollo from '@apollo/client';
export type Maybe<T> = T | null;
export type InputMaybe<T> = Maybe<T>;
export type Exact<T extends { [key: string]: unknown }> = { [K in keyof T]: T[K] };
export type MakeOptional<T, K extends keyof T> = Omit<T, K> & { [SubKey in K]?: Maybe<T[SubKey]> };
export type MakeMaybe<T, K extends keyof T> = Omit<T, K> & { [SubKey in K]: Maybe<T[SubKey]> };
export type MakeEmpty<T extends { [key: string]: unknown }, K extends keyof T> = { [_ in K]?: never };
export type Incremental<T> = T | { [P in keyof T]?: P extends ' $fragmentName' | '__typename' ? T[P] : never };
const defaultOptions = {} as const;
/** All built-in and custom scalars, mapped to their actual values */
export type Scalars = {
  ID: { input: string; output: string; }
  String: { input: string; output: string; }
  Boolean: { input: boolean; output: boolean; }
  Int: { input: number; output: number; }
  Float: { input: number; output: number; }
  /** A date string, such as 2007-12-03, compliant with the `full-date` format outlined in section 5.6 of the RFC 3339 profile of the ISO 8601 standard for representation of dates and times using the Gregorian calendar. */
  Date: { input: string; output: string; }
  /** A date-time string at UTC, such as 2007-12-03T10:15:30Z, compliant with the `date-time` format outlined in section 5.6 of the RFC 3339 profile of the ISO 8601 standard for representation of dates and times using the Gregorian calendar. */
  DateTime: { input: string; output: string; }
  /** Exact arbitrary-precision decimal serialized as a string */
  Decimal: { input: string; output: string; }
  /** The `JSONObject` scalar type represents JSON objects as specified by [ECMA-404](http://www.ecma-international.org/publications/files/ECMA-ST/ECMA-404.pdf). */
  JSONObject: { input: Record<string, unknown>; output: Record<string, unknown>; }
  /** A field whose value is a generic Universally Unique Identifier: https://en.wikipedia.org/wiki/Universally_unique_identifier. */
  UUID: { input: string; output: string; }
};

export type Activity = {
  __typename?: 'Activity';
  actor?: Maybe<User>;
  actorId: Scalars['UUID']['output'];
  author?: Maybe<User>;
  authorId?: Maybe<Scalars['UUID']['output']>;
  body?: Maybe<Scalars['String']['output']>;
  company?: Maybe<Company>;
  companyId?: Maybe<Scalars['UUID']['output']>;
  completedAt?: Maybe<Scalars['DateTime']['output']>;
  contact?: Maybe<Contact>;
  contactId?: Maybe<Scalars['UUID']['output']>;
  createdAt: Scalars['DateTime']['output'];
  deal?: Maybe<Deal>;
  dealId?: Maybe<Scalars['UUID']['output']>;
  deletedAt?: Maybe<Scalars['DateTime']['output']>;
  dueAt?: Maybe<Scalars['DateTime']['output']>;
  editedAt?: Maybe<Scalars['DateTime']['output']>;
  id: Scalars['UUID']['output'];
  lead?: Maybe<Lead>;
  leadId?: Maybe<Scalars['UUID']['output']>;
  metadataJson?: Maybe<Scalars['JSONObject']['output']>;
  occurredAt: Scalars['DateTime']['output'];
  organizationId: Scalars['UUID']['output'];
  outcome?: Maybe<Scalars['String']['output']>;
  subject: Scalars['String']['output'];
  type: ActivityType;
  updatedAt: Scalars['DateTime']['output'];
};

export enum ActivityEntityType {
  Company = 'COMPANY',
  Contact = 'CONTACT',
  Deal = 'DEAL',
  Lead = 'LEAD'
}

export type ActivityFilterInput = {
  actorId?: InputMaybe<Scalars['UUID']['input']>;
  companyId?: InputMaybe<Scalars['UUID']['input']>;
  contactId?: InputMaybe<Scalars['UUID']['input']>;
  dealId?: InputMaybe<Scalars['UUID']['input']>;
  leadId?: InputMaybe<Scalars['UUID']['input']>;
  type?: InputMaybe<ActivityType>;
};

export type ActivityPage = {
  __typename?: 'ActivityPage';
  items: Array<Activity>;
  page: Scalars['Int']['output'];
  pageInfo?: Maybe<CursorPageInfo>;
  pageSize: Scalars['Int']['output'];
  totalCount: Scalars['Int']['output'];
  totalPages: Scalars['Int']['output'];
};

export type ActivityTimelinePage = {
  __typename?: 'ActivityTimelinePage';
  items: Array<Activity>;
  pageInfo: CursorPageInfo;
  totalCount: Scalars['Int']['output'];
};

export enum ActivityType {
  Call = 'CALL',
  Email = 'EMAIL',
  EmailEngagement = 'EMAIL_ENGAGEMENT',
  Meeting = 'MEETING',
  Note = 'NOTE',
  QuotationEvent = 'QUOTATION_EVENT',
  StageChange = 'STAGE_CHANGE',
  System = 'SYSTEM',
  TaskCompleted = 'TASK_COMPLETED'
}

export type AiInteractionSummary = {
  __typename?: 'AiInteractionSummary';
  currentStatus: Scalars['String']['output'];
  keyNeedsAndObjections: Array<Scalars['String']['output']>;
  recommendedNextActions: Array<AiRecommendedAction>;
};

export type AiRecommendedAction = {
  __typename?: 'AiRecommendedAction';
  description: Scalars['String']['output'];
  priority: TaskPriority;
  suggestedDueInDays: Scalars['Int']['output'];
  taskType: TaskType;
  title: Scalars['String']['output'];
};

export enum AiSummaryEntityType {
  Contact = 'CONTACT',
  Deal = 'DEAL',
  Lead = 'LEAD'
}

export type AnalyticsKpis = {
  __typename?: 'AnalyticsKpis';
  avgDealSizeBase: Scalars['Decimal']['output'];
  dateFrom: Scalars['String']['output'];
  dateTo: Scalars['String']['output'];
  defaultCurrency: Scalars['String']['output'];
  excludedUnconvertedCount: Scalars['Int']['output'];
  lostDealsCount: Scalars['Int']['output'];
  openDealsCount: Scalars['Int']['output'];
  openPipelineBase: Scalars['Decimal']['output'];
  timezone: Scalars['String']['output'];
  weightedForecastBase: Scalars['Decimal']['output'];
  winRatePercent: Scalars['Decimal']['output'];
  wonDealsCount: Scalars['Int']['output'];
  wonRevenueBase: Scalars['Decimal']['output'];
};

export type Attachment = {
  __typename?: 'Attachment';
  activityId?: Maybe<Scalars['UUID']['output']>;
  companyId?: Maybe<Scalars['UUID']['output']>;
  contactId?: Maybe<Scalars['UUID']['output']>;
  createdAt: Scalars['DateTime']['output'];
  dealId?: Maybe<Scalars['UUID']['output']>;
  deletedAt?: Maybe<Scalars['DateTime']['output']>;
  id: Scalars['UUID']['output'];
  leadId?: Maybe<Scalars['UUID']['output']>;
  mimeType: Scalars['String']['output'];
  organizationId: Scalars['UUID']['output'];
  originalFilename: Scalars['String']['output'];
  sizeBytes: Scalars['Int']['output'];
  uploadedBy?: Maybe<User>;
  uploadedById: Scalars['UUID']['output'];
};

export type AuditLog = {
  __typename?: 'AuditLog';
  action: Scalars['String']['output'];
  actor?: Maybe<User>;
  actorId?: Maybe<Scalars['UUID']['output']>;
  actorRole?: Maybe<UserRole>;
  afterJson?: Maybe<Scalars['JSONObject']['output']>;
  beforeJson?: Maybe<Scalars['JSONObject']['output']>;
  changedFieldsJson: Array<Scalars['String']['output']>;
  createdAt: Scalars['DateTime']['output'];
  entityId: Scalars['String']['output'];
  entityType: Scalars['String']['output'];
  id: Scalars['UUID']['output'];
  ipAddress?: Maybe<Scalars['String']['output']>;
  organizationId: Scalars['UUID']['output'];
  requestId?: Maybe<Scalars['String']['output']>;
  userAgent?: Maybe<Scalars['String']['output']>;
};

export type AuditLogPage = {
  __typename?: 'AuditLogPage';
  items: Array<AuditLog>;
  page: Scalars['Int']['output'];
  pageSize: Scalars['Int']['output'];
  totalCount: Scalars['Int']['output'];
  totalPages: Scalars['Int']['output'];
};

export type AuditLogsFilterInput = {
  action?: InputMaybe<Scalars['String']['input']>;
  actorId?: InputMaybe<Scalars['UUID']['input']>;
  entityId?: InputMaybe<Scalars['String']['input']>;
  entityType?: InputMaybe<Scalars['String']['input']>;
  fromDate?: InputMaybe<Scalars['DateTime']['input']>;
  toDate?: InputMaybe<Scalars['DateTime']['input']>;
};

export type BulkAssignLeadsInput = {
  leadIds: Array<Scalars['UUID']['input']>;
  ownerId: Scalars['UUID']['input'];
};

export type BulkLeadItemResult = {
  __typename?: 'BulkLeadItemResult';
  error?: Maybe<Scalars['String']['output']>;
  leadId: Scalars['UUID']['output'];
  success: Scalars['Boolean']['output'];
};

export type BulkLeadOperationResult = {
  __typename?: 'BulkLeadOperationResult';
  failed: Scalars['Int']['output'];
  items: Array<BulkLeadItemResult>;
  succeeded: Scalars['Int']['output'];
  total: Scalars['Int']['output'];
};

export type BulkSoftDeleteLeadsInput = {
  leadIds: Array<Scalars['UUID']['input']>;
};

export type BulkTagLeadsInput = {
  leadIds: Array<Scalars['UUID']['input']>;
  mode?: InputMaybe<BulkTagMode>;
  tags: Array<Scalars['String']['input']>;
};

export enum BulkTagMode {
  Add = 'ADD',
  Remove = 'REMOVE'
}

export type CatalogItem = {
  __typename?: 'CatalogItem';
  category?: Maybe<Scalars['String']['output']>;
  createdAt: Scalars['DateTime']['output'];
  currency: Scalars['String']['output'];
  defaultTaxRate: Scalars['Decimal']['output'];
  deletedAt?: Maybe<Scalars['DateTime']['output']>;
  description?: Maybe<Scalars['String']['output']>;
  id: Scalars['UUID']['output'];
  isActive: Scalars['Boolean']['output'];
  maxDiscountPercent: Scalars['Decimal']['output'];
  name: Scalars['String']['output'];
  organizationId: Scalars['UUID']['output'];
  sku: Scalars['String']['output'];
  unit: Scalars['String']['output'];
  unitPrice: Scalars['Decimal']['output'];
  updatedAt: Scalars['DateTime']['output'];
  version: Scalars['Int']['output'];
};

export type CatalogItemFilterInput = {
  category?: InputMaybe<Scalars['String']['input']>;
  isActive?: InputMaybe<Scalars['Boolean']['input']>;
  search?: InputMaybe<Scalars['String']['input']>;
};

export type CatalogItemPage = {
  __typename?: 'CatalogItemPage';
  items: Array<CatalogItem>;
  page: Scalars['Int']['output'];
  pageSize: Scalars['Int']['output'];
  totalCount: Scalars['Int']['output'];
  totalPages: Scalars['Int']['output'];
};

export type Company = {
  __typename?: 'Company';
  address?: Maybe<Scalars['String']['output']>;
  contacts: Array<Contact>;
  contractEndDate?: Maybe<Scalars['Date']['output']>;
  contractStartDate?: Maybe<Scalars['Date']['output']>;
  createdAt: Scalars['DateTime']['output'];
  deals: Array<Deal>;
  deletedAt?: Maybe<Scalars['DateTime']['output']>;
  expectedRenewalAmount?: Maybe<Scalars['Decimal']['output']>;
  id: Scalars['UUID']['output'];
  industry?: Maybe<Scalars['String']['output']>;
  lifecycleStatus: CompanyLifecycleStatus;
  name: Scalars['String']['output'];
  normalizedPhone?: Maybe<Scalars['String']['output']>;
  notes?: Maybe<Scalars['String']['output']>;
  organizationId: Scalars['UUID']['output'];
  owner?: Maybe<User>;
  ownerId?: Maybe<Scalars['UUID']['output']>;
  phone?: Maybe<Scalars['String']['output']>;
  renewalAlertTierSent?: Maybe<Scalars['String']['output']>;
  updatedAt: Scalars['DateTime']['output'];
  version: Scalars['Int']['output'];
  website?: Maybe<Scalars['String']['output']>;
};

export type Company360 = {
  __typename?: 'Company360';
  attachments: Array<Attachment>;
  company: Company;
  contacts: Array<Contact>;
  deals: Array<Deal>;
  openTasksCount: Scalars['Int']['output'];
  timeline: ActivityTimelinePage;
};

export type CompanyFilterInput = {
  ownerId?: InputMaybe<Scalars['UUID']['input']>;
  search?: InputMaybe<Scalars['String']['input']>;
};

export enum CompanyLifecycleStatus {
  ActiveCustomer = 'ACTIVE_CUSTOMER',
  Churned = 'CHURNED',
  Inactive = 'INACTIVE',
  Prospect = 'PROSPECT'
}

export type CompanyPage = {
  __typename?: 'CompanyPage';
  items: Array<Company>;
  page: Scalars['Int']['output'];
  pageSize: Scalars['Int']['output'];
  totalCount: Scalars['Int']['output'];
  totalPages: Scalars['Int']['output'];
};

export type Contact = {
  __typename?: 'Contact';
  company?: Maybe<Company>;
  companyId?: Maybe<Scalars['UUID']['output']>;
  createdAt: Scalars['DateTime']['output'];
  deals: Array<Deal>;
  deletedAt?: Maybe<Scalars['DateTime']['output']>;
  email?: Maybe<Scalars['String']['output']>;
  firstName: Scalars['String']['output'];
  id: Scalars['UUID']['output'];
  jobTitle?: Maybe<Scalars['String']['output']>;
  lastName: Scalars['String']['output'];
  normalizedEmail?: Maybe<Scalars['String']['output']>;
  normalizedPhone?: Maybe<Scalars['String']['output']>;
  organizationId: Scalars['UUID']['output'];
  owner?: Maybe<User>;
  ownerId?: Maybe<Scalars['UUID']['output']>;
  phone?: Maybe<Scalars['String']['output']>;
  updatedAt: Scalars['DateTime']['output'];
  version: Scalars['Int']['output'];
};

export type Contact360 = {
  __typename?: 'Contact360';
  attachments: Array<Attachment>;
  company?: Maybe<Company>;
  contact: Contact;
  deals: Array<Deal>;
  openTasksCount: Scalars['Int']['output'];
  timeline: ActivityTimelinePage;
};

export type ContactCompanyLinkInput = {
  companyId?: InputMaybe<Scalars['UUID']['input']>;
  version: Scalars['Int']['input'];
};

export type ContactFilterInput = {
  companyId?: InputMaybe<Scalars['UUID']['input']>;
  ownerId?: InputMaybe<Scalars['UUID']['input']>;
  search?: InputMaybe<Scalars['String']['input']>;
};

export type ContactPage = {
  __typename?: 'ContactPage';
  items: Array<Contact>;
  page: Scalars['Int']['output'];
  pageSize: Scalars['Int']['output'];
  totalCount: Scalars['Int']['output'];
  totalPages: Scalars['Int']['output'];
};

export type ConvertLeadToDealInput = {
  currency?: InputMaybe<Scalars['String']['input']>;
  existingCompanyId?: InputMaybe<Scalars['UUID']['input']>;
  existingContactId?: InputMaybe<Scalars['UUID']['input']>;
  expectedCloseDate?: InputMaybe<Scalars['DateTime']['input']>;
  ownerId?: InputMaybe<Scalars['UUID']['input']>;
  stageId?: InputMaybe<Scalars['UUID']['input']>;
  title?: InputMaybe<Scalars['String']['input']>;
  value?: InputMaybe<Scalars['Decimal']['input']>;
  version?: InputMaybe<Scalars['Int']['input']>;
};

export type CreateActivityInput = {
  body?: InputMaybe<Scalars['String']['input']>;
  companyId?: InputMaybe<Scalars['UUID']['input']>;
  completedAt?: InputMaybe<Scalars['DateTime']['input']>;
  contactId?: InputMaybe<Scalars['UUID']['input']>;
  dealId?: InputMaybe<Scalars['UUID']['input']>;
  dueAt?: InputMaybe<Scalars['DateTime']['input']>;
  leadId?: InputMaybe<Scalars['UUID']['input']>;
  occurredAt?: InputMaybe<Scalars['DateTime']['input']>;
  subject: Scalars['String']['input'];
  type: ActivityType;
};

export type CreateCatalogItemInput = {
  category?: InputMaybe<Scalars['String']['input']>;
  currency?: InputMaybe<Scalars['String']['input']>;
  defaultTaxRate?: InputMaybe<Scalars['Decimal']['input']>;
  description?: InputMaybe<Scalars['String']['input']>;
  isActive?: InputMaybe<Scalars['Boolean']['input']>;
  maxDiscountPercent?: InputMaybe<Scalars['Decimal']['input']>;
  name: Scalars['String']['input'];
  sku: Scalars['String']['input'];
  unit: Scalars['String']['input'];
  unitPrice: Scalars['Decimal']['input'];
};

export type CreateCompanyInput = {
  address?: InputMaybe<Scalars['String']['input']>;
  industry?: InputMaybe<Scalars['String']['input']>;
  name: Scalars['String']['input'];
  notes?: InputMaybe<Scalars['String']['input']>;
  ownerId?: InputMaybe<Scalars['UUID']['input']>;
  phone?: InputMaybe<Scalars['String']['input']>;
  website?: InputMaybe<Scalars['String']['input']>;
};

export type CreateContactInput = {
  companyId?: InputMaybe<Scalars['UUID']['input']>;
  email?: InputMaybe<Scalars['String']['input']>;
  firstName: Scalars['String']['input'];
  jobTitle?: InputMaybe<Scalars['String']['input']>;
  lastName: Scalars['String']['input'];
  ownerId?: InputMaybe<Scalars['UUID']['input']>;
  phone?: InputMaybe<Scalars['String']['input']>;
};

export type CreateDealInput = {
  companyId?: InputMaybe<Scalars['UUID']['input']>;
  contactId?: InputMaybe<Scalars['UUID']['input']>;
  currency?: InputMaybe<Scalars['String']['input']>;
  expectedCloseDate?: InputMaybe<Scalars['DateTime']['input']>;
  ownerId?: InputMaybe<Scalars['UUID']['input']>;
  stageId: Scalars['UUID']['input'];
  status?: InputMaybe<DealStatus>;
  title: Scalars['String']['input'];
  value: Scalars['Decimal']['input'];
};

export type CreateEmailTemplateInput = {
  bodyHtmlTemplate: Scalars['String']['input'];
  category?: InputMaybe<Scalars['String']['input']>;
  isShared?: InputMaybe<Scalars['Boolean']['input']>;
  name: Scalars['String']['input'];
  subjectTemplate: Scalars['String']['input'];
};

export type CreateLeadInput = {
  autoAssign?: InputMaybe<Scalars['Boolean']['input']>;
  companyName?: InputMaybe<Scalars['String']['input']>;
  customSourceLabel?: InputMaybe<Scalars['String']['input']>;
  dedupPolicy?: InputMaybe<LeadDedupPolicy>;
  email?: InputMaybe<Scalars['String']['input']>;
  estimatedValue?: InputMaybe<Scalars['Decimal']['input']>;
  firstName: Scalars['String']['input'];
  jobTitle?: InputMaybe<Scalars['String']['input']>;
  lastName: Scalars['String']['input'];
  notes?: InputMaybe<Scalars['String']['input']>;
  notesSummary?: InputMaybe<Scalars['String']['input']>;
  ownerId?: InputMaybe<Scalars['UUID']['input']>;
  phone?: InputMaybe<Scalars['String']['input']>;
  routingRuleId?: InputMaybe<Scalars['UUID']['input']>;
  score?: InputMaybe<Scalars['Int']['input']>;
  source: LeadSource;
  status: LeadStatus;
  tags?: InputMaybe<Array<Scalars['String']['input']>>;
};

export type CreatePipelineStageInput = {
  color: Scalars['String']['input'];
  isClosed?: InputMaybe<Scalars['Boolean']['input']>;
  isInitialQualified?: InputMaybe<Scalars['Boolean']['input']>;
  isWon?: InputMaybe<Scalars['Boolean']['input']>;
  name: Scalars['String']['input'];
  slug?: InputMaybe<Scalars['String']['input']>;
  staleDaysOverride?: InputMaybe<Scalars['Int']['input']>;
  winProbability: Scalars['Decimal']['input'];
};

export type CreateQuotationInput = {
  companyId?: InputMaybe<Scalars['UUID']['input']>;
  contactId?: InputMaybe<Scalars['UUID']['input']>;
  currency?: InputMaybe<Scalars['String']['input']>;
  dealId: Scalars['UUID']['input'];
  lineItems: Array<QuotationLineItemInput>;
  notes?: InputMaybe<Scalars['String']['input']>;
  overrideReason?: InputMaybe<Scalars['String']['input']>;
  paymentTerms?: InputMaybe<Scalars['String']['input']>;
  syncDealAmount?: InputMaybe<Scalars['Boolean']['input']>;
  validUntil?: InputMaybe<Scalars['Date']['input']>;
};

export type CreateRenewalDealInput = {
  companyId: Scalars['UUID']['input'];
  contactId?: InputMaybe<Scalars['UUID']['input']>;
  currency?: InputMaybe<Scalars['String']['input']>;
  expectedCloseDate?: InputMaybe<Scalars['Date']['input']>;
  notes?: InputMaybe<Scalars['String']['input']>;
  ownerId?: InputMaybe<Scalars['UUID']['input']>;
  sourceDealId?: InputMaybe<Scalars['UUID']['input']>;
  stageId?: InputMaybe<Scalars['UUID']['input']>;
  title: Scalars['String']['input'];
  value: Scalars['Decimal']['input'];
};

export type CreateSavedViewInput = {
  columnsJson?: InputMaybe<Array<Scalars['String']['input']>>;
  entityType: SavedViewEntityType;
  filtersJson: Scalars['JSONObject']['input'];
  isShared?: InputMaybe<Scalars['Boolean']['input']>;
  name: Scalars['String']['input'];
  sortJson: Scalars['JSONObject']['input'];
};

export type CreateTaskFromAiActionInput = {
  description?: InputMaybe<Scalars['String']['input']>;
  dueAt?: InputMaybe<Scalars['DateTime']['input']>;
  entityId: Scalars['UUID']['input'];
  entityType: AiSummaryEntityType;
  priority?: InputMaybe<TaskPriority>;
  suggestedDueInDays?: InputMaybe<Scalars['Int']['input']>;
  title: Scalars['String']['input'];
  type?: InputMaybe<TaskType>;
};

export type CreateTaskInput = {
  assigneeId?: InputMaybe<Scalars['UUID']['input']>;
  companyId?: InputMaybe<Scalars['UUID']['input']>;
  contactId?: InputMaybe<Scalars['UUID']['input']>;
  dealId?: InputMaybe<Scalars['UUID']['input']>;
  description?: InputMaybe<Scalars['String']['input']>;
  dueAt: Scalars['DateTime']['input'];
  leadId?: InputMaybe<Scalars['UUID']['input']>;
  priority?: InputMaybe<TaskPriority>;
  reminderMinutesBefore?: InputMaybe<Scalars['Int']['input']>;
  title: Scalars['String']['input'];
  type: TaskType;
};

export type CreateWebLeadFormInput = {
  allowedOriginsJson?: InputMaybe<Array<Scalars['String']['input']>>;
  autoAssign?: InputMaybe<Scalars['Boolean']['input']>;
  defaultSource?: InputMaybe<LeadSource>;
  duplicatePolicy?: InputMaybe<DuplicatePolicy>;
  fieldsSchemaJson: Array<WebFormFieldConfigInput>;
  honeypotFieldName?: InputMaybe<Scalars['String']['input']>;
  isActive?: InputMaybe<Scalars['Boolean']['input']>;
  name: Scalars['String']['input'];
  routingRuleId?: InputMaybe<Scalars['UUID']['input']>;
  stylingJson?: InputMaybe<WebFormStylingConfigInput>;
};

export type CrossEntityLeadDuplicateMatch = {
  __typename?: 'CrossEntityLeadDuplicateMatch';
  createdAt: Scalars['DateTime']['output'];
  entityId: Scalars['UUID']['output'];
  entityType: Scalars['String']['output'];
  matchType: LeadDuplicateMatchType;
  matchedNormalizedEmail?: Maybe<Scalars['String']['output']>;
  matchedNormalizedPhone?: Maybe<Scalars['String']['output']>;
};

export type CsvImportJob = {
  __typename?: 'CsvImportJob';
  createdById?: Maybe<Scalars['UUID']['output']>;
  createdRows: Scalars['Int']['output'];
  errorMessage?: Maybe<Scalars['String']['output']>;
  errorReportStorageKey?: Maybe<Scalars['String']['output']>;
  failedRows: Scalars['Int']['output'];
  id: Scalars['UUID']['output'];
  mergedRows: Scalars['Int']['output'];
  organizationId: Scalars['UUID']['output'];
  originalFilename: Scalars['String']['output'];
  page: Scalars['Int']['output'];
  pageSize: Scalars['Int']['output'];
  processedRows: Scalars['Int']['output'];
  rows: Array<CsvImportRow>;
  skippedRows: Scalars['Int']['output'];
  status: CsvImportJobStatus;
  totalPages: Scalars['Int']['output'];
  totalRowCount: Scalars['Int']['output'];
  totalRows: Scalars['Int']['output'];
};

export enum CsvImportJobStatus {
  Committing = 'COMMITTING',
  Completed = 'COMPLETED',
  Failed = 'FAILED',
  Parsing = 'PARSING',
  Ready = 'READY',
  Uploaded = 'UPLOADED'
}

export enum CsvImportMatchType {
  Email = 'EMAIL',
  EmailAndPhone = 'EMAIL_AND_PHONE',
  None = 'NONE',
  Phone = 'PHONE'
}

export enum CsvImportResolution {
  Insert = 'INSERT',
  Merge = 'MERGE',
  Skip = 'SKIP'
}

export type CsvImportRow = {
  __typename?: 'CsvImportRow';
  errorMessage?: Maybe<Scalars['String']['output']>;
  id: Scalars['UUID']['output'];
  matchType: CsvImportMatchType;
  matchedContactId?: Maybe<Scalars['UUID']['output']>;
  matchedLeadId?: Maybe<Scalars['UUID']['output']>;
  resolution?: Maybe<CsvImportResolution>;
  rowNumber: Scalars['Int']['output'];
  status: CsvImportRowStatus;
};

export enum CsvImportRowStatus {
  Failed = 'FAILED',
  Inserted = 'INSERTED',
  Invalid = 'INVALID',
  Merged = 'MERGED',
  Pending = 'PENDING',
  Ready = 'READY',
  Skipped = 'SKIPPED'
}

export type CursorPageInfo = {
  __typename?: 'CursorPageInfo';
  endCursor?: Maybe<Scalars['String']['output']>;
  hasNextPage: Scalars['Boolean']['output'];
};

export type CycleVelocity = {
  __typename?: 'CycleVelocity';
  meanDays: Scalars['Decimal']['output'];
  medianDays: Scalars['Decimal']['output'];
  sampleSize: Scalars['Int']['output'];
};

export type DeactivateStageResult = {
  __typename?: 'DeactivateStageResult';
  migratedDealCount: Scalars['Int']['output'];
  stage: PipelineStage;
};

export type DeactivateUserResult = {
  __typename?: 'DeactivateUserResult';
  reassignedCount: Scalars['Int']['output'];
  user: User;
};

export type Deal = {
  __typename?: 'Deal';
  amount?: Maybe<Scalars['Decimal']['output']>;
  atRiskReason?: Maybe<Scalars['String']['output']>;
  attachments: Array<Attachment>;
  baseAmount?: Maybe<Scalars['Decimal']['output']>;
  closedAt?: Maybe<Scalars['DateTime']['output']>;
  company?: Maybe<Company>;
  companyId?: Maybe<Scalars['UUID']['output']>;
  contact?: Maybe<Contact>;
  contactId?: Maybe<Scalars['UUID']['output']>;
  createdAt: Scalars['DateTime']['output'];
  currency: Scalars['String']['output'];
  deletedAt?: Maybe<Scalars['DateTime']['output']>;
  exchangeRateToBase?: Maybe<Scalars['Decimal']['output']>;
  expectedCloseDate?: Maybe<Scalars['DateTime']['output']>;
  id: Scalars['UUID']['output'];
  isAtRisk: Scalars['Boolean']['output'];
  lastActivityAt?: Maybe<Scalars['DateTime']['output']>;
  organizationId: Scalars['UUID']['output'];
  owner?: Maybe<User>;
  ownerId?: Maybe<Scalars['UUID']['output']>;
  position?: Maybe<Scalars['Decimal']['output']>;
  sourceDealId?: Maybe<Scalars['UUID']['output']>;
  stage?: Maybe<PipelineStage>;
  stageEnteredAt?: Maybe<Scalars['DateTime']['output']>;
  stageHistory: Array<DealStageHistory>;
  stageId: Scalars['UUID']['output'];
  status: DealStatus;
  timeline: ActivityTimelinePage;
  title: Scalars['String']['output'];
  updatedAt: Scalars['DateTime']['output'];
  value: Scalars['Decimal']['output'];
  version: Scalars['Int']['output'];
  winLossNote?: Maybe<Scalars['String']['output']>;
  winLossReason?: Maybe<WinLossReason>;
  winLossReasonId?: Maybe<Scalars['UUID']['output']>;
};

export type DealFilterInput = {
  companyId?: InputMaybe<Scalars['UUID']['input']>;
  contactId?: InputMaybe<Scalars['UUID']['input']>;
  ownerId?: InputMaybe<Scalars['UUID']['input']>;
  search?: InputMaybe<Scalars['String']['input']>;
  stageId?: InputMaybe<Scalars['UUID']['input']>;
  status?: InputMaybe<DealStatus>;
};

export type DealPage = {
  __typename?: 'DealPage';
  items: Array<Deal>;
  page: Scalars['Int']['output'];
  pageSize: Scalars['Int']['output'];
  totalCount: Scalars['Int']['output'];
  totalPages: Scalars['Int']['output'];
};

export type DealStageHistory = {
  __typename?: 'DealStageHistory';
  dealId: Scalars['UUID']['output'];
  durationInPreviousStageSeconds?: Maybe<Scalars['Int']['output']>;
  fromStage?: Maybe<PipelineStage>;
  fromStageId?: Maybe<Scalars['UUID']['output']>;
  id: Scalars['UUID']['output'];
  movedAt: Scalars['DateTime']['output'];
  movedBy?: Maybe<User>;
  movedById?: Maybe<Scalars['UUID']['output']>;
  note?: Maybe<Scalars['String']['output']>;
  organizationId: Scalars['UUID']['output'];
  toStage?: Maybe<PipelineStage>;
  toStageId: Scalars['UUID']['output'];
};

export enum DealStatus {
  Lost = 'LOST',
  Open = 'OPEN',
  Won = 'WON'
}

export type DeleteSavedViewResult = {
  __typename?: 'DeleteSavedViewResult';
  deleted: Scalars['Boolean']['output'];
  id: Scalars['UUID']['output'];
};

export type DraftSalesEmailInput = {
  additionalNotes?: InputMaybe<Scalars['String']['input']>;
  customIntent?: InputMaybe<Scalars['String']['input']>;
  entityId: Scalars['UUID']['input'];
  entityType: AiSummaryEntityType;
  intent: EmailDraftIntent;
  tone?: InputMaybe<EmailDraftTone>;
};

export type DraftSalesEmailResult = {
  __typename?: 'DraftSalesEmailResult';
  bodyHtml: Scalars['String']['output'];
  bodyText: Scalars['String']['output'];
  model: Scalars['String']['output'];
  provider: Scalars['String']['output'];
  subject: Scalars['String']['output'];
  suggestedToEmail?: Maybe<Scalars['String']['output']>;
};

export enum DuplicatePolicy {
  AttachNoteAndNotify = 'ATTACH_NOTE_AND_NOTIFY',
  CreateNewLead = 'CREATE_NEW_LEAD'
}

export enum EmailDraftIntent {
  Custom = 'CUSTOM',
  FollowUp = 'FOLLOW_UP',
  MeetingRecap = 'MEETING_RECAP',
  ProposalCover = 'PROPOSAL_COVER',
  ReEngagement = 'RE_ENGAGEMENT'
}

export enum EmailDraftTone {
  Concise = 'CONCISE',
  Friendly = 'FRIENDLY',
  Professional = 'PROFESSIONAL'
}

export type EmailMessageSummary = {
  __typename?: 'EmailMessageSummary';
  clickCount: Scalars['Int']['output'];
  contactId?: Maybe<Scalars['UUID']['output']>;
  dealId?: Maybe<Scalars['UUID']['output']>;
  firstClickedAt?: Maybe<Scalars['DateTime']['output']>;
  firstOpenedAt?: Maybe<Scalars['DateTime']['output']>;
  id: Scalars['UUID']['output'];
  lastOpenedAt?: Maybe<Scalars['DateTime']['output']>;
  leadId?: Maybe<Scalars['UUID']['output']>;
  openCount: Scalars['Int']['output'];
  quotationId?: Maybe<Scalars['UUID']['output']>;
  sentAt: Scalars['DateTime']['output'];
  subject: Scalars['String']['output'];
  templateId?: Maybe<Scalars['UUID']['output']>;
  toEmail: Scalars['String']['output'];
};

export type EmailTemplate = {
  __typename?: 'EmailTemplate';
  bodyHtmlTemplate: Scalars['String']['output'];
  category: Scalars['String']['output'];
  createdAt: Scalars['DateTime']['output'];
  createdById: Scalars['UUID']['output'];
  deletedAt?: Maybe<Scalars['DateTime']['output']>;
  deletedById?: Maybe<Scalars['UUID']['output']>;
  id: Scalars['UUID']['output'];
  isShared: Scalars['Boolean']['output'];
  name: Scalars['String']['output'];
  organizationId: Scalars['UUID']['output'];
  subjectTemplate: Scalars['String']['output'];
  updatedAt: Scalars['DateTime']['output'];
};

export type FunnelConversion = {
  __typename?: 'FunnelConversion';
  color: Scalars['String']['output'];
  conversionRatePercent: Scalars['Decimal']['output'];
  enteredDealCount: Scalars['Int']['output'];
  nextStageId?: Maybe<Scalars['UUID']['output']>;
  nextStageName?: Maybe<Scalars['String']['output']>;
  order: Scalars['Int']['output'];
  progressedDealCount: Scalars['Int']['output'];
  stageId: Scalars['UUID']['output'];
  stageName: Scalars['String']['output'];
};

export type GlobalSearchItem = {
  __typename?: 'GlobalSearchItem';
  entityType: SearchEntityType;
  href: Scalars['String']['output'];
  id: Scalars['UUID']['output'];
  score: Scalars['Float']['output'];
  subtitle?: Maybe<Scalars['String']['output']>;
  title: Scalars['String']['output'];
};

export type GlobalSearchResult = {
  __typename?: 'GlobalSearchResult';
  companies: Array<GlobalSearchItem>;
  contacts: Array<GlobalSearchItem>;
  deals: Array<GlobalSearchItem>;
  leads: Array<GlobalSearchItem>;
  query: Scalars['String']['output'];
};

export type Invitation = {
  __typename?: 'Invitation';
  acceptedAt?: Maybe<Scalars['DateTime']['output']>;
  createdAt: Scalars['DateTime']['output'];
  email: Scalars['String']['output'];
  emailError?: Maybe<Scalars['String']['output']>;
  emailSent?: Maybe<Scalars['Boolean']['output']>;
  expiresAt: Scalars['DateTime']['output'];
  id: Scalars['UUID']['output'];
  inviteUrl?: Maybe<Scalars['String']['output']>;
  invitedBy?: Maybe<User>;
  invitedById: Scalars['UUID']['output'];
  organizationId: Scalars['UUID']['output'];
  revokedAt?: Maybe<Scalars['DateTime']['output']>;
  role: UserRole;
};

export type InviteUserInput = {
  email: Scalars['String']['input'];
  role: UserRole;
};

export type Lead = {
  __typename?: 'Lead';
  companyName?: Maybe<Scalars['String']['output']>;
  convertedAt?: Maybe<Scalars['DateTime']['output']>;
  convertedCompany?: Maybe<Company>;
  convertedCompanyId?: Maybe<Scalars['UUID']['output']>;
  convertedContact?: Maybe<Contact>;
  convertedContactId?: Maybe<Scalars['UUID']['output']>;
  convertedDeal?: Maybe<Deal>;
  convertedDealId?: Maybe<Scalars['UUID']['output']>;
  createdAt: Scalars['DateTime']['output'];
  customSourceLabel?: Maybe<Scalars['String']['output']>;
  deletedAt?: Maybe<Scalars['DateTime']['output']>;
  email?: Maybe<Scalars['String']['output']>;
  estimatedValue?: Maybe<Scalars['Decimal']['output']>;
  firstName: Scalars['String']['output'];
  fullName?: Maybe<Scalars['String']['output']>;
  id: Scalars['UUID']['output'];
  jobTitle?: Maybe<Scalars['String']['output']>;
  lastName: Scalars['String']['output'];
  normalizedEmail?: Maybe<Scalars['String']['output']>;
  normalizedPhone?: Maybe<Scalars['String']['output']>;
  notes?: Maybe<Scalars['String']['output']>;
  notesSummary?: Maybe<Scalars['String']['output']>;
  organizationId: Scalars['UUID']['output'];
  owner?: Maybe<User>;
  ownerId?: Maybe<Scalars['UUID']['output']>;
  ownershipHistory: Array<LeadOwnershipHistory>;
  phone?: Maybe<Scalars['String']['output']>;
  score: Scalars['Int']['output'];
  scoreBreakdownJson?: Maybe<Scalars['JSONObject']['output']>;
  scoreTier: LeadScoreTier;
  source: LeadSource;
  status: LeadStatus;
  tags: Array<Scalars['String']['output']>;
  updatedAt: Scalars['DateTime']['output'];
  version: Scalars['Int']['output'];
};

export enum LeadAssignmentMode {
  Import = 'IMPORT',
  Manual = 'MANUAL',
  ReassignOnDeactivate = 'REASSIGN_ON_DEACTIVATE',
  RoundRobin = 'ROUND_ROBIN',
  WorkloadBalance = 'WORKLOAD_BALANCE'
}

export type LeadConversionResult = {
  __typename?: 'LeadConversionResult';
  companyId?: Maybe<Scalars['UUID']['output']>;
  contactId?: Maybe<Scalars['UUID']['output']>;
  deal: Deal;
  lead: Lead;
};

export type LeadCreateResult = {
  __typename?: 'LeadCreateResult';
  dedupAction: LeadDedupAction;
  duplicateMatch?: Maybe<LeadDuplicateMatch>;
  lead: Lead;
  matchedLeadId?: Maybe<Scalars['UUID']['output']>;
};

export enum LeadDedupAction {
  Created = 'CREATED',
  Merged = 'MERGED',
  Skipped = 'SKIPPED'
}

export enum LeadDedupPolicy {
  Error = 'ERROR',
  Merge = 'MERGE',
  Skip = 'SKIP'
}

export type LeadDuplicateMatch = {
  __typename?: 'LeadDuplicateMatch';
  leadId: Scalars['UUID']['output'];
  matchType: LeadDuplicateMatchType;
  matchedNormalizedEmail?: Maybe<Scalars['String']['output']>;
  matchedNormalizedPhone?: Maybe<Scalars['String']['output']>;
};

export enum LeadDuplicateMatchType {
  Email = 'EMAIL',
  EmailAndPhone = 'EMAIL_AND_PHONE',
  Phone = 'PHONE'
}

export type LeadFilterInput = {
  createdAfter?: InputMaybe<Scalars['DateTime']['input']>;
  createdBefore?: InputMaybe<Scalars['DateTime']['input']>;
  maxScore?: InputMaybe<Scalars['Int']['input']>;
  minScore?: InputMaybe<Scalars['Int']['input']>;
  ownerId?: InputMaybe<Scalars['UUID']['input']>;
  search?: InputMaybe<Scalars['String']['input']>;
  sortBy?: InputMaybe<Scalars['String']['input']>;
  sortDirection?: InputMaybe<Scalars['String']['input']>;
  source?: InputMaybe<LeadSource>;
  status?: InputMaybe<LeadStatus>;
  updatedAfter?: InputMaybe<Scalars['DateTime']['input']>;
  updatedBefore?: InputMaybe<Scalars['DateTime']['input']>;
};

export type LeadOwnershipHistory = {
  __typename?: 'LeadOwnershipHistory';
  assignmentMode: LeadAssignmentMode;
  changedAt: Scalars['DateTime']['output'];
  changedBy?: Maybe<User>;
  changedById?: Maybe<Scalars['UUID']['output']>;
  id: Scalars['UUID']['output'];
  leadId: Scalars['UUID']['output'];
  newOwner?: Maybe<User>;
  newOwnerId?: Maybe<Scalars['UUID']['output']>;
  previousOwner?: Maybe<User>;
  previousOwnerId?: Maybe<Scalars['UUID']['output']>;
  reason?: Maybe<Scalars['String']['output']>;
};

export type LeadPage = {
  __typename?: 'LeadPage';
  items: Array<Lead>;
  page: Scalars['Int']['output'];
  pageSize: Scalars['Int']['output'];
  totalCount: Scalars['Int']['output'];
  totalPages: Scalars['Int']['output'];
};

export enum LeadScoreTier {
  Cold = 'COLD',
  Hot = 'HOT',
  Warm = 'WARM'
}

export type LeadScoringRule = {
  __typename?: 'LeadScoringRule';
  conditionJson: Scalars['JSONObject']['output'];
  createdAt: Scalars['DateTime']['output'];
  id: Scalars['UUID']['output'];
  isActive: Scalars['Boolean']['output'];
  name: Scalars['String']['output'];
  organizationId: Scalars['UUID']['output'];
  points: Scalars['Int']['output'];
  ruleType: LeadScoringRuleType;
  updatedAt: Scalars['DateTime']['output'];
};

export enum LeadScoringRuleType {
  ActivityCountGte = 'ACTIVITY_COUNT_GTE',
  EmailEngaged = 'EMAIL_ENGAGED',
  FieldPresent = 'FIELD_PRESENT',
  InactivityPenalty = 'INACTIVITY_PENALTY',
  SourceEquals = 'SOURCE_EQUALS'
}

export enum LeadSource {
  ColdCall = 'COLD_CALL',
  Event = 'EVENT',
  Facebook = 'FACEBOOK',
  Other = 'OTHER',
  Referral = 'REFERRAL',
  Website = 'WEBSITE'
}

export type LeadSourceRoi = {
  __typename?: 'LeadSourceRoi';
  conversionRatePercent: Scalars['Decimal']['output'];
  convertedLeadsCount: Scalars['Int']['output'];
  leadsCount: Scalars['Int']['output'];
  pipelineAmountBase: Scalars['Decimal']['output'];
  source: Scalars['String']['output'];
  wonDealsCount: Scalars['Int']['output'];
  wonRevenueBase: Scalars['Decimal']['output'];
};

export enum LeadStatus {
  Contacted = 'CONTACTED',
  Converted = 'CONVERTED',
  New = 'NEW',
  Qualified = 'QUALIFIED',
  Unqualified = 'UNQUALIFIED'
}

export type LogActivityInput = {
  body?: InputMaybe<Scalars['String']['input']>;
  companyId?: InputMaybe<Scalars['UUID']['input']>;
  completedAt?: InputMaybe<Scalars['DateTime']['input']>;
  contactId?: InputMaybe<Scalars['UUID']['input']>;
  dealId?: InputMaybe<Scalars['UUID']['input']>;
  dueAt?: InputMaybe<Scalars['DateTime']['input']>;
  leadId?: InputMaybe<Scalars['UUID']['input']>;
  occurredAt?: InputMaybe<Scalars['DateTime']['input']>;
  outcome?: InputMaybe<Scalars['String']['input']>;
  subject: Scalars['String']['input'];
  type: ActivityType;
};

export type MoveDealStageInput = {
  afterDealId?: InputMaybe<Scalars['UUID']['input']>;
  beforeDealId?: InputMaybe<Scalars['UUID']['input']>;
  dealId: Scalars['UUID']['input'];
  expectedVersion: Scalars['Int']['input'];
  toStageId: Scalars['UUID']['input'];
  winLossNote?: InputMaybe<Scalars['String']['input']>;
  winLossReasonId?: InputMaybe<Scalars['UUID']['input']>;
};

export type MoveDealStagePayload = {
  __typename?: 'MoveDealStagePayload';
  deal: Deal;
  stageHistory?: Maybe<DealStageHistory>;
};

export type Mutation = {
  __typename?: 'Mutation';
  bulkAssignLeads: BulkLeadOperationResult;
  bulkSoftDeleteLeads: BulkLeadOperationResult;
  bulkTagLeads: BulkLeadOperationResult;
  checkLeadDuplicate?: Maybe<LeadDuplicateMatch>;
  completeTask: Task;
  convertLeadToDeal: LeadConversionResult;
  createActivity: Activity;
  createCatalogItem: CatalogItem;
  createCompany: Company;
  createContact: Contact;
  createDeal: Deal;
  createEmailTemplate: EmailTemplate;
  createLead: LeadCreateResult;
  createPipelineStage: PipelineStage;
  createQuotation: Quotation;
  createRenewalDeal: Deal;
  createSavedView: SavedView;
  createTask: Task;
  createTaskFromAiAction: Task;
  createWebLeadForm: WebLeadFormWithSecret;
  deactivatePipelineStage: DeactivateStageResult;
  deactivateUser: DeactivateUserResult;
  deleteActivity: SoftDeleteResult;
  deleteCompany: SoftDeleteResult;
  deleteContact: SoftDeleteResult;
  deleteDeal: SoftDeleteResult;
  deleteLead: SoftDeleteResult;
  deleteLeadScoringRule: Scalars['Boolean']['output'];
  deleteSalesQuota: Scalars['Boolean']['output'];
  deleteSavedView: DeleteSavedViewResult;
  deleteWebLeadForm: Scalars['Boolean']['output'];
  draftSalesEmail: DraftSalesEmailResult;
  generateQuotationShareToken: Quotation;
  inviteUser: Invitation;
  linkContactCompany: Contact;
  linkContactToCompany: Scalars['Boolean']['output'];
  linkDealToCompany: Scalars['Boolean']['output'];
  logActivity: Activity;
  markActivityComplete: Activity;
  markAllNotificationsRead: Scalars['Int']['output'];
  markNotificationRead: Notification;
  moveDealStage: MoveDealStagePayload;
  purgeSoftDeletedRecord: RecycleBinActionResult;
  reassignLeadOwner: Lead;
  recalculateOrganizationLeadScores: RecalculateLeadScoresResult;
  reorderPipelineStages: Array<PipelineStage>;
  resendInvitation: Invitation;
  restoreSoftDeletedRecord: RecycleBinActionResult;
  reviseQuotation: Quotation;
  revokeInvitation: Invitation;
  rotateWebLeadFormSecret: WebLeadFormWithSecret;
  sendSalesEmail: SendSalesEmailResult;
  softDeleteActivity: SoftDeleteResult;
  softDeleteAttachment: SoftDeleteResult;
  softDeleteCatalogItem: SoftDeleteResult;
  softDeleteCompany: SoftDeleteResult;
  softDeleteContact: SoftDeleteResult;
  softDeleteDeal: SoftDeleteResult;
  softDeleteEmailTemplate: SoftDeleteResult;
  softDeleteQuotation: SoftDeleteResult;
  softDeleteTask: SoftDeleteResult;
  summarizeInteractions: SummarizeInteractionsResult;
  toggleMyRoutingAvailability: User;
  updateActivity: Activity;
  updateActivityNote: Activity;
  updateCatalogItem: CatalogItem;
  updateCompany: Company;
  updateCompanyLifecycle: Company;
  updateContact: Contact;
  updateDeal: Deal;
  updateEmailTemplate: EmailTemplate;
  updateLead: Lead;
  updateMyPreferences: User;
  updateOrganizationProfile: Organization;
  updateOrganizationSettings: OrganizationSettings;
  updatePipelineStage: PipelineStage;
  updateQuotationStatus: Quotation;
  updateSavedView: SavedView;
  updateTask: Task;
  updateUserRole: User;
  updateWebLeadForm: WebLeadForm;
  upsertCurrencyRate: OrganizationCurrencyRate;
  upsertLeadScoringRule: LeadScoringRule;
  upsertRoutingRule: RoutingRule;
  upsertSalesQuota: SalesQuota;
  upsertWinLossReason: WinLossReason;
};


export type MutationBulkAssignLeadsArgs = {
  input: BulkAssignLeadsInput;
};


export type MutationBulkSoftDeleteLeadsArgs = {
  input: BulkSoftDeleteLeadsInput;
};


export type MutationBulkTagLeadsArgs = {
  input: BulkTagLeadsInput;
};


export type MutationCheckLeadDuplicateArgs = {
  email?: InputMaybe<Scalars['String']['input']>;
  phone?: InputMaybe<Scalars['String']['input']>;
};


export type MutationCompleteTaskArgs = {
  completionNote?: InputMaybe<Scalars['String']['input']>;
  id: Scalars['UUID']['input'];
};


export type MutationConvertLeadToDealArgs = {
  id: Scalars['UUID']['input'];
  input: ConvertLeadToDealInput;
};


export type MutationCreateActivityArgs = {
  input: CreateActivityInput;
};


export type MutationCreateCatalogItemArgs = {
  input: CreateCatalogItemInput;
};


export type MutationCreateCompanyArgs = {
  input: CreateCompanyInput;
};


export type MutationCreateContactArgs = {
  input: CreateContactInput;
};


export type MutationCreateDealArgs = {
  input: CreateDealInput;
};


export type MutationCreateEmailTemplateArgs = {
  input: CreateEmailTemplateInput;
};


export type MutationCreateLeadArgs = {
  input: CreateLeadInput;
};


export type MutationCreatePipelineStageArgs = {
  input: CreatePipelineStageInput;
};


export type MutationCreateQuotationArgs = {
  input: CreateQuotationInput;
};


export type MutationCreateRenewalDealArgs = {
  input: CreateRenewalDealInput;
};


export type MutationCreateSavedViewArgs = {
  input: CreateSavedViewInput;
};


export type MutationCreateTaskArgs = {
  input: CreateTaskInput;
};


export type MutationCreateTaskFromAiActionArgs = {
  input: CreateTaskFromAiActionInput;
};


export type MutationCreateWebLeadFormArgs = {
  input: CreateWebLeadFormInput;
};


export type MutationDeactivatePipelineStageArgs = {
  migrateDealsToStageId?: InputMaybe<Scalars['UUID']['input']>;
  stageId: Scalars['UUID']['input'];
};


export type MutationDeactivateUserArgs = {
  reassignToUserId?: InputMaybe<Scalars['UUID']['input']>;
  userId: Scalars['UUID']['input'];
};


export type MutationDeleteActivityArgs = {
  id: Scalars['UUID']['input'];
};


export type MutationDeleteCompanyArgs = {
  id: Scalars['UUID']['input'];
  version: Scalars['Int']['input'];
};


export type MutationDeleteContactArgs = {
  id: Scalars['UUID']['input'];
  version: Scalars['Int']['input'];
};


export type MutationDeleteDealArgs = {
  id: Scalars['UUID']['input'];
  version: Scalars['Int']['input'];
};


export type MutationDeleteLeadArgs = {
  id: Scalars['UUID']['input'];
  version: Scalars['Int']['input'];
};


export type MutationDeleteLeadScoringRuleArgs = {
  id: Scalars['UUID']['input'];
};


export type MutationDeleteSalesQuotaArgs = {
  id: Scalars['UUID']['input'];
};


export type MutationDeleteSavedViewArgs = {
  id: Scalars['UUID']['input'];
};


export type MutationDeleteWebLeadFormArgs = {
  id: Scalars['UUID']['input'];
};


export type MutationDraftSalesEmailArgs = {
  input: DraftSalesEmailInput;
};


export type MutationGenerateQuotationShareTokenArgs = {
  id: Scalars['UUID']['input'];
};


export type MutationInviteUserArgs = {
  input: InviteUserInput;
};


export type MutationLinkContactCompanyArgs = {
  id: Scalars['UUID']['input'];
  input: ContactCompanyLinkInput;
};


export type MutationLinkContactToCompanyArgs = {
  companyId: Scalars['UUID']['input'];
  contactId: Scalars['UUID']['input'];
  version: Scalars['Int']['input'];
};


export type MutationLinkDealToCompanyArgs = {
  companyId: Scalars['UUID']['input'];
  dealId: Scalars['UUID']['input'];
  version: Scalars['Int']['input'];
};


export type MutationLogActivityArgs = {
  input: LogActivityInput;
};


export type MutationMarkActivityCompleteArgs = {
  id: Scalars['UUID']['input'];
};


export type MutationMarkNotificationReadArgs = {
  id: Scalars['UUID']['input'];
};


export type MutationMoveDealStageArgs = {
  input: MoveDealStageInput;
};


export type MutationPurgeSoftDeletedRecordArgs = {
  entityType: RecycleBinEntityType;
  id: Scalars['UUID']['input'];
};


export type MutationReassignLeadOwnerArgs = {
  leadId: Scalars['UUID']['input'];
  newOwnerId: Scalars['UUID']['input'];
  reason?: InputMaybe<Scalars['String']['input']>;
};


export type MutationReorderPipelineStagesArgs = {
  stageIds: Array<Scalars['UUID']['input']>;
};


export type MutationResendInvitationArgs = {
  invitationId: Scalars['UUID']['input'];
};


export type MutationRestoreSoftDeletedRecordArgs = {
  entityType: RecycleBinEntityType;
  id: Scalars['UUID']['input'];
};


export type MutationReviseQuotationArgs = {
  input: ReviseQuotationInput;
};


export type MutationRevokeInvitationArgs = {
  invitationId: Scalars['UUID']['input'];
};


export type MutationRotateWebLeadFormSecretArgs = {
  id: Scalars['UUID']['input'];
};


export type MutationSendSalesEmailArgs = {
  input: SendSalesEmailInput;
};


export type MutationSoftDeleteActivityArgs = {
  id: Scalars['UUID']['input'];
};


export type MutationSoftDeleteAttachmentArgs = {
  id: Scalars['UUID']['input'];
};


export type MutationSoftDeleteCatalogItemArgs = {
  id: Scalars['UUID']['input'];
  version: Scalars['Int']['input'];
};


export type MutationSoftDeleteCompanyArgs = {
  id: Scalars['UUID']['input'];
  version: Scalars['Int']['input'];
};


export type MutationSoftDeleteContactArgs = {
  id: Scalars['UUID']['input'];
  version: Scalars['Int']['input'];
};


export type MutationSoftDeleteDealArgs = {
  id: Scalars['UUID']['input'];
  version: Scalars['Int']['input'];
};


export type MutationSoftDeleteEmailTemplateArgs = {
  id: Scalars['UUID']['input'];
};


export type MutationSoftDeleteQuotationArgs = {
  id: Scalars['UUID']['input'];
};


export type MutationSoftDeleteTaskArgs = {
  id: Scalars['UUID']['input'];
  version: Scalars['Int']['input'];
};


export type MutationSummarizeInteractionsArgs = {
  entityId: Scalars['UUID']['input'];
  entityType: AiSummaryEntityType;
  forceRefresh?: InputMaybe<Scalars['Boolean']['input']>;
};


export type MutationToggleMyRoutingAvailabilityArgs = {
  isAvailable: Scalars['Boolean']['input'];
};


export type MutationUpdateActivityArgs = {
  id: Scalars['UUID']['input'];
  input: UpdateActivityInput;
};


export type MutationUpdateActivityNoteArgs = {
  id: Scalars['UUID']['input'];
  input: UpdateActivityNoteInput;
};


export type MutationUpdateCatalogItemArgs = {
  id: Scalars['UUID']['input'];
  input: UpdateCatalogItemInput;
};


export type MutationUpdateCompanyArgs = {
  id: Scalars['UUID']['input'];
  input: UpdateCompanyInput;
};


export type MutationUpdateCompanyLifecycleArgs = {
  input: UpdateCompanyLifecycleInput;
};


export type MutationUpdateContactArgs = {
  id: Scalars['UUID']['input'];
  input: UpdateContactInput;
};


export type MutationUpdateDealArgs = {
  id: Scalars['UUID']['input'];
  input: UpdateDealInput;
};


export type MutationUpdateEmailTemplateArgs = {
  id: Scalars['UUID']['input'];
  input: UpdateEmailTemplateInput;
};


export type MutationUpdateLeadArgs = {
  id: Scalars['UUID']['input'];
  input: UpdateLeadInput;
};


export type MutationUpdateMyPreferencesArgs = {
  input: UpdateMyPreferencesInput;
};


export type MutationUpdateOrganizationProfileArgs = {
  input: UpdateOrganizationProfileInput;
};


export type MutationUpdateOrganizationSettingsArgs = {
  input: UpdateOrganizationSettingsInput;
};


export type MutationUpdatePipelineStageArgs = {
  id: Scalars['UUID']['input'];
  input: UpdatePipelineStageInput;
};


export type MutationUpdateQuotationStatusArgs = {
  id: Scalars['UUID']['input'];
  status: QuotationStatus;
};


export type MutationUpdateSavedViewArgs = {
  id: Scalars['UUID']['input'];
  input: UpdateSavedViewInput;
};


export type MutationUpdateTaskArgs = {
  id: Scalars['UUID']['input'];
  input: UpdateTaskInput;
};


export type MutationUpdateUserRoleArgs = {
  role: UserRole;
  userId: Scalars['UUID']['input'];
};


export type MutationUpdateWebLeadFormArgs = {
  id: Scalars['UUID']['input'];
  input: UpdateWebLeadFormInput;
};


export type MutationUpsertCurrencyRateArgs = {
  input: UpsertCurrencyRateInput;
};


export type MutationUpsertLeadScoringRuleArgs = {
  input: UpsertLeadScoringRuleInput;
};


export type MutationUpsertRoutingRuleArgs = {
  input: UpsertRoutingRuleInput;
};


export type MutationUpsertSalesQuotaArgs = {
  input: UpsertSalesQuotaInput;
};


export type MutationUpsertWinLossReasonArgs = {
  input: UpsertWinLossReasonInput;
};

export type Notification = {
  __typename?: 'Notification';
  actionUrl?: Maybe<Scalars['String']['output']>;
  actor?: Maybe<User>;
  actorId?: Maybe<Scalars['UUID']['output']>;
  body: Scalars['String']['output'];
  createdAt: Scalars['DateTime']['output'];
  entityId?: Maybe<Scalars['UUID']['output']>;
  entityType?: Maybe<Scalars['String']['output']>;
  id: Scalars['UUID']['output'];
  isRead: Scalars['Boolean']['output'];
  metadataJson?: Maybe<Scalars['JSONObject']['output']>;
  organizationId: Scalars['UUID']['output'];
  readAt?: Maybe<Scalars['DateTime']['output']>;
  recipientId: Scalars['UUID']['output'];
  title: Scalars['String']['output'];
  type: NotificationType;
};

export type NotificationPage = {
  __typename?: 'NotificationPage';
  items: Array<Notification>;
  pageInfo: CursorPageInfo;
  totalCount: Scalars['Int']['output'];
};

export enum NotificationType {
  ContractRenewal = 'CONTRACT_RENEWAL',
  DealAtRisk = 'DEAL_AT_RISK',
  DealWon = 'DEAL_WON',
  EmailClicked = 'EMAIL_CLICKED',
  EmailOpened = 'EMAIL_OPENED',
  LeadAssigned = 'LEAD_ASSIGNED',
  Mention = 'MENTION',
  RoutingAttention = 'ROUTING_ATTENTION',
  System = 'SYSTEM',
  TaskOverdue = 'TASK_OVERDUE',
  TaskReminder = 'TASK_REMINDER'
}

export type OffsetPageInfo = {
  __typename?: 'OffsetPageInfo';
  page: Scalars['Int']['output'];
  pageSize: Scalars['Int']['output'];
  totalCount: Scalars['Int']['output'];
  totalPages: Scalars['Int']['output'];
};

export type OffsetPaginationInput = {
  page?: InputMaybe<Scalars['Int']['input']>;
  pageSize?: InputMaybe<Scalars['Int']['input']>;
};

export type Organization = {
  __typename?: 'Organization';
  createdAt: Scalars['DateTime']['output'];
  hasLogo: Scalars['Boolean']['output'];
  id: Scalars['UUID']['output'];
  logoStorageKey?: Maybe<Scalars['String']['output']>;
  name: Scalars['String']['output'];
  slug: Scalars['String']['output'];
  status: OrganizationStatus;
  updatedAt: Scalars['DateTime']['output'];
};

export type OrganizationCurrencyRate = {
  __typename?: 'OrganizationCurrencyRate';
  currencyCode: Scalars['String']['output'];
  id: Scalars['UUID']['output'];
  organizationId: Scalars['UUID']['output'];
  rateToBase: Scalars['Decimal']['output'];
  updatedAt: Scalars['DateTime']['output'];
};

export type OrganizationSettings = {
  __typename?: 'OrganizationSettings';
  activityOutcomeTagsJson: Array<Scalars['String']['output']>;
  currencyRates: Array<OrganizationCurrencyRate>;
  defaultCurrency: Scalars['String']['output'];
  defaultPhoneCountry: Scalars['String']['output'];
  defaultTaxRate: Scalars['Decimal']['output'];
  fiscalYearStartMonth: Scalars['Int']['output'];
  id: Scalars['UUID']['output'];
  leadScoreHotThreshold: Scalars['Int']['output'];
  leadScoreWarmThreshold: Scalars['Int']['output'];
  organizationId: Scalars['UUID']['output'];
  renewalAlertLeadDaysJson: Array<Scalars['Int']['output']>;
  repVisibilityScope: RepVisibilityScope;
  rolePoliciesJson: RolePolicies;
  staleDealInactivityDays: Scalars['Int']['output'];
  staleDealStageDays: Scalars['Int']['output'];
  taskReminderLeadMinutes: Scalars['Int']['output'];
  timezone: Scalars['String']['output'];
  updatedAt: Scalars['DateTime']['output'];
};

export enum OrganizationStatus {
  Active = 'ACTIVE',
  Suspended = 'SUSPENDED'
}

export type OrganizationUserPage = {
  __typename?: 'OrganizationUserPage';
  items: Array<User>;
  page: Scalars['Int']['output'];
  pageSize: Scalars['Int']['output'];
  totalCount: Scalars['Int']['output'];
  totalPages: Scalars['Int']['output'];
};

export type OrganizationUsersFilterInput = {
  role?: InputMaybe<UserRole>;
  search?: InputMaybe<Scalars['String']['input']>;
  status?: InputMaybe<UserStatus>;
};

export type PipelineBoard = {
  __typename?: 'PipelineBoard';
  defaultCurrency: Scalars['String']['output'];
  stages: Array<PipelineBoardStage>;
};

export type PipelineBoardFilterInput = {
  isAtRisk?: InputMaybe<Scalars['Boolean']['input']>;
  limitPerStage?: InputMaybe<Scalars['Int']['input']>;
  ownerId?: InputMaybe<Scalars['UUID']['input']>;
  search?: InputMaybe<Scalars['String']['input']>;
  status?: InputMaybe<DealStatus>;
};

export type PipelineBoardStage = {
  __typename?: 'PipelineBoardStage';
  dealCount: Scalars['Int']['output'];
  deals: StageDealsPage;
  stage: PipelineStage;
  totalAmountBase: Scalars['Decimal']['output'];
  weightedAmountBase: Scalars['Decimal']['output'];
};

export type PipelineStage = {
  __typename?: 'PipelineStage';
  color: Scalars['String']['output'];
  createdAt: Scalars['DateTime']['output'];
  id: Scalars['UUID']['output'];
  isActive: Scalars['Boolean']['output'];
  isClosed: Scalars['Boolean']['output'];
  isInitialQualified: Scalars['Boolean']['output'];
  isWon: Scalars['Boolean']['output'];
  name: Scalars['String']['output'];
  order: Scalars['Int']['output'];
  organizationId: Scalars['UUID']['output'];
  slug: Scalars['String']['output'];
  staleDaysOverride?: Maybe<Scalars['Int']['output']>;
  updatedAt: Scalars['DateTime']['output'];
  winProbability: Scalars['Decimal']['output'];
};

export type PreviewRenderedTemplateInput = {
  bodyHtmlTemplate?: InputMaybe<Scalars['String']['input']>;
  entityId?: InputMaybe<Scalars['UUID']['input']>;
  entityType?: InputMaybe<AiSummaryEntityType>;
  quotationId?: InputMaybe<Scalars['UUID']['input']>;
  sampleVariables?: InputMaybe<Scalars['JSONObject']['input']>;
  subjectTemplate?: InputMaybe<Scalars['String']['input']>;
  templateId?: InputMaybe<Scalars['UUID']['input']>;
};

export type Query = {
  __typename?: 'Query';
  activities: ActivityPage;
  activity?: Maybe<Activity>;
  auditLogs: AuditLogPage;
  catalogItems: CatalogItemPage;
  companies: CompanyPage;
  company?: Maybe<Company>;
  company360?: Maybe<Company360>;
  contact?: Maybe<Contact>;
  contact360?: Maybe<Contact360>;
  contacts: ContactPage;
  csvImportJob: CsvImportJob;
  deal?: Maybe<Deal>;
  deals: DealPage;
  emailMessages: Array<EmailMessageSummary>;
  emailTemplate?: Maybe<EmailTemplate>;
  emailTemplates: Array<EmailTemplate>;
  findLeadDuplicates: Array<CrossEntityLeadDuplicateMatch>;
  globalSearch: GlobalSearchResult;
  health: Scalars['String']['output'];
  lead?: Maybe<Lead>;
  leadScoringRules: Array<LeadScoringRule>;
  leads: LeadPage;
  me: User;
  myQuotaProgress: Array<QuotaProgress>;
  notifications: NotificationPage;
  organizationProfile: Organization;
  organizationSettings: OrganizationSettings;
  organizationUsers: OrganizationUserPage;
  pendingInvitations: Array<Invitation>;
  pipelineBoard: PipelineBoard;
  pipelineStages: Array<PipelineStage>;
  previewRenderedTemplate: RenderedTemplatePreview;
  quotaLeaderboard: Array<QuotaProgress>;
  quotation: Quotation;
  quotationsByDeal: Array<Quotation>;
  recycleBinItems: RecycleBinPage;
  routingRules: Array<RoutingRule>;
  salesAnalyticsDashboard: SalesAnalyticsDashboard;
  salesQuotas: Array<SalesQuota>;
  savedViews: Array<SavedView>;
  serverTime: Scalars['DateTime']['output'];
  stageDeals: StageDealsPage;
  task: Task;
  tasks: TaskPage;
  unreadNotificationCount: Scalars['Int']['output'];
  upcomingRenewals: Array<UpcomingRenewal>;
  webLeadForm: WebLeadForm;
  webLeadForms: Array<WebLeadForm>;
  winLossReasons: Array<WinLossReason>;
};


export type QueryActivitiesArgs = {
  cursor?: InputMaybe<Scalars['String']['input']>;
  entityId?: InputMaybe<Scalars['UUID']['input']>;
  entityType?: InputMaybe<ActivityEntityType>;
  filter?: InputMaybe<ActivityFilterInput>;
  limit?: InputMaybe<Scalars['Int']['input']>;
  pagination?: InputMaybe<OffsetPaginationInput>;
  types?: InputMaybe<Array<ActivityType>>;
};


export type QueryActivityArgs = {
  id: Scalars['UUID']['input'];
};


export type QueryAuditLogsArgs = {
  filter?: InputMaybe<AuditLogsFilterInput>;
  pagination?: InputMaybe<OffsetPaginationInput>;
};


export type QueryCatalogItemsArgs = {
  filter?: InputMaybe<CatalogItemFilterInput>;
  pagination?: InputMaybe<OffsetPaginationInput>;
};


export type QueryCompaniesArgs = {
  filter?: InputMaybe<CompanyFilterInput>;
  pagination?: InputMaybe<OffsetPaginationInput>;
};


export type QueryCompanyArgs = {
  id: Scalars['UUID']['input'];
};


export type QueryCompany360Args = {
  id: Scalars['UUID']['input'];
};


export type QueryContactArgs = {
  id: Scalars['UUID']['input'];
};


export type QueryContact360Args = {
  id: Scalars['UUID']['input'];
};


export type QueryContactsArgs = {
  filter?: InputMaybe<ContactFilterInput>;
  pagination?: InputMaybe<OffsetPaginationInput>;
};


export type QueryCsvImportJobArgs = {
  jobId: Scalars['UUID']['input'];
  page?: InputMaybe<Scalars['Int']['input']>;
  pageSize?: InputMaybe<Scalars['Int']['input']>;
  statusFilter?: InputMaybe<CsvImportRowStatus>;
};


export type QueryDealArgs = {
  id: Scalars['UUID']['input'];
};


export type QueryDealsArgs = {
  filter?: InputMaybe<DealFilterInput>;
  pagination?: InputMaybe<OffsetPaginationInput>;
};


export type QueryEmailMessagesArgs = {
  entityId?: InputMaybe<Scalars['UUID']['input']>;
  entityType?: InputMaybe<AiSummaryEntityType>;
  limit?: InputMaybe<Scalars['Int']['input']>;
};


export type QueryEmailTemplateArgs = {
  id: Scalars['UUID']['input'];
};


export type QueryEmailTemplatesArgs = {
  category?: InputMaybe<Scalars['String']['input']>;
};


export type QueryFindLeadDuplicatesArgs = {
  email?: InputMaybe<Scalars['String']['input']>;
  phone?: InputMaybe<Scalars['String']['input']>;
};


export type QueryGlobalSearchArgs = {
  limitPerType?: InputMaybe<Scalars['Int']['input']>;
  query: Scalars['String']['input'];
};


export type QueryLeadArgs = {
  id: Scalars['UUID']['input'];
};


export type QueryLeadsArgs = {
  filter?: InputMaybe<LeadFilterInput>;
  pagination?: InputMaybe<OffsetPaginationInput>;
};


export type QueryMyQuotaProgressArgs = {
  periodType?: InputMaybe<QuotaPeriodType>;
};


export type QueryNotificationsArgs = {
  cursor?: InputMaybe<Scalars['String']['input']>;
  limit?: InputMaybe<Scalars['Int']['input']>;
  unreadOnly?: InputMaybe<Scalars['Boolean']['input']>;
};


export type QueryOrganizationUsersArgs = {
  filter?: InputMaybe<OrganizationUsersFilterInput>;
  pagination?: InputMaybe<OffsetPaginationInput>;
};


export type QueryPipelineBoardArgs = {
  filters?: InputMaybe<PipelineBoardFilterInput>;
};


export type QueryPipelineStagesArgs = {
  includeInactive?: InputMaybe<Scalars['Boolean']['input']>;
};


export type QueryPreviewRenderedTemplateArgs = {
  input: PreviewRenderedTemplateInput;
};


export type QueryQuotaLeaderboardArgs = {
  periodStart?: InputMaybe<Scalars['Date']['input']>;
  periodType?: InputMaybe<QuotaPeriodType>;
};


export type QueryQuotationArgs = {
  id: Scalars['UUID']['input'];
};


export type QueryQuotationsByDealArgs = {
  dealId: Scalars['UUID']['input'];
};


export type QueryRecycleBinItemsArgs = {
  entityType: RecycleBinEntityType;
  pagination?: InputMaybe<OffsetPaginationInput>;
};


export type QuerySalesAnalyticsDashboardArgs = {
  filter?: InputMaybe<SalesAnalyticsFilterInput>;
};


export type QuerySalesQuotasArgs = {
  filter?: InputMaybe<SalesQuotaFilterInput>;
};


export type QuerySavedViewsArgs = {
  entityType: SavedViewEntityType;
};


export type QueryStageDealsArgs = {
  cursor?: InputMaybe<Scalars['String']['input']>;
  filters?: InputMaybe<PipelineBoardFilterInput>;
  limit?: InputMaybe<Scalars['Int']['input']>;
  stageId: Scalars['UUID']['input'];
};


export type QueryTaskArgs = {
  id: Scalars['UUID']['input'];
};


export type QueryTasksArgs = {
  filter?: InputMaybe<TaskFilterInput>;
  pagination?: InputMaybe<OffsetPaginationInput>;
};


export type QueryUpcomingRenewalsArgs = {
  includeOverdue?: InputMaybe<Scalars['Boolean']['input']>;
  limit?: InputMaybe<Scalars['Int']['input']>;
  withinDays?: InputMaybe<Scalars['Int']['input']>;
};


export type QueryWebLeadFormArgs = {
  id: Scalars['UUID']['input'];
};


export type QueryWinLossReasonsArgs = {
  includeInactive?: InputMaybe<Scalars['Boolean']['input']>;
  type?: InputMaybe<WinLossType>;
};

export enum QuotaPeriodType {
  Monthly = 'MONTHLY',
  Quarterly = 'QUARTERLY'
}

export type QuotaProgress = {
  __typename?: 'QuotaProgress';
  achievedAmountBase: Scalars['Decimal']['output'];
  attainmentPercent: Scalars['Decimal']['output'];
  expectedPacePercent: Scalars['Decimal']['output'];
  quota: SalesQuota;
  remainingGapBase: Scalars['Decimal']['output'];
  targetAmountBase: Scalars['Decimal']['output'];
  wonDealsCount: Scalars['Int']['output'];
};

export enum QuotaScope {
  Individual = 'INDIVIDUAL',
  Team = 'TEAM'
}

export type Quotation = {
  __typename?: 'Quotation';
  company?: Maybe<Company>;
  companyId?: Maybe<Scalars['UUID']['output']>;
  contact?: Maybe<Contact>;
  contactId?: Maybe<Scalars['UUID']['output']>;
  createdAt: Scalars['DateTime']['output'];
  createdBy?: Maybe<User>;
  createdById: Scalars['UUID']['output'];
  currency: Scalars['String']['output'];
  deal?: Maybe<Deal>;
  dealId: Scalars['UUID']['output'];
  deletedAt?: Maybe<Scalars['DateTime']['output']>;
  discountTotal: Scalars['Decimal']['output'];
  exchangeRateToBase: Scalars['Decimal']['output'];
  grandTotal: Scalars['Decimal']['output'];
  grandTotalBase: Scalars['Decimal']['output'];
  id: Scalars['UUID']['output'];
  lineItems: Array<QuotationLineItem>;
  notes?: Maybe<Scalars['String']['output']>;
  organizationId: Scalars['UUID']['output'];
  paymentTerms?: Maybe<Scalars['String']['output']>;
  publicShareToken?: Maybe<Scalars['String']['output']>;
  quoteGroupId: Scalars['UUID']['output'];
  quoteNumber: Scalars['String']['output'];
  status: QuotationStatus;
  subtotal: Scalars['Decimal']['output'];
  syncDealAmount: Scalars['Boolean']['output'];
  taxTotal: Scalars['Decimal']['output'];
  updatedAt: Scalars['DateTime']['output'];
  validUntil?: Maybe<Scalars['Date']['output']>;
  version: Scalars['Int']['output'];
};

export type QuotationLineItem = {
  __typename?: 'QuotationLineItem';
  catalogItemId?: Maybe<Scalars['UUID']['output']>;
  descriptionSnapshot?: Maybe<Scalars['String']['output']>;
  discountPercent: Scalars['Decimal']['output'];
  id: Scalars['UUID']['output'];
  lineDiscount: Scalars['Decimal']['output'];
  lineSubtotal: Scalars['Decimal']['output'];
  lineTax: Scalars['Decimal']['output'];
  lineTotal: Scalars['Decimal']['output'];
  nameSnapshot: Scalars['String']['output'];
  quantity: Scalars['Decimal']['output'];
  quotationId: Scalars['UUID']['output'];
  skuSnapshot?: Maybe<Scalars['String']['output']>;
  sortOrder: Scalars['Int']['output'];
  taxRate: Scalars['Decimal']['output'];
  unitPrice: Scalars['Decimal']['output'];
  unitSnapshot: Scalars['String']['output'];
};

export type QuotationLineItemInput = {
  catalogItemId?: InputMaybe<Scalars['UUID']['input']>;
  description?: InputMaybe<Scalars['String']['input']>;
  discountPercent?: InputMaybe<Scalars['Decimal']['input']>;
  name?: InputMaybe<Scalars['String']['input']>;
  quantity: Scalars['Decimal']['input'];
  sku?: InputMaybe<Scalars['String']['input']>;
  taxRate?: InputMaybe<Scalars['Decimal']['input']>;
  unit?: InputMaybe<Scalars['String']['input']>;
  unitPrice?: InputMaybe<Scalars['Decimal']['input']>;
};

export enum QuotationStatus {
  Accepted = 'ACCEPTED',
  Draft = 'DRAFT',
  Expired = 'EXPIRED',
  Rejected = 'REJECTED',
  Sent = 'SENT',
  Viewed = 'VIEWED'
}

export type RecalculateLeadScoresResult = {
  __typename?: 'RecalculateLeadScoresResult';
  coldCount: Scalars['Int']['output'];
  hotCount: Scalars['Int']['output'];
  processedCount: Scalars['Int']['output'];
  warmCount: Scalars['Int']['output'];
};

export type RecycleBinActionResult = {
  __typename?: 'RecycleBinActionResult';
  action: Scalars['String']['output'];
  displayName: Scalars['String']['output'];
  entityType: RecycleBinEntityType;
  id: Scalars['UUID']['output'];
};

export enum RecycleBinEntityType {
  CatalogItem = 'CATALOG_ITEM',
  Company = 'COMPANY',
  Contact = 'CONTACT',
  Deal = 'DEAL',
  EmailTemplate = 'EMAIL_TEMPLATE',
  Lead = 'LEAD',
  Quotation = 'QUOTATION',
  Task = 'TASK'
}

export type RecycleBinItem = {
  __typename?: 'RecycleBinItem';
  deletedAt: Scalars['DateTime']['output'];
  deletedBy?: Maybe<User>;
  deletedById?: Maybe<Scalars['UUID']['output']>;
  displayName: Scalars['String']['output'];
  entityType: RecycleBinEntityType;
  id: Scalars['UUID']['output'];
  metadataJson?: Maybe<Scalars['JSONObject']['output']>;
  subtitle?: Maybe<Scalars['String']['output']>;
};

export type RecycleBinPage = {
  __typename?: 'RecycleBinPage';
  items: Array<RecycleBinItem>;
  page: Scalars['Int']['output'];
  pageSize: Scalars['Int']['output'];
  totalCount: Scalars['Int']['output'];
  totalPages: Scalars['Int']['output'];
};

export type RenderedTemplatePreview = {
  __typename?: 'RenderedTemplatePreview';
  bodyHtml: Scalars['String']['output'];
  bodyText: Scalars['String']['output'];
  subject: Scalars['String']['output'];
  variablesUsed: Scalars['JSONObject']['output'];
};

export enum RepVisibilityScope {
  OwnAssigned = 'OWN_ASSIGNED',
  TeamAll = 'TEAM_ALL'
}

export type ReviseQuotationInput = {
  currency?: InputMaybe<Scalars['String']['input']>;
  lineItems: Array<QuotationLineItemInput>;
  notes?: InputMaybe<Scalars['String']['input']>;
  overrideReason?: InputMaybe<Scalars['String']['input']>;
  paymentTerms?: InputMaybe<Scalars['String']['input']>;
  sourceQuotationId: Scalars['UUID']['input'];
  syncDealAmount?: InputMaybe<Scalars['Boolean']['input']>;
  validUntil?: InputMaybe<Scalars['Date']['input']>;
};

export type RolePolicies = {
  __typename?: 'RolePolicies';
  managerMaxDiscountPercent: Scalars['Decimal']['output'];
  repCanReopenClosedDeals: Scalars['Boolean']['output'];
  repMaxDiscountPercent: Scalars['Decimal']['output'];
};

export type RolePoliciesInput = {
  managerMaxDiscountPercent: Scalars['Decimal']['input'];
  repCanReopenClosedDeals: Scalars['Boolean']['input'];
  repMaxDiscountPercent: Scalars['Decimal']['input'];
};

export type RoutingMatchConditions = {
  __typename?: 'RoutingMatchConditions';
  sources?: Maybe<Array<LeadSource>>;
};

export type RoutingMatchConditionsInput = {
  sources?: InputMaybe<Array<LeadSource>>;
};

export type RoutingRule = {
  __typename?: 'RoutingRule';
  createdAt: Scalars['DateTime']['output'];
  eligibleUserIdsJson: Array<Scalars['UUID']['output']>;
  fallbackManager?: Maybe<User>;
  fallbackManagerId?: Maybe<Scalars['UUID']['output']>;
  id: Scalars['UUID']['output'];
  isActive: Scalars['Boolean']['output'];
  lastAssignedIndex: Scalars['Int']['output'];
  lastAssignedUser?: Maybe<User>;
  lastAssignedUserId?: Maybe<Scalars['UUID']['output']>;
  matchConditionsJson?: Maybe<RoutingMatchConditions>;
  name: Scalars['String']['output'];
  organizationId: Scalars['UUID']['output'];
  priority: Scalars['Int']['output'];
  respectMaxActiveLeads: Scalars['Boolean']['output'];
  strategy: RoutingStrategy;
  updatedAt: Scalars['DateTime']['output'];
};

export enum RoutingStrategy {
  LeastActiveLoad = 'LEAST_ACTIVE_LOAD',
  RoundRobin = 'ROUND_ROBIN'
}

export type SalesAnalyticsDashboard = {
  __typename?: 'SalesAnalyticsDashboard';
  cycleVelocity: CycleVelocity;
  funnelConversions: Array<FunnelConversion>;
  kpis: AnalyticsKpis;
  leadSourceRoi: Array<LeadSourceRoi>;
  weightedForecastByMonth: Array<WeightedForecastByMonth>;
  weightedForecastByStage: Array<WeightedForecastByStage>;
  winLossBreakdown: Array<WinLossBreakdown>;
};

export type SalesAnalyticsFilterInput = {
  dateFrom?: InputMaybe<Scalars['String']['input']>;
  dateTo?: InputMaybe<Scalars['String']['input']>;
  ownerId?: InputMaybe<Scalars['UUID']['input']>;
  source?: InputMaybe<LeadSource>;
  stageId?: InputMaybe<Scalars['UUID']['input']>;
};

export type SalesQuota = {
  __typename?: 'SalesQuota';
  createdAt: Scalars['DateTime']['output'];
  createdById: Scalars['UUID']['output'];
  currency: Scalars['String']['output'];
  id: Scalars['UUID']['output'];
  organizationId: Scalars['UUID']['output'];
  periodEnd: Scalars['Date']['output'];
  periodStart: Scalars['Date']['output'];
  periodType: QuotaPeriodType;
  scope: QuotaScope;
  targetAmount: Scalars['Decimal']['output'];
  updatedAt: Scalars['DateTime']['output'];
  user?: Maybe<User>;
  userId?: Maybe<Scalars['UUID']['output']>;
};

export type SalesQuotaFilterInput = {
  periodType?: InputMaybe<QuotaPeriodType>;
  scope?: InputMaybe<QuotaScope>;
  userId?: InputMaybe<Scalars['UUID']['input']>;
};

export type SavedView = {
  __typename?: 'SavedView';
  columnsJson?: Maybe<Array<Scalars['String']['output']>>;
  createdAt: Scalars['DateTime']['output'];
  createdById: Scalars['UUID']['output'];
  entityType: SavedViewEntityType;
  filtersJson: Scalars['JSONObject']['output'];
  id: Scalars['UUID']['output'];
  isShared: Scalars['Boolean']['output'];
  isSystemPreset: Scalars['Boolean']['output'];
  name: Scalars['String']['output'];
  organizationId: Scalars['UUID']['output'];
  sortJson: Scalars['JSONObject']['output'];
  updatedAt: Scalars['DateTime']['output'];
};

export enum SavedViewEntityType {
  Company = 'COMPANY',
  Contact = 'CONTACT',
  Deal = 'DEAL',
  Lead = 'LEAD',
  Task = 'TASK'
}

export enum SearchEntityType {
  Company = 'COMPANY',
  Contact = 'CONTACT',
  Deal = 'DEAL',
  Lead = 'LEAD'
}

export type SendSalesEmailInput = {
  bodyHtml?: InputMaybe<Scalars['String']['input']>;
  bodyText: Scalars['String']['input'];
  entityId: Scalars['UUID']['input'];
  entityType: AiSummaryEntityType;
  includeQuotationLink?: InputMaybe<Scalars['Boolean']['input']>;
  quotationId?: InputMaybe<Scalars['UUID']['input']>;
  subject: Scalars['String']['input'];
  templateId?: InputMaybe<Scalars['UUID']['input']>;
  toEmail: Scalars['String']['input'];
  trackOpens?: InputMaybe<Scalars['Boolean']['input']>;
  trackedLinks?: InputMaybe<Array<TrackedLinkInput>>;
};

export type SendSalesEmailResult = {
  __typename?: 'SendSalesEmailResult';
  activityId: Scalars['UUID']['output'];
  deliveryError?: Maybe<Scalars['String']['output']>;
  emailMessageId?: Maybe<Scalars['UUID']['output']>;
  outboxId: Scalars['UUID']['output'];
  status: Scalars['String']['output'];
  trackedLinksCount: Scalars['Int']['output'];
  trackingToken?: Maybe<Scalars['String']['output']>;
};

export type SoftDeleteResult = {
  __typename?: 'SoftDeleteResult';
  deletedAt: Scalars['DateTime']['output'];
  id: Scalars['UUID']['output'];
  version?: Maybe<Scalars['Int']['output']>;
};

export type StageDealsPage = {
  __typename?: 'StageDealsPage';
  items: Array<Deal>;
  pageInfo: CursorPageInfo;
  totalCount: Scalars['Int']['output'];
};

export type SummarizeInteractionsResult = {
  __typename?: 'SummarizeInteractionsResult';
  cacheHit: Scalars['Boolean']['output'];
  entityId: Scalars['UUID']['output'];
  entityType: AiSummaryEntityType;
  generatedAt: Scalars['DateTime']['output'];
  modelUsed: Scalars['String']['output'];
  sourceLastActivityAt: Scalars['DateTime']['output'];
  summary: AiInteractionSummary;
};

export type Task = {
  __typename?: 'Task';
  assignee?: Maybe<User>;
  assigneeId: Scalars['UUID']['output'];
  company?: Maybe<Company>;
  companyId?: Maybe<Scalars['UUID']['output']>;
  completedAt?: Maybe<Scalars['DateTime']['output']>;
  contact?: Maybe<Contact>;
  contactId?: Maybe<Scalars['UUID']['output']>;
  createdAt: Scalars['DateTime']['output'];
  createdBy?: Maybe<User>;
  createdById: Scalars['UUID']['output'];
  deal?: Maybe<Deal>;
  dealId?: Maybe<Scalars['UUID']['output']>;
  deletedAt?: Maybe<Scalars['DateTime']['output']>;
  description?: Maybe<Scalars['String']['output']>;
  dueAt: Scalars['DateTime']['output'];
  id: Scalars['UUID']['output'];
  lead?: Maybe<Lead>;
  leadId?: Maybe<Scalars['UUID']['output']>;
  organizationId: Scalars['UUID']['output'];
  overdueAlertSentAt?: Maybe<Scalars['DateTime']['output']>;
  priority: TaskPriority;
  reminderMinutesBefore?: Maybe<Scalars['Int']['output']>;
  reminderSentAt?: Maybe<Scalars['DateTime']['output']>;
  status: TaskStatus;
  title: Scalars['String']['output'];
  type: TaskType;
  updatedAt: Scalars['DateTime']['output'];
  version: Scalars['Int']['output'];
};

export enum TaskBucket {
  Completed = 'COMPLETED',
  DueToday = 'DUE_TODAY',
  Overdue = 'OVERDUE',
  Upcoming = 'UPCOMING'
}

export type TaskFilterInput = {
  assigneeId?: InputMaybe<Scalars['UUID']['input']>;
  bucket?: InputMaybe<TaskBucket>;
  entityId?: InputMaybe<Scalars['UUID']['input']>;
  entityType?: InputMaybe<TaskLinkedEntityType>;
  search?: InputMaybe<Scalars['String']['input']>;
};

export enum TaskLinkedEntityType {
  Company = 'COMPANY',
  Contact = 'CONTACT',
  Deal = 'DEAL',
  Lead = 'LEAD'
}

export type TaskPage = {
  __typename?: 'TaskPage';
  items: Array<Task>;
  page: Scalars['Int']['output'];
  pageSize: Scalars['Int']['output'];
  totalCount: Scalars['Int']['output'];
  totalPages: Scalars['Int']['output'];
};

export enum TaskPriority {
  High = 'HIGH',
  Low = 'LOW',
  Medium = 'MEDIUM',
  Urgent = 'URGENT'
}

export enum TaskStatus {
  Cancelled = 'CANCELLED',
  Completed = 'COMPLETED',
  InProgress = 'IN_PROGRESS',
  Pending = 'PENDING'
}

export enum TaskType {
  Call = 'CALL',
  Demo = 'DEMO',
  Email = 'EMAIL',
  FollowUp = 'FOLLOW_UP',
  Meeting = 'MEETING'
}

export type TrackedLinkInput = {
  label?: InputMaybe<Scalars['String']['input']>;
  url: Scalars['String']['input'];
};

export type UpcomingRenewal = {
  __typename?: 'UpcomingRenewal';
  companyId: Scalars['UUID']['output'];
  companyName: Scalars['String']['output'];
  contractEndDate: Scalars['Date']['output'];
  contractStartDate?: Maybe<Scalars['Date']['output']>;
  daysRemaining: Scalars['Int']['output'];
  expectedRenewalAmount?: Maybe<Scalars['Decimal']['output']>;
  lifecycleStatus: CompanyLifecycleStatus;
  ownerId?: Maybe<Scalars['UUID']['output']>;
  renewalAlertTierSent?: Maybe<Scalars['String']['output']>;
  version: Scalars['Int']['output'];
};

export type UpdateActivityInput = {
  body?: InputMaybe<Scalars['String']['input']>;
  companyId?: InputMaybe<Scalars['UUID']['input']>;
  completedAt?: InputMaybe<Scalars['DateTime']['input']>;
  contactId?: InputMaybe<Scalars['UUID']['input']>;
  dealId?: InputMaybe<Scalars['UUID']['input']>;
  dueAt?: InputMaybe<Scalars['DateTime']['input']>;
  leadId?: InputMaybe<Scalars['UUID']['input']>;
  occurredAt?: InputMaybe<Scalars['DateTime']['input']>;
  subject?: InputMaybe<Scalars['String']['input']>;
  type?: InputMaybe<ActivityType>;
};

export type UpdateActivityNoteInput = {
  body?: InputMaybe<Scalars['String']['input']>;
  outcome?: InputMaybe<Scalars['String']['input']>;
  subject?: InputMaybe<Scalars['String']['input']>;
};

export type UpdateCatalogItemInput = {
  category?: InputMaybe<Scalars['String']['input']>;
  currency?: InputMaybe<Scalars['String']['input']>;
  defaultTaxRate?: InputMaybe<Scalars['Decimal']['input']>;
  description?: InputMaybe<Scalars['String']['input']>;
  isActive?: InputMaybe<Scalars['Boolean']['input']>;
  maxDiscountPercent?: InputMaybe<Scalars['Decimal']['input']>;
  name?: InputMaybe<Scalars['String']['input']>;
  sku?: InputMaybe<Scalars['String']['input']>;
  unit?: InputMaybe<Scalars['String']['input']>;
  unitPrice?: InputMaybe<Scalars['Decimal']['input']>;
  version: Scalars['Int']['input'];
};

export type UpdateCompanyInput = {
  address?: InputMaybe<Scalars['String']['input']>;
  industry?: InputMaybe<Scalars['String']['input']>;
  name?: InputMaybe<Scalars['String']['input']>;
  notes?: InputMaybe<Scalars['String']['input']>;
  ownerId?: InputMaybe<Scalars['UUID']['input']>;
  phone?: InputMaybe<Scalars['String']['input']>;
  version: Scalars['Int']['input'];
  website?: InputMaybe<Scalars['String']['input']>;
};

export type UpdateCompanyLifecycleInput = {
  companyId: Scalars['UUID']['input'];
  contractEndDate?: InputMaybe<Scalars['Date']['input']>;
  contractStartDate?: InputMaybe<Scalars['Date']['input']>;
  expectedRenewalAmount?: InputMaybe<Scalars['Decimal']['input']>;
  lifecycleStatus: CompanyLifecycleStatus;
  version: Scalars['Int']['input'];
};

export type UpdateContactInput = {
  companyId?: InputMaybe<Scalars['UUID']['input']>;
  email?: InputMaybe<Scalars['String']['input']>;
  firstName?: InputMaybe<Scalars['String']['input']>;
  jobTitle?: InputMaybe<Scalars['String']['input']>;
  lastName?: InputMaybe<Scalars['String']['input']>;
  ownerId?: InputMaybe<Scalars['UUID']['input']>;
  phone?: InputMaybe<Scalars['String']['input']>;
  version: Scalars['Int']['input'];
};

export type UpdateDealInput = {
  companyId?: InputMaybe<Scalars['UUID']['input']>;
  contactId?: InputMaybe<Scalars['UUID']['input']>;
  currency?: InputMaybe<Scalars['String']['input']>;
  expectedCloseDate?: InputMaybe<Scalars['DateTime']['input']>;
  ownerId?: InputMaybe<Scalars['UUID']['input']>;
  stageId?: InputMaybe<Scalars['UUID']['input']>;
  status?: InputMaybe<DealStatus>;
  title?: InputMaybe<Scalars['String']['input']>;
  value?: InputMaybe<Scalars['Decimal']['input']>;
  version: Scalars['Int']['input'];
};

export type UpdateEmailTemplateInput = {
  bodyHtmlTemplate?: InputMaybe<Scalars['String']['input']>;
  category?: InputMaybe<Scalars['String']['input']>;
  isShared?: InputMaybe<Scalars['Boolean']['input']>;
  name?: InputMaybe<Scalars['String']['input']>;
  subjectTemplate?: InputMaybe<Scalars['String']['input']>;
};

export type UpdateLeadInput = {
  companyName?: InputMaybe<Scalars['String']['input']>;
  customSourceLabel?: InputMaybe<Scalars['String']['input']>;
  email?: InputMaybe<Scalars['String']['input']>;
  estimatedValue?: InputMaybe<Scalars['Decimal']['input']>;
  firstName?: InputMaybe<Scalars['String']['input']>;
  jobTitle?: InputMaybe<Scalars['String']['input']>;
  lastName?: InputMaybe<Scalars['String']['input']>;
  notes?: InputMaybe<Scalars['String']['input']>;
  notesSummary?: InputMaybe<Scalars['String']['input']>;
  ownerId?: InputMaybe<Scalars['UUID']['input']>;
  phone?: InputMaybe<Scalars['String']['input']>;
  score?: InputMaybe<Scalars['Int']['input']>;
  source?: InputMaybe<LeadSource>;
  status?: InputMaybe<LeadStatus>;
  tags?: InputMaybe<Array<Scalars['String']['input']>>;
  version: Scalars['Int']['input'];
};

export type UpdateMyPreferencesInput = {
  fullName?: InputMaybe<Scalars['String']['input']>;
  isAvailableForRouting?: InputMaybe<Scalars['Boolean']['input']>;
  notificationPrefsJson?: InputMaybe<Scalars['JSONObject']['input']>;
};

export type UpdateOrganizationProfileInput = {
  name?: InputMaybe<Scalars['String']['input']>;
  slug?: InputMaybe<Scalars['String']['input']>;
};

export type UpdateOrganizationSettingsInput = {
  activityOutcomeTagsJson?: InputMaybe<Array<Scalars['String']['input']>>;
  defaultCurrency?: InputMaybe<Scalars['String']['input']>;
  defaultPhoneCountry?: InputMaybe<Scalars['String']['input']>;
  defaultTaxRate?: InputMaybe<Scalars['Decimal']['input']>;
  fiscalYearStartMonth?: InputMaybe<Scalars['Int']['input']>;
  leadScoreHotThreshold?: InputMaybe<Scalars['Int']['input']>;
  leadScoreWarmThreshold?: InputMaybe<Scalars['Int']['input']>;
  renewalAlertLeadDaysJson?: InputMaybe<Array<Scalars['Int']['input']>>;
  repVisibilityScope?: InputMaybe<RepVisibilityScope>;
  rolePoliciesJson?: InputMaybe<RolePoliciesInput>;
  staleDealInactivityDays?: InputMaybe<Scalars['Int']['input']>;
  staleDealStageDays?: InputMaybe<Scalars['Int']['input']>;
  taskReminderLeadMinutes?: InputMaybe<Scalars['Int']['input']>;
  timezone?: InputMaybe<Scalars['String']['input']>;
};

export type UpdatePipelineStageInput = {
  color?: InputMaybe<Scalars['String']['input']>;
  isClosed?: InputMaybe<Scalars['Boolean']['input']>;
  isInitialQualified?: InputMaybe<Scalars['Boolean']['input']>;
  isWon?: InputMaybe<Scalars['Boolean']['input']>;
  name?: InputMaybe<Scalars['String']['input']>;
  slug?: InputMaybe<Scalars['String']['input']>;
  staleDaysOverride?: InputMaybe<Scalars['Int']['input']>;
  winProbability?: InputMaybe<Scalars['Decimal']['input']>;
};

export type UpdateSavedViewInput = {
  columnsJson?: InputMaybe<Array<Scalars['String']['input']>>;
  filtersJson?: InputMaybe<Scalars['JSONObject']['input']>;
  isShared?: InputMaybe<Scalars['Boolean']['input']>;
  name?: InputMaybe<Scalars['String']['input']>;
  sortJson?: InputMaybe<Scalars['JSONObject']['input']>;
};

export type UpdateTaskInput = {
  assigneeId?: InputMaybe<Scalars['UUID']['input']>;
  companyId?: InputMaybe<Scalars['UUID']['input']>;
  contactId?: InputMaybe<Scalars['UUID']['input']>;
  dealId?: InputMaybe<Scalars['UUID']['input']>;
  description?: InputMaybe<Scalars['String']['input']>;
  dueAt?: InputMaybe<Scalars['DateTime']['input']>;
  leadId?: InputMaybe<Scalars['UUID']['input']>;
  priority?: InputMaybe<TaskPriority>;
  reminderMinutesBefore?: InputMaybe<Scalars['Int']['input']>;
  status?: InputMaybe<TaskStatus>;
  title?: InputMaybe<Scalars['String']['input']>;
  type?: InputMaybe<TaskType>;
  version: Scalars['Int']['input'];
};

export type UpdateWebLeadFormInput = {
  allowedOriginsJson?: InputMaybe<Array<Scalars['String']['input']>>;
  autoAssign?: InputMaybe<Scalars['Boolean']['input']>;
  defaultSource?: InputMaybe<LeadSource>;
  duplicatePolicy?: InputMaybe<DuplicatePolicy>;
  fieldsSchemaJson?: InputMaybe<Array<WebFormFieldConfigInput>>;
  honeypotFieldName?: InputMaybe<Scalars['String']['input']>;
  isActive?: InputMaybe<Scalars['Boolean']['input']>;
  name?: InputMaybe<Scalars['String']['input']>;
  routingRuleId?: InputMaybe<Scalars['UUID']['input']>;
  stylingJson?: InputMaybe<WebFormStylingConfigInput>;
};

export type UpsertCurrencyRateInput = {
  currencyCode: Scalars['String']['input'];
  rateToBase: Scalars['Decimal']['input'];
};

export type UpsertLeadScoringRuleInput = {
  conditionJson: Scalars['JSONObject']['input'];
  id?: InputMaybe<Scalars['UUID']['input']>;
  isActive?: InputMaybe<Scalars['Boolean']['input']>;
  name: Scalars['String']['input'];
  points: Scalars['Int']['input'];
  ruleType: LeadScoringRuleType;
};

export type UpsertRoutingRuleInput = {
  eligibleUserIdsJson: Array<Scalars['UUID']['input']>;
  fallbackManagerId?: InputMaybe<Scalars['UUID']['input']>;
  id?: InputMaybe<Scalars['UUID']['input']>;
  isActive?: InputMaybe<Scalars['Boolean']['input']>;
  matchConditionsJson?: InputMaybe<RoutingMatchConditionsInput>;
  name: Scalars['String']['input'];
  priority?: InputMaybe<Scalars['Int']['input']>;
  respectMaxActiveLeads?: InputMaybe<Scalars['Boolean']['input']>;
  strategy: RoutingStrategy;
};

export type UpsertSalesQuotaInput = {
  currency?: InputMaybe<Scalars['String']['input']>;
  periodEnd: Scalars['Date']['input'];
  periodStart: Scalars['Date']['input'];
  periodType: QuotaPeriodType;
  scope: QuotaScope;
  targetAmount: Scalars['Decimal']['input'];
  userId?: InputMaybe<Scalars['UUID']['input']>;
};

export type UpsertWinLossReasonInput = {
  id?: InputMaybe<Scalars['UUID']['input']>;
  isActive?: InputMaybe<Scalars['Boolean']['input']>;
  label: Scalars['String']['input'];
  sortOrder?: InputMaybe<Scalars['Int']['input']>;
  type: WinLossType;
};

export type User = {
  __typename?: 'User';
  avatarStorageKey?: Maybe<Scalars['String']['output']>;
  createdAt: Scalars['DateTime']['output'];
  email: Scalars['String']['output'];
  fullName: Scalars['String']['output'];
  id: Scalars['UUID']['output'];
  isAvailableForRouting: Scalars['Boolean']['output'];
  isRoutingEligible: Scalars['Boolean']['output'];
  lastLoginAt?: Maybe<Scalars['DateTime']['output']>;
  maxActiveLeads?: Maybe<Scalars['Int']['output']>;
  notificationPrefsJson: Scalars['JSONObject']['output'];
  organizationId: Scalars['UUID']['output'];
  role: UserRole;
  status: UserStatus;
  updatedAt: Scalars['DateTime']['output'];
};

export enum UserRole {
  Admin = 'ADMIN',
  Manager = 'MANAGER',
  Rep = 'REP'
}

export enum UserStatus {
  Active = 'ACTIVE',
  Deactivated = 'DEACTIVATED',
  Invited = 'INVITED'
}

export type WebFormFieldConfig = {
  __typename?: 'WebFormFieldConfig';
  enabled: Scalars['Boolean']['output'];
  key: Scalars['String']['output'];
  label: Scalars['String']['output'];
  placeholder?: Maybe<Scalars['String']['output']>;
  required: Scalars['Boolean']['output'];
  type: WebFormFieldType;
};

export type WebFormFieldConfigInput = {
  enabled?: InputMaybe<Scalars['Boolean']['input']>;
  key: Scalars['String']['input'];
  label: Scalars['String']['input'];
  placeholder?: InputMaybe<Scalars['String']['input']>;
  required?: InputMaybe<Scalars['Boolean']['input']>;
  type: WebFormFieldType;
};

export enum WebFormFieldType {
  Email = 'email',
  Phone = 'phone',
  Text = 'text',
  Textarea = 'textarea'
}

export type WebFormStylingConfig = {
  __typename?: 'WebFormStylingConfig';
  accentColor: Scalars['String']['output'];
  buttonLabel: Scalars['String']['output'];
  heading: Scalars['String']['output'];
  subheading: Scalars['String']['output'];
  thankYouMessage: Scalars['String']['output'];
};

export type WebFormStylingConfigInput = {
  accentColor?: InputMaybe<Scalars['String']['input']>;
  buttonLabel?: InputMaybe<Scalars['String']['input']>;
  heading?: InputMaybe<Scalars['String']['input']>;
  subheading?: InputMaybe<Scalars['String']['input']>;
  thankYouMessage?: InputMaybe<Scalars['String']['input']>;
};

export type WebLeadForm = {
  __typename?: 'WebLeadForm';
  allowedOriginsJson: Array<Scalars['String']['output']>;
  autoAssign: Scalars['Boolean']['output'];
  createdAt: Scalars['DateTime']['output'];
  createdById: Scalars['UUID']['output'];
  defaultSource: LeadSource;
  duplicatePolicy: DuplicatePolicy;
  fieldsSchemaJson: Array<WebFormFieldConfig>;
  honeypotFieldName: Scalars['String']['output'];
  id: Scalars['UUID']['output'];
  isActive: Scalars['Boolean']['output'];
  name: Scalars['String']['output'];
  organizationId: Scalars['UUID']['output'];
  publicKey: Scalars['String']['output'];
  routingRuleId?: Maybe<Scalars['UUID']['output']>;
  stylingJson: WebFormStylingConfig;
  updatedAt: Scalars['DateTime']['output'];
  webhookSecretPreview: Scalars['String']['output'];
};

export type WebLeadFormWithSecret = {
  __typename?: 'WebLeadFormWithSecret';
  form: WebLeadForm;
  webhookSecretOnce: Scalars['String']['output'];
};

export type WeightedForecastByMonth = {
  __typename?: 'WeightedForecastByMonth';
  dealCount: Scalars['Int']['output'];
  monthKey: Scalars['String']['output'];
  nominalAmountBase: Scalars['Decimal']['output'];
  weightedAmountBase: Scalars['Decimal']['output'];
};

export type WeightedForecastByStage = {
  __typename?: 'WeightedForecastByStage';
  color: Scalars['String']['output'];
  dealCount: Scalars['Int']['output'];
  nominalAmountBase: Scalars['Decimal']['output'];
  order: Scalars['Int']['output'];
  stageId: Scalars['UUID']['output'];
  stageName: Scalars['String']['output'];
  weightedAmountBase: Scalars['Decimal']['output'];
  winProbability: Scalars['Decimal']['output'];
};

export type WinLossBreakdown = {
  __typename?: 'WinLossBreakdown';
  dealCount: Scalars['Int']['output'];
  reasonLabel: Scalars['String']['output'];
  reasonType: Scalars['String']['output'];
  sharePercent: Scalars['Decimal']['output'];
  totalAmountBase: Scalars['Decimal']['output'];
};

export type WinLossReason = {
  __typename?: 'WinLossReason';
  createdAt: Scalars['DateTime']['output'];
  id: Scalars['UUID']['output'];
  isActive: Scalars['Boolean']['output'];
  label: Scalars['String']['output'];
  organizationId: Scalars['UUID']['output'];
  sortOrder: Scalars['Int']['output'];
  type: WinLossType;
};

export enum WinLossType {
  Lost = 'LOST',
  Won = 'WON'
}

export type AuditLogsQueryVariables = Exact<{
  filter?: InputMaybe<AuditLogsFilterInput>;
  pagination?: InputMaybe<OffsetPaginationInput>;
}>;


export type AuditLogsQuery = { __typename?: 'Query', auditLogs: { __typename?: 'AuditLogPage', totalCount: number, page: number, pageSize: number, totalPages: number, items: Array<{ __typename?: 'AuditLog', id: string, organizationId: string, actorId?: string | null, actorRole?: UserRole | null, action: string, entityType: string, entityId: string, beforeJson?: Record<string, unknown> | null, afterJson?: Record<string, unknown> | null, changedFieldsJson: Array<string>, ipAddress?: string | null, userAgent?: string | null, requestId?: string | null, createdAt: string, actor?: { __typename?: 'User', id: string, fullName: string, email: string, role: UserRole } | null }> } };

export type RecycleBinItemsQueryVariables = Exact<{
  entityType: RecycleBinEntityType;
  pagination?: InputMaybe<OffsetPaginationInput>;
}>;


export type RecycleBinItemsQuery = { __typename?: 'Query', recycleBinItems: { __typename?: 'RecycleBinPage', totalCount: number, page: number, pageSize: number, totalPages: number, items: Array<{ __typename?: 'RecycleBinItem', id: string, entityType: RecycleBinEntityType, displayName: string, subtitle?: string | null, deletedAt: string, deletedById?: string | null, metadataJson?: Record<string, unknown> | null, deletedBy?: { __typename?: 'User', id: string, fullName: string, email: string } | null }> } };

export type RestoreSoftDeletedRecordMutationVariables = Exact<{
  entityType: RecycleBinEntityType;
  id: Scalars['UUID']['input'];
}>;


export type RestoreSoftDeletedRecordMutation = { __typename?: 'Mutation', restoreSoftDeletedRecord: { __typename?: 'RecycleBinActionResult', id: string, entityType: RecycleBinEntityType, displayName: string, action: string } };

export type PurgeSoftDeletedRecordMutationVariables = Exact<{
  entityType: RecycleBinEntityType;
  id: Scalars['UUID']['input'];
}>;


export type PurgeSoftDeletedRecordMutation = { __typename?: 'Mutation', purgeSoftDeletedRecord: { __typename?: 'RecycleBinActionResult', id: string, entityType: RecycleBinEntityType, displayName: string, action: string } };

export type MeQueryVariables = Exact<{ [key: string]: never; }>;


export type MeQuery = { __typename?: 'Query', me: { __typename?: 'User', id: string, organizationId: string, email: string, fullName: string, avatarStorageKey?: string | null, role: UserRole, status: UserStatus, isRoutingEligible: boolean, isAvailableForRouting: boolean, maxActiveLeads?: number | null, notificationPrefsJson: Record<string, unknown>, lastLoginAt?: string | null, createdAt: string, updatedAt: string } };

export type WorkspaceSummaryQueryVariables = Exact<{ [key: string]: never; }>;


export type WorkspaceSummaryQuery = { __typename?: 'Query', me: { __typename?: 'User', id: string, organizationId: string, email: string, fullName: string, role: UserRole, status: UserStatus, isAvailableForRouting: boolean, lastLoginAt?: string | null }, organizationProfile: { __typename?: 'Organization', id: string, name: string, slug: string, logoStorageKey?: string | null, hasLogo: boolean, status: OrganizationStatus, createdAt: string, updatedAt: string } };

export type HealthCheckQueryVariables = Exact<{ [key: string]: never; }>;


export type HealthCheckQuery = { __typename?: 'Query', health: string, serverTime: string };

export type OrganizationProfileQueryVariables = Exact<{ [key: string]: never; }>;


export type OrganizationProfileQuery = { __typename?: 'Query', organizationProfile: { __typename?: 'Organization', id: string, name: string, slug: string, logoStorageKey?: string | null, hasLogo: boolean, status: OrganizationStatus, createdAt: string, updatedAt: string } };

export type OrganizationSettingsQueryVariables = Exact<{ [key: string]: never; }>;


export type OrganizationSettingsQuery = { __typename?: 'Query', organizationProfile: { __typename?: 'Organization', id: string, name: string, slug: string, logoStorageKey?: string | null, hasLogo: boolean, status: OrganizationStatus, updatedAt: string }, organizationSettings: { __typename?: 'OrganizationSettings', id: string, organizationId: string, defaultCurrency: string, defaultTaxRate: string, timezone: string, defaultPhoneCountry: string, fiscalYearStartMonth: number, staleDealInactivityDays: number, staleDealStageDays: number, taskReminderLeadMinutes: number, renewalAlertLeadDaysJson: Array<number>, repVisibilityScope: RepVisibilityScope, leadScoreHotThreshold: number, leadScoreWarmThreshold: number, activityOutcomeTagsJson: Array<string>, updatedAt: string, rolePoliciesJson: { __typename?: 'RolePolicies', repMaxDiscountPercent: string, managerMaxDiscountPercent: string, repCanReopenClosedDeals: boolean }, currencyRates: Array<{ __typename?: 'OrganizationCurrencyRate', id: string, organizationId: string, currencyCode: string, rateToBase: string, updatedAt: string }> } };

export type UpdateOrganizationProfileMutationVariables = Exact<{
  input: UpdateOrganizationProfileInput;
}>;


export type UpdateOrganizationProfileMutation = { __typename?: 'Mutation', updateOrganizationProfile: { __typename?: 'Organization', id: string, name: string, slug: string, logoStorageKey?: string | null, hasLogo: boolean, status: OrganizationStatus, updatedAt: string } };

export type UpdateOrganizationSettingsMutationVariables = Exact<{
  input: UpdateOrganizationSettingsInput;
}>;


export type UpdateOrganizationSettingsMutation = { __typename?: 'Mutation', updateOrganizationSettings: { __typename?: 'OrganizationSettings', id: string, organizationId: string, defaultCurrency: string, defaultTaxRate: string, timezone: string, defaultPhoneCountry: string, fiscalYearStartMonth: number, staleDealInactivityDays: number, staleDealStageDays: number, taskReminderLeadMinutes: number, renewalAlertLeadDaysJson: Array<number>, repVisibilityScope: RepVisibilityScope, leadScoreHotThreshold: number, leadScoreWarmThreshold: number, activityOutcomeTagsJson: Array<string>, updatedAt: string, rolePoliciesJson: { __typename?: 'RolePolicies', repMaxDiscountPercent: string, managerMaxDiscountPercent: string, repCanReopenClosedDeals: boolean }, currencyRates: Array<{ __typename?: 'OrganizationCurrencyRate', id: string, organizationId: string, currencyCode: string, rateToBase: string, updatedAt: string }> } };

export type UpsertCurrencyRateMutationVariables = Exact<{
  input: UpsertCurrencyRateInput;
}>;


export type UpsertCurrencyRateMutation = { __typename?: 'Mutation', upsertCurrencyRate: { __typename?: 'OrganizationCurrencyRate', id: string, organizationId: string, currencyCode: string, rateToBase: string, updatedAt: string } };

export type LeadsQueryVariables = Exact<{
  filter?: InputMaybe<LeadFilterInput>;
  pagination?: InputMaybe<OffsetPaginationInput>;
}>;


export type LeadsQuery = { __typename?: 'Query', leads: { __typename?: 'LeadPage', totalCount: number, page: number, pageSize: number, totalPages: number, items: Array<{ __typename?: 'Lead', id: string, firstName: string, lastName: string, companyName?: string | null, email?: string | null, phone?: string | null, status: LeadStatus, source: LeadSource, score: number, scoreTier: LeadScoreTier, scoreBreakdownJson?: Record<string, unknown> | null, estimatedValue?: string | null, notes?: string | null, tags: Array<string>, ownerId?: string | null, convertedAt?: string | null, convertedDealId?: string | null, version: number, createdAt: string }> } };

export type LeadByIdQueryVariables = Exact<{
  id: Scalars['UUID']['input'];
}>;


export type LeadByIdQuery = { __typename?: 'Query', lead?: { __typename?: 'Lead', id: string, firstName: string, lastName: string, jobTitle?: string | null, companyName?: string | null, email?: string | null, phone?: string | null, status: LeadStatus, source: LeadSource, score: number, scoreTier: LeadScoreTier, scoreBreakdownJson?: Record<string, unknown> | null, estimatedValue?: string | null, notes?: string | null, tags: Array<string>, ownerId?: string | null, convertedAt?: string | null, convertedCompanyId?: string | null, convertedContactId?: string | null, convertedDealId?: string | null, version: number, createdAt: string, updatedAt: string, ownershipHistory: Array<{ __typename?: 'LeadOwnershipHistory', id: string, leadId: string, previousOwnerId?: string | null, newOwnerId?: string | null, changedById?: string | null, assignmentMode: LeadAssignmentMode, reason?: string | null, changedAt: string, previousOwner?: { __typename?: 'User', id: string, fullName: string } | null, newOwner?: { __typename?: 'User', id: string, fullName: string } | null, changedBy?: { __typename?: 'User', id: string, fullName: string } | null }>, convertedCompany?: { __typename?: 'Company', id: string, name: string } | null, convertedContact?: { __typename?: 'Contact', id: string, firstName: string, lastName: string, email?: string | null } | null, convertedDeal?: { __typename?: 'Deal', id: string, title: string } | null } | null };

export type CreateLeadMutationVariables = Exact<{
  input: CreateLeadInput;
}>;


export type CreateLeadMutation = { __typename?: 'Mutation', createLead: { __typename?: 'LeadCreateResult', dedupAction: LeadDedupAction, matchedLeadId?: string | null, lead: { __typename?: 'Lead', id: string, firstName: string, lastName: string, companyName?: string | null, email?: string | null, phone?: string | null, status: LeadStatus, source: LeadSource, score: number, scoreTier: LeadScoreTier, scoreBreakdownJson?: Record<string, unknown> | null, estimatedValue?: string | null, notes?: string | null, tags: Array<string>, ownerId?: string | null, version: number, createdAt: string }, duplicateMatch?: { __typename?: 'LeadDuplicateMatch', leadId: string, matchType: LeadDuplicateMatchType, matchedNormalizedEmail?: string | null, matchedNormalizedPhone?: string | null } | null } };

export type UpdateLeadMutationVariables = Exact<{
  id: Scalars['UUID']['input'];
  input: UpdateLeadInput;
}>;


export type UpdateLeadMutation = { __typename?: 'Mutation', updateLead: { __typename?: 'Lead', id: string, firstName: string, lastName: string, companyName?: string | null, email?: string | null, phone?: string | null, status: LeadStatus, source: LeadSource, score: number, estimatedValue?: string | null, notes?: string | null, ownerId?: string | null, version: number, updatedAt: string } };

export type DeleteLeadMutationVariables = Exact<{
  id: Scalars['UUID']['input'];
  version: Scalars['Int']['input'];
}>;


export type DeleteLeadMutation = { __typename?: 'Mutation', deleteLead: { __typename?: 'SoftDeleteResult', id: string, deletedAt: string, version?: number | null } };

export type CheckLeadDuplicateMutationVariables = Exact<{
  email?: InputMaybe<Scalars['String']['input']>;
  phone?: InputMaybe<Scalars['String']['input']>;
}>;


export type CheckLeadDuplicateMutation = { __typename?: 'Mutation', checkLeadDuplicate?: { __typename?: 'LeadDuplicateMatch', leadId: string, matchType: LeadDuplicateMatchType, matchedNormalizedEmail?: string | null, matchedNormalizedPhone?: string | null } | null };

export type FindLeadDuplicatesQueryVariables = Exact<{
  email?: InputMaybe<Scalars['String']['input']>;
  phone?: InputMaybe<Scalars['String']['input']>;
}>;


export type FindLeadDuplicatesQuery = { __typename?: 'Query', findLeadDuplicates: Array<{ __typename?: 'CrossEntityLeadDuplicateMatch', entityType: string, entityId: string, matchType: LeadDuplicateMatchType, matchedNormalizedEmail?: string | null, matchedNormalizedPhone?: string | null }> };

export type CsvImportJobQueryVariables = Exact<{
  jobId: Scalars['UUID']['input'];
  statusFilter?: InputMaybe<CsvImportRowStatus>;
  page?: InputMaybe<Scalars['Int']['input']>;
  pageSize?: InputMaybe<Scalars['Int']['input']>;
}>;


export type CsvImportJobQuery = { __typename?: 'Query', csvImportJob: { __typename?: 'CsvImportJob', id: string, status: CsvImportJobStatus, totalRows: number, processedRows: number, createdRows: number, skippedRows: number, mergedRows: number, failedRows: number, errorMessage?: string | null, errorReportStorageKey?: string | null, totalRowCount: number, page: number, pageSize: number, totalPages: number, rows: Array<{ __typename?: 'CsvImportRow', id: string, rowNumber: number, status: CsvImportRowStatus, matchType: CsvImportMatchType, resolution?: CsvImportResolution | null, matchedLeadId?: string | null, matchedContactId?: string | null, errorMessage?: string | null }> } };

export type BulkAssignLeadsMutationVariables = Exact<{
  input: BulkAssignLeadsInput;
}>;


export type BulkAssignLeadsMutation = { __typename?: 'Mutation', bulkAssignLeads: { __typename?: 'BulkLeadOperationResult', total: number, succeeded: number, failed: number, items: Array<{ __typename?: 'BulkLeadItemResult', leadId: string, success: boolean, error?: string | null }> } };

export type BulkTagLeadsMutationVariables = Exact<{
  input: BulkTagLeadsInput;
}>;


export type BulkTagLeadsMutation = { __typename?: 'Mutation', bulkTagLeads: { __typename?: 'BulkLeadOperationResult', total: number, succeeded: number, failed: number, items: Array<{ __typename?: 'BulkLeadItemResult', leadId: string, success: boolean, error?: string | null }> } };

export type BulkSoftDeleteLeadsMutationVariables = Exact<{
  input: BulkSoftDeleteLeadsInput;
}>;


export type BulkSoftDeleteLeadsMutation = { __typename?: 'Mutation', bulkSoftDeleteLeads: { __typename?: 'BulkLeadOperationResult', total: number, succeeded: number, failed: number, items: Array<{ __typename?: 'BulkLeadItemResult', leadId: string, success: boolean, error?: string | null }> } };

export type ConvertLeadToDealMutationVariables = Exact<{
  id: Scalars['UUID']['input'];
  input: ConvertLeadToDealInput;
}>;


export type ConvertLeadToDealMutation = { __typename?: 'Mutation', convertLeadToDeal: { __typename?: 'LeadConversionResult', companyId?: string | null, contactId?: string | null, lead: { __typename?: 'Lead', id: string, status: LeadStatus, convertedAt?: string | null, convertedCompanyId?: string | null, convertedContactId?: string | null, convertedDealId?: string | null, version: number }, deal: { __typename?: 'Deal', id: string, title: string, value: string, currency: string, status: DealStatus, stageId: string, companyId?: string | null, contactId?: string | null, ownerId?: string | null, expectedCloseDate?: string | null, version: number } } };

export type CompaniesQueryVariables = Exact<{
  filter?: InputMaybe<CompanyFilterInput>;
  pagination?: InputMaybe<OffsetPaginationInput>;
}>;


export type CompaniesQuery = { __typename?: 'Query', companies: { __typename?: 'CompanyPage', totalCount: number, page: number, pageSize: number, totalPages: number, items: Array<{ __typename?: 'Company', id: string, name: string, website?: string | null, industry?: string | null, phone?: string | null, address?: string | null, notes?: string | null, ownerId?: string | null, version: number, createdAt: string, updatedAt: string }> } };

export type CompanyByIdQueryVariables = Exact<{
  id: Scalars['UUID']['input'];
}>;


export type CompanyByIdQuery = { __typename?: 'Query', company?: { __typename?: 'Company', id: string, name: string, website?: string | null, industry?: string | null, phone?: string | null, address?: string | null, notes?: string | null, ownerId?: string | null, version: number, createdAt: string, updatedAt: string } | null };

export type CreateCompanyMutationVariables = Exact<{
  input: CreateCompanyInput;
}>;


export type CreateCompanyMutation = { __typename?: 'Mutation', createCompany: { __typename?: 'Company', id: string, name: string, website?: string | null, industry?: string | null, phone?: string | null, address?: string | null, notes?: string | null, ownerId?: string | null, version: number, createdAt: string, updatedAt: string } };

export type UpdateCompanyMutationVariables = Exact<{
  id: Scalars['UUID']['input'];
  input: UpdateCompanyInput;
}>;


export type UpdateCompanyMutation = { __typename?: 'Mutation', updateCompany: { __typename?: 'Company', id: string, name: string, website?: string | null, industry?: string | null, phone?: string | null, address?: string | null, notes?: string | null, ownerId?: string | null, version: number, updatedAt: string } };

export type DeleteCompanyMutationVariables = Exact<{
  id: Scalars['UUID']['input'];
  version: Scalars['Int']['input'];
}>;


export type DeleteCompanyMutation = { __typename?: 'Mutation', deleteCompany: { __typename?: 'SoftDeleteResult', id: string, deletedAt: string, version?: number | null } };

export type ContactsQueryVariables = Exact<{
  filter?: InputMaybe<ContactFilterInput>;
  pagination?: InputMaybe<OffsetPaginationInput>;
}>;


export type ContactsQuery = { __typename?: 'Query', contacts: { __typename?: 'ContactPage', totalCount: number, page: number, pageSize: number, totalPages: number, items: Array<{ __typename?: 'Contact', id: string, firstName: string, lastName: string, email?: string | null, phone?: string | null, jobTitle?: string | null, companyId?: string | null, ownerId?: string | null, version: number, createdAt: string, updatedAt: string, company?: { __typename?: 'Company', id: string, name: string } | null }> } };

export type ContactByIdQueryVariables = Exact<{
  id: Scalars['UUID']['input'];
}>;


export type ContactByIdQuery = { __typename?: 'Query', contact?: { __typename?: 'Contact', id: string, firstName: string, lastName: string, email?: string | null, phone?: string | null, jobTitle?: string | null, companyId?: string | null, ownerId?: string | null, version: number, createdAt: string, updatedAt: string } | null };

export type CreateContactMutationVariables = Exact<{
  input: CreateContactInput;
}>;


export type CreateContactMutation = { __typename?: 'Mutation', createContact: { __typename?: 'Contact', id: string, firstName: string, lastName: string, email?: string | null, phone?: string | null, jobTitle?: string | null, companyId?: string | null, ownerId?: string | null, version: number, createdAt: string, updatedAt: string } };

export type UpdateContactMutationVariables = Exact<{
  id: Scalars['UUID']['input'];
  input: UpdateContactInput;
}>;


export type UpdateContactMutation = { __typename?: 'Mutation', updateContact: { __typename?: 'Contact', id: string, firstName: string, lastName: string, email?: string | null, phone?: string | null, jobTitle?: string | null, companyId?: string | null, ownerId?: string | null, version: number, updatedAt: string } };

export type DeleteContactMutationVariables = Exact<{
  id: Scalars['UUID']['input'];
  version: Scalars['Int']['input'];
}>;


export type DeleteContactMutation = { __typename?: 'Mutation', deleteContact: { __typename?: 'SoftDeleteResult', id: string, deletedAt: string, version?: number | null } };

export type DealsQueryVariables = Exact<{
  filter?: InputMaybe<DealFilterInput>;
  pagination?: InputMaybe<OffsetPaginationInput>;
}>;


export type DealsQuery = { __typename?: 'Query', deals: { __typename?: 'DealPage', totalCount: number, page: number, pageSize: number, totalPages: number, items: Array<{ __typename?: 'Deal', id: string, title: string, value: string, currency: string, status: DealStatus, expectedCloseDate?: string | null, stageId: string, companyId?: string | null, contactId?: string | null, ownerId?: string | null, version: number, createdAt: string, updatedAt: string }> } };

export type DealByIdQueryVariables = Exact<{
  id: Scalars['UUID']['input'];
}>;


export type DealByIdQuery = { __typename?: 'Query', deal?: { __typename?: 'Deal', id: string, title: string, value: string, currency: string, status: DealStatus, expectedCloseDate?: string | null, stageId: string, companyId?: string | null, contactId?: string | null, ownerId?: string | null, version: number, createdAt: string, updatedAt: string } | null };

export type CreateDealMutationVariables = Exact<{
  input: CreateDealInput;
}>;


export type CreateDealMutation = { __typename?: 'Mutation', createDeal: { __typename?: 'Deal', id: string, title: string, value: string, currency: string, status: DealStatus, expectedCloseDate?: string | null, stageId: string, companyId?: string | null, contactId?: string | null, ownerId?: string | null, version: number, createdAt: string, updatedAt: string } };

export type UpdateDealMutationVariables = Exact<{
  id: Scalars['UUID']['input'];
  input: UpdateDealInput;
}>;


export type UpdateDealMutation = { __typename?: 'Mutation', updateDeal: { __typename?: 'Deal', id: string, title: string, value: string, currency: string, status: DealStatus, expectedCloseDate?: string | null, stageId: string, companyId?: string | null, contactId?: string | null, ownerId?: string | null, version: number, updatedAt: string } };

export type DeleteDealMutationVariables = Exact<{
  id: Scalars['UUID']['input'];
  version: Scalars['Int']['input'];
}>;


export type DeleteDealMutation = { __typename?: 'Mutation', deleteDeal: { __typename?: 'SoftDeleteResult', id: string, deletedAt: string, version?: number | null } };

export type ActivitiesQueryVariables = Exact<{
  filter?: InputMaybe<ActivityFilterInput>;
  pagination?: InputMaybe<OffsetPaginationInput>;
}>;


export type ActivitiesQuery = { __typename?: 'Query', activities: { __typename?: 'ActivityPage', totalCount: number, page: number, pageSize: number, totalPages: number, items: Array<{ __typename?: 'Activity', id: string, type: ActivityType, subject: string, body?: string | null, occurredAt: string, dueAt?: string | null, completedAt?: string | null, actorId: string, leadId?: string | null, contactId?: string | null, companyId?: string | null, dealId?: string | null, createdAt: string, updatedAt: string }> } };

export type ActivityByIdQueryVariables = Exact<{
  id: Scalars['UUID']['input'];
}>;


export type ActivityByIdQuery = { __typename?: 'Query', activity?: { __typename?: 'Activity', id: string, type: ActivityType, subject: string, body?: string | null, occurredAt: string, dueAt?: string | null, completedAt?: string | null, actorId: string, leadId?: string | null, contactId?: string | null, companyId?: string | null, dealId?: string | null, createdAt: string, updatedAt: string } | null };

export type CreateActivityMutationVariables = Exact<{
  input: CreateActivityInput;
}>;


export type CreateActivityMutation = { __typename?: 'Mutation', createActivity: { __typename?: 'Activity', id: string, type: ActivityType, subject: string, body?: string | null, occurredAt: string, dueAt?: string | null, completedAt?: string | null, actorId: string, leadId?: string | null, contactId?: string | null, companyId?: string | null, dealId?: string | null, createdAt: string, updatedAt: string } };

export type UpdateActivityMutationVariables = Exact<{
  id: Scalars['UUID']['input'];
  input: UpdateActivityInput;
}>;


export type UpdateActivityMutation = { __typename?: 'Mutation', updateActivity: { __typename?: 'Activity', id: string, type: ActivityType, subject: string, body?: string | null, occurredAt: string, dueAt?: string | null, completedAt?: string | null, actorId: string, leadId?: string | null, contactId?: string | null, companyId?: string | null, dealId?: string | null, updatedAt: string } };

export type MarkActivityCompleteMutationVariables = Exact<{
  id: Scalars['UUID']['input'];
}>;


export type MarkActivityCompleteMutation = { __typename?: 'Mutation', markActivityComplete: { __typename?: 'Activity', id: string, completedAt?: string | null, actorId: string, updatedAt: string } };

export type DeleteActivityMutationVariables = Exact<{
  id: Scalars['UUID']['input'];
}>;


export type DeleteActivityMutation = { __typename?: 'Mutation', deleteActivity: { __typename?: 'SoftDeleteResult', id: string, deletedAt: string } };

export type Phase3ActivityFieldsFragment = { __typename?: 'Activity', id: string, type: ActivityType, subject: string, outcome?: string | null, body?: string | null, metadataJson?: Record<string, unknown> | null, occurredAt: string, editedAt?: string | null, dueAt?: string | null, completedAt?: string | null, actorId: string, leadId?: string | null, contactId?: string | null, companyId?: string | null, dealId?: string | null, actor?: { __typename?: 'User', id: string, fullName: string } | null };

export type Phase3AttachmentFieldsFragment = { __typename?: 'Attachment', id: string, originalFilename: string, mimeType: string, sizeBytes: number, uploadedById: string, createdAt: string, uploadedBy?: { __typename?: 'User', id: string, fullName: string } | null };

export type Company360QueryVariables = Exact<{
  id: Scalars['UUID']['input'];
}>;


export type Company360Query = { __typename?: 'Query', company360?: { __typename?: 'Company360', openTasksCount: number, company: { __typename?: 'Company', id: string, name: string, website?: string | null, industry?: string | null, phone?: string | null, address?: string | null, notes?: string | null, lifecycleStatus: CompanyLifecycleStatus, contractStartDate?: string | null, contractEndDate?: string | null, expectedRenewalAmount?: string | null, renewalAlertTierSent?: string | null, ownerId?: string | null, version: number, createdAt: string, updatedAt: string, owner?: { __typename?: 'User', id: string, fullName: string } | null }, contacts: Array<{ __typename?: 'Contact', id: string, firstName: string, lastName: string, email?: string | null, phone?: string | null, jobTitle?: string | null, owner?: { __typename?: 'User', id: string, fullName: string } | null }>, deals: Array<{ __typename?: 'Deal', id: string, title: string, value: string, amount?: string | null, currency: string, status: DealStatus, stageId: string, expectedCloseDate?: string | null, stage?: { __typename?: 'PipelineStage', id: string, name: string, color: string } | null, owner?: { __typename?: 'User', id: string, fullName: string } | null }>, attachments: Array<{ __typename?: 'Attachment', id: string, originalFilename: string, mimeType: string, sizeBytes: number, uploadedById: string, createdAt: string, uploadedBy?: { __typename?: 'User', id: string, fullName: string } | null }>, timeline: { __typename?: 'ActivityTimelinePage', totalCount: number, pageInfo: { __typename?: 'CursorPageInfo', hasNextPage: boolean, endCursor?: string | null }, items: Array<{ __typename?: 'Activity', id: string, type: ActivityType, subject: string, outcome?: string | null, body?: string | null, metadataJson?: Record<string, unknown> | null, occurredAt: string, editedAt?: string | null, dueAt?: string | null, completedAt?: string | null, actorId: string, leadId?: string | null, contactId?: string | null, companyId?: string | null, dealId?: string | null, actor?: { __typename?: 'User', id: string, fullName: string } | null }> } } | null };

export type Contact360QueryVariables = Exact<{
  id: Scalars['UUID']['input'];
}>;


export type Contact360Query = { __typename?: 'Query', contact360?: { __typename?: 'Contact360', openTasksCount: number, contact: { __typename?: 'Contact', id: string, firstName: string, lastName: string, email?: string | null, phone?: string | null, jobTitle?: string | null, companyId?: string | null, ownerId?: string | null, version: number, createdAt: string, updatedAt: string, owner?: { __typename?: 'User', id: string, fullName: string } | null }, company?: { __typename?: 'Company', id: string, name: string, website?: string | null, industry?: string | null, phone?: string | null } | null, deals: Array<{ __typename?: 'Deal', id: string, title: string, value: string, amount?: string | null, currency: string, status: DealStatus, stageId: string, expectedCloseDate?: string | null, stage?: { __typename?: 'PipelineStage', id: string, name: string, color: string } | null }>, attachments: Array<{ __typename?: 'Attachment', id: string, originalFilename: string, mimeType: string, sizeBytes: number, uploadedById: string, createdAt: string, uploadedBy?: { __typename?: 'User', id: string, fullName: string } | null }>, timeline: { __typename?: 'ActivityTimelinePage', totalCount: number, pageInfo: { __typename?: 'CursorPageInfo', hasNextPage: boolean, endCursor?: string | null }, items: Array<{ __typename?: 'Activity', id: string, type: ActivityType, subject: string, outcome?: string | null, body?: string | null, metadataJson?: Record<string, unknown> | null, occurredAt: string, editedAt?: string | null, dueAt?: string | null, completedAt?: string | null, actorId: string, leadId?: string | null, contactId?: string | null, companyId?: string | null, dealId?: string | null, actor?: { __typename?: 'User', id: string, fullName: string } | null }> } } | null };

export type ActivityTimelineQueryVariables = Exact<{
  entityType: ActivityEntityType;
  entityId: Scalars['UUID']['input'];
  types?: InputMaybe<Array<ActivityType> | ActivityType>;
  cursor?: InputMaybe<Scalars['String']['input']>;
  limit?: InputMaybe<Scalars['Int']['input']>;
}>;


export type ActivityTimelineQuery = { __typename?: 'Query', activities: { __typename?: 'ActivityPage', totalCount: number, pageInfo?: { __typename?: 'CursorPageInfo', hasNextPage: boolean, endCursor?: string | null } | null, items: Array<{ __typename?: 'Activity', id: string, type: ActivityType, subject: string, outcome?: string | null, body?: string | null, metadataJson?: Record<string, unknown> | null, occurredAt: string, editedAt?: string | null, dueAt?: string | null, completedAt?: string | null, actorId: string, leadId?: string | null, contactId?: string | null, companyId?: string | null, dealId?: string | null, actor?: { __typename?: 'User', id: string, fullName: string } | null }> } };

export type LogActivityMutationVariables = Exact<{
  input: LogActivityInput;
}>;


export type LogActivityMutation = { __typename?: 'Mutation', logActivity: { __typename?: 'Activity', id: string, type: ActivityType, subject: string, outcome?: string | null, body?: string | null, metadataJson?: Record<string, unknown> | null, occurredAt: string, editedAt?: string | null, dueAt?: string | null, completedAt?: string | null, actorId: string, leadId?: string | null, contactId?: string | null, companyId?: string | null, dealId?: string | null, actor?: { __typename?: 'User', id: string, fullName: string } | null } };

export type UpdateActivityNoteMutationVariables = Exact<{
  id: Scalars['UUID']['input'];
  input: UpdateActivityNoteInput;
}>;


export type UpdateActivityNoteMutation = { __typename?: 'Mutation', updateActivityNote: { __typename?: 'Activity', id: string, type: ActivityType, subject: string, outcome?: string | null, body?: string | null, metadataJson?: Record<string, unknown> | null, occurredAt: string, editedAt?: string | null, dueAt?: string | null, completedAt?: string | null, actorId: string, leadId?: string | null, contactId?: string | null, companyId?: string | null, dealId?: string | null, actor?: { __typename?: 'User', id: string, fullName: string } | null } };

export type SoftDeleteActivityMutationVariables = Exact<{
  id: Scalars['UUID']['input'];
}>;


export type SoftDeleteActivityMutation = { __typename?: 'Mutation', softDeleteActivity: { __typename?: 'SoftDeleteResult', id: string, deletedAt: string } };

export type SoftDeleteAttachmentMutationVariables = Exact<{
  id: Scalars['UUID']['input'];
}>;


export type SoftDeleteAttachmentMutation = { __typename?: 'Mutation', softDeleteAttachment: { __typename?: 'SoftDeleteResult', id: string, deletedAt: string } };

export type SoftDeleteCompanyMutationVariables = Exact<{
  id: Scalars['UUID']['input'];
  version: Scalars['Int']['input'];
}>;


export type SoftDeleteCompanyMutation = { __typename?: 'Mutation', softDeleteCompany: { __typename?: 'SoftDeleteResult', id: string, deletedAt: string, version?: number | null } };

export type SoftDeleteContactMutationVariables = Exact<{
  id: Scalars['UUID']['input'];
  version: Scalars['Int']['input'];
}>;


export type SoftDeleteContactMutation = { __typename?: 'Mutation', softDeleteContact: { __typename?: 'SoftDeleteResult', id: string, deletedAt: string, version?: number | null } };

export type GlobalSearchQueryVariables = Exact<{
  query: Scalars['String']['input'];
  limitPerType?: InputMaybe<Scalars['Int']['input']>;
}>;


export type GlobalSearchQuery = { __typename?: 'Query', globalSearch: { __typename?: 'GlobalSearchResult', query: string, leads: Array<{ __typename?: 'GlobalSearchItem', id: string, entityType: SearchEntityType, title: string, subtitle?: string | null, href: string, score: number }>, contacts: Array<{ __typename?: 'GlobalSearchItem', id: string, entityType: SearchEntityType, title: string, subtitle?: string | null, href: string, score: number }>, companies: Array<{ __typename?: 'GlobalSearchItem', id: string, entityType: SearchEntityType, title: string, subtitle?: string | null, href: string, score: number }>, deals: Array<{ __typename?: 'GlobalSearchItem', id: string, entityType: SearchEntityType, title: string, subtitle?: string | null, href: string, score: number }> } };

export type SavedViewsQueryVariables = Exact<{
  entityType: SavedViewEntityType;
}>;


export type SavedViewsQuery = { __typename?: 'Query', savedViews: Array<{ __typename?: 'SavedView', id: string, organizationId: string, createdById: string, entityType: SavedViewEntityType, name: string, filtersJson: Record<string, unknown>, sortJson: Record<string, unknown>, columnsJson?: Array<string> | null, isShared: boolean, isSystemPreset: boolean, createdAt: string, updatedAt: string }> };

export type CreateSavedViewMutationVariables = Exact<{
  input: CreateSavedViewInput;
}>;


export type CreateSavedViewMutation = { __typename?: 'Mutation', createSavedView: { __typename?: 'SavedView', id: string, name: string, entityType: SavedViewEntityType, filtersJson: Record<string, unknown>, sortJson: Record<string, unknown>, columnsJson?: Array<string> | null, isShared: boolean, isSystemPreset: boolean } };

export type UpdateSavedViewMutationVariables = Exact<{
  id: Scalars['UUID']['input'];
  input: UpdateSavedViewInput;
}>;


export type UpdateSavedViewMutation = { __typename?: 'Mutation', updateSavedView: { __typename?: 'SavedView', id: string, name: string, filtersJson: Record<string, unknown>, sortJson: Record<string, unknown>, columnsJson?: Array<string> | null, isShared: boolean } };

export type DeleteSavedViewMutationVariables = Exact<{
  id: Scalars['UUID']['input'];
}>;


export type DeleteSavedViewMutation = { __typename?: 'Mutation', deleteSavedView: { __typename?: 'DeleteSavedViewResult', id: string, deleted: boolean } };

export type Phase4DealCardFieldsFragment = { __typename?: 'Deal', id: string, organizationId: string, title: string, value: string, amount?: string | null, currency: string, exchangeRateToBase?: string | null, baseAmount?: string | null, status: DealStatus, expectedCloseDate?: string | null, stageId: string, position?: string | null, stageEnteredAt?: string | null, closedAt?: string | null, winLossReasonId?: string | null, winLossNote?: string | null, lastActivityAt?: string | null, isAtRisk: boolean, atRiskReason?: string | null, companyId?: string | null, contactId?: string | null, ownerId?: string | null, version: number, createdAt: string, updatedAt: string, company?: { __typename?: 'Company', id: string, name: string } | null, contact?: { __typename?: 'Contact', id: string, firstName: string, lastName: string, email?: string | null } | null, owner?: { __typename?: 'User', id: string, fullName: string } | null };

export type Phase4NotificationFieldsFragment = { __typename?: 'Notification', id: string, organizationId: string, recipientId: string, actorId?: string | null, type: NotificationType, title: string, body: string, entityType?: string | null, entityId?: string | null, actionUrl?: string | null, isRead: boolean, readAt?: string | null, createdAt: string, actor?: { __typename?: 'User', id: string, fullName: string } | null };

export type PipelineBoardQueryVariables = Exact<{
  filters?: InputMaybe<PipelineBoardFilterInput>;
}>;


export type PipelineBoardQuery = { __typename?: 'Query', pipelineBoard: { __typename?: 'PipelineBoard', defaultCurrency: string, stages: Array<{ __typename?: 'PipelineBoardStage', dealCount: number, totalAmountBase: string, weightedAmountBase: string, stage: { __typename?: 'PipelineStage', id: string, name: string, slug: string, order: number, winProbability: string, color: string, isInitialQualified: boolean, isClosed: boolean, isWon: boolean, isActive: boolean }, deals: { __typename?: 'StageDealsPage', totalCount: number, items: Array<{ __typename?: 'Deal', id: string, organizationId: string, title: string, value: string, amount?: string | null, currency: string, exchangeRateToBase?: string | null, baseAmount?: string | null, status: DealStatus, expectedCloseDate?: string | null, stageId: string, position?: string | null, stageEnteredAt?: string | null, closedAt?: string | null, winLossReasonId?: string | null, winLossNote?: string | null, lastActivityAt?: string | null, isAtRisk: boolean, atRiskReason?: string | null, companyId?: string | null, contactId?: string | null, ownerId?: string | null, version: number, createdAt: string, updatedAt: string, company?: { __typename?: 'Company', id: string, name: string } | null, contact?: { __typename?: 'Contact', id: string, firstName: string, lastName: string, email?: string | null } | null, owner?: { __typename?: 'User', id: string, fullName: string } | null }>, pageInfo: { __typename?: 'CursorPageInfo', hasNextPage: boolean, endCursor?: string | null } } }> } };

export type StageDealsQueryVariables = Exact<{
  stageId: Scalars['UUID']['input'];
  filters?: InputMaybe<PipelineBoardFilterInput>;
  cursor?: InputMaybe<Scalars['String']['input']>;
  limit?: InputMaybe<Scalars['Int']['input']>;
}>;


export type StageDealsQuery = { __typename?: 'Query', stageDeals: { __typename?: 'StageDealsPage', totalCount: number, items: Array<{ __typename?: 'Deal', id: string, organizationId: string, title: string, value: string, amount?: string | null, currency: string, exchangeRateToBase?: string | null, baseAmount?: string | null, status: DealStatus, expectedCloseDate?: string | null, stageId: string, position?: string | null, stageEnteredAt?: string | null, closedAt?: string | null, winLossReasonId?: string | null, winLossNote?: string | null, lastActivityAt?: string | null, isAtRisk: boolean, atRiskReason?: string | null, companyId?: string | null, contactId?: string | null, ownerId?: string | null, version: number, createdAt: string, updatedAt: string, company?: { __typename?: 'Company', id: string, name: string } | null, contact?: { __typename?: 'Contact', id: string, firstName: string, lastName: string, email?: string | null } | null, owner?: { __typename?: 'User', id: string, fullName: string } | null }>, pageInfo: { __typename?: 'CursorPageInfo', hasNextPage: boolean, endCursor?: string | null } } };

export type DealWorkspaceQueryVariables = Exact<{
  id: Scalars['UUID']['input'];
}>;


export type DealWorkspaceQuery = { __typename?: 'Query', deal?: { __typename?: 'Deal', id: string, organizationId: string, title: string, value: string, amount?: string | null, currency: string, exchangeRateToBase?: string | null, baseAmount?: string | null, status: DealStatus, expectedCloseDate?: string | null, stageId: string, position?: string | null, stageEnteredAt?: string | null, closedAt?: string | null, winLossReasonId?: string | null, winLossNote?: string | null, lastActivityAt?: string | null, isAtRisk: boolean, atRiskReason?: string | null, companyId?: string | null, contactId?: string | null, ownerId?: string | null, version: number, createdAt: string, updatedAt: string, stage?: { __typename?: 'PipelineStage', id: string, name: string, slug: string, order: number, winProbability: string, color: string, isClosed: boolean, isWon: boolean } | null, winLossReason?: { __typename?: 'WinLossReason', id: string, type: WinLossType, label: string } | null, stageHistory: Array<{ __typename?: 'DealStageHistory', id: string, fromStageId?: string | null, toStageId: string, movedById?: string | null, durationInPreviousStageSeconds?: number | null, note?: string | null, movedAt: string, fromStage?: { __typename?: 'PipelineStage', id: string, name: string, color: string } | null, toStage?: { __typename?: 'PipelineStage', id: string, name: string, color: string } | null, movedBy?: { __typename?: 'User', id: string, fullName: string } | null }>, attachments: Array<{ __typename?: 'Attachment', id: string, originalFilename: string, mimeType: string, sizeBytes: number, uploadedById: string, createdAt: string, uploadedBy?: { __typename?: 'User', id: string, fullName: string } | null }>, timeline: { __typename?: 'ActivityTimelinePage', totalCount: number, items: Array<{ __typename?: 'Activity', id: string, type: ActivityType, subject: string, outcome?: string | null, body?: string | null, metadataJson?: Record<string, unknown> | null, occurredAt: string, editedAt?: string | null, dueAt?: string | null, completedAt?: string | null, actorId: string, leadId?: string | null, contactId?: string | null, companyId?: string | null, dealId?: string | null, actor?: { __typename?: 'User', id: string, fullName: string } | null }>, pageInfo: { __typename?: 'CursorPageInfo', hasNextPage: boolean, endCursor?: string | null } }, company?: { __typename?: 'Company', id: string, name: string } | null, contact?: { __typename?: 'Contact', id: string, firstName: string, lastName: string, email?: string | null } | null, owner?: { __typename?: 'User', id: string, fullName: string } | null } | null };

export type MoveDealStageMutationVariables = Exact<{
  input: MoveDealStageInput;
}>;


export type MoveDealStageMutation = { __typename?: 'Mutation', moveDealStage: { __typename?: 'MoveDealStagePayload', deal: { __typename?: 'Deal', id: string, organizationId: string, title: string, value: string, amount?: string | null, currency: string, exchangeRateToBase?: string | null, baseAmount?: string | null, status: DealStatus, expectedCloseDate?: string | null, stageId: string, position?: string | null, stageEnteredAt?: string | null, closedAt?: string | null, winLossReasonId?: string | null, winLossNote?: string | null, lastActivityAt?: string | null, isAtRisk: boolean, atRiskReason?: string | null, companyId?: string | null, contactId?: string | null, ownerId?: string | null, version: number, createdAt: string, updatedAt: string, company?: { __typename?: 'Company', id: string, name: string } | null, contact?: { __typename?: 'Contact', id: string, firstName: string, lastName: string, email?: string | null } | null, owner?: { __typename?: 'User', id: string, fullName: string } | null }, stageHistory?: { __typename?: 'DealStageHistory', id: string, fromStageId?: string | null, toStageId: string, durationInPreviousStageSeconds?: number | null, note?: string | null, movedAt: string } | null } };

export type SoftDeleteDealMutationVariables = Exact<{
  id: Scalars['UUID']['input'];
  version: Scalars['Int']['input'];
}>;


export type SoftDeleteDealMutation = { __typename?: 'Mutation', softDeleteDeal: { __typename?: 'SoftDeleteResult', id: string, deletedAt: string, version?: number | null } };

export type NotificationsQueryVariables = Exact<{
  unreadOnly?: InputMaybe<Scalars['Boolean']['input']>;
  cursor?: InputMaybe<Scalars['String']['input']>;
  limit?: InputMaybe<Scalars['Int']['input']>;
}>;


export type NotificationsQuery = { __typename?: 'Query', notifications: { __typename?: 'NotificationPage', totalCount: number, items: Array<{ __typename?: 'Notification', id: string, organizationId: string, recipientId: string, actorId?: string | null, type: NotificationType, title: string, body: string, entityType?: string | null, entityId?: string | null, actionUrl?: string | null, isRead: boolean, readAt?: string | null, createdAt: string, actor?: { __typename?: 'User', id: string, fullName: string } | null }>, pageInfo: { __typename?: 'CursorPageInfo', hasNextPage: boolean, endCursor?: string | null } } };

export type UnreadNotificationCountQueryVariables = Exact<{ [key: string]: never; }>;


export type UnreadNotificationCountQuery = { __typename?: 'Query', unreadNotificationCount: number };

export type MarkNotificationReadMutationVariables = Exact<{
  id: Scalars['UUID']['input'];
}>;


export type MarkNotificationReadMutation = { __typename?: 'Mutation', markNotificationRead: { __typename?: 'Notification', id: string, organizationId: string, recipientId: string, actorId?: string | null, type: NotificationType, title: string, body: string, entityType?: string | null, entityId?: string | null, actionUrl?: string | null, isRead: boolean, readAt?: string | null, createdAt: string, actor?: { __typename?: 'User', id: string, fullName: string } | null } };

export type MarkAllNotificationsReadMutationVariables = Exact<{ [key: string]: never; }>;


export type MarkAllNotificationsReadMutation = { __typename?: 'Mutation', markAllNotificationsRead: number };

export type Phase5RoutingRuleFieldsFragment = { __typename?: 'RoutingRule', id: string, organizationId: string, name: string, isActive: boolean, priority: number, strategy: RoutingStrategy, eligibleUserIdsJson: Array<string>, lastAssignedIndex: number, lastAssignedUserId?: string | null, respectMaxActiveLeads: boolean, fallbackManagerId?: string | null, createdAt: string, updatedAt: string, matchConditionsJson?: { __typename?: 'RoutingMatchConditions', sources?: Array<LeadSource> | null } | null, lastAssignedUser?: { __typename?: 'User', id: string, fullName: string } | null, fallbackManager?: { __typename?: 'User', id: string, fullName: string } | null };

export type Phase5TaskFieldsFragment = { __typename?: 'Task', id: string, organizationId: string, title: string, description?: string | null, type: TaskType, priority: TaskPriority, status: TaskStatus, dueAt: string, reminderMinutesBefore?: number | null, reminderSentAt?: string | null, overdueAlertSentAt?: string | null, assigneeId: string, createdById: string, leadId?: string | null, contactId?: string | null, companyId?: string | null, dealId?: string | null, completedAt?: string | null, version: number, createdAt: string, updatedAt: string, assignee?: { __typename?: 'User', id: string, fullName: string } | null, createdBy?: { __typename?: 'User', id: string, fullName: string } | null, lead?: { __typename?: 'Lead', id: string, firstName: string, lastName: string } | null, contact?: { __typename?: 'Contact', id: string, firstName: string, lastName: string } | null, company?: { __typename?: 'Company', id: string, name: string } | null, deal?: { __typename?: 'Deal', id: string, title: string } | null };

export type Phase5QuotaProgressFieldsFragment = { __typename?: 'QuotaProgress', achievedAmountBase: string, targetAmountBase: string, remainingGapBase: string, attainmentPercent: string, expectedPacePercent: string, wonDealsCount: number, quota: { __typename?: 'SalesQuota', id: string, organizationId: string, userId?: string | null, scope: QuotaScope, periodType: QuotaPeriodType, periodStart: string, periodEnd: string, targetAmount: string, currency: string, createdAt: string, updatedAt: string, user?: { __typename?: 'User', id: string, fullName: string, role: UserRole } | null } };

export type RoutingRulesQueryVariables = Exact<{ [key: string]: never; }>;


export type RoutingRulesQuery = { __typename?: 'Query', routingRules: Array<{ __typename?: 'RoutingRule', id: string, organizationId: string, name: string, isActive: boolean, priority: number, strategy: RoutingStrategy, eligibleUserIdsJson: Array<string>, lastAssignedIndex: number, lastAssignedUserId?: string | null, respectMaxActiveLeads: boolean, fallbackManagerId?: string | null, createdAt: string, updatedAt: string, matchConditionsJson?: { __typename?: 'RoutingMatchConditions', sources?: Array<LeadSource> | null } | null, lastAssignedUser?: { __typename?: 'User', id: string, fullName: string } | null, fallbackManager?: { __typename?: 'User', id: string, fullName: string } | null }> };

export type UpsertRoutingRuleMutationVariables = Exact<{
  input: UpsertRoutingRuleInput;
}>;


export type UpsertRoutingRuleMutation = { __typename?: 'Mutation', upsertRoutingRule: { __typename?: 'RoutingRule', id: string, organizationId: string, name: string, isActive: boolean, priority: number, strategy: RoutingStrategy, eligibleUserIdsJson: Array<string>, lastAssignedIndex: number, lastAssignedUserId?: string | null, respectMaxActiveLeads: boolean, fallbackManagerId?: string | null, createdAt: string, updatedAt: string, matchConditionsJson?: { __typename?: 'RoutingMatchConditions', sources?: Array<LeadSource> | null } | null, lastAssignedUser?: { __typename?: 'User', id: string, fullName: string } | null, fallbackManager?: { __typename?: 'User', id: string, fullName: string } | null } };

export type ToggleMyRoutingAvailabilityMutationVariables = Exact<{
  isAvailable: Scalars['Boolean']['input'];
}>;


export type ToggleMyRoutingAvailabilityMutation = { __typename?: 'Mutation', toggleMyRoutingAvailability: { __typename?: 'User', id: string, isAvailableForRouting: boolean } };

export type ReassignLeadOwnerMutationVariables = Exact<{
  leadId: Scalars['UUID']['input'];
  newOwnerId: Scalars['UUID']['input'];
  reason?: InputMaybe<Scalars['String']['input']>;
}>;


export type ReassignLeadOwnerMutation = { __typename?: 'Mutation', reassignLeadOwner: { __typename?: 'Lead', id: string, ownerId?: string | null } };

export type TasksQueryVariables = Exact<{
  filter?: InputMaybe<TaskFilterInput>;
  pagination?: InputMaybe<OffsetPaginationInput>;
}>;


export type TasksQuery = { __typename?: 'Query', tasks: { __typename?: 'TaskPage', totalCount: number, page: number, pageSize: number, totalPages: number, items: Array<{ __typename?: 'Task', id: string, organizationId: string, title: string, description?: string | null, type: TaskType, priority: TaskPriority, status: TaskStatus, dueAt: string, reminderMinutesBefore?: number | null, reminderSentAt?: string | null, overdueAlertSentAt?: string | null, assigneeId: string, createdById: string, leadId?: string | null, contactId?: string | null, companyId?: string | null, dealId?: string | null, completedAt?: string | null, version: number, createdAt: string, updatedAt: string, assignee?: { __typename?: 'User', id: string, fullName: string } | null, createdBy?: { __typename?: 'User', id: string, fullName: string } | null, lead?: { __typename?: 'Lead', id: string, firstName: string, lastName: string } | null, contact?: { __typename?: 'Contact', id: string, firstName: string, lastName: string } | null, company?: { __typename?: 'Company', id: string, name: string } | null, deal?: { __typename?: 'Deal', id: string, title: string } | null }> } };

export type CreateTaskMutationVariables = Exact<{
  input: CreateTaskInput;
}>;


export type CreateTaskMutation = { __typename?: 'Mutation', createTask: { __typename?: 'Task', id: string, organizationId: string, title: string, description?: string | null, type: TaskType, priority: TaskPriority, status: TaskStatus, dueAt: string, reminderMinutesBefore?: number | null, reminderSentAt?: string | null, overdueAlertSentAt?: string | null, assigneeId: string, createdById: string, leadId?: string | null, contactId?: string | null, companyId?: string | null, dealId?: string | null, completedAt?: string | null, version: number, createdAt: string, updatedAt: string, assignee?: { __typename?: 'User', id: string, fullName: string } | null, createdBy?: { __typename?: 'User', id: string, fullName: string } | null, lead?: { __typename?: 'Lead', id: string, firstName: string, lastName: string } | null, contact?: { __typename?: 'Contact', id: string, firstName: string, lastName: string } | null, company?: { __typename?: 'Company', id: string, name: string } | null, deal?: { __typename?: 'Deal', id: string, title: string } | null } };

export type UpdateTaskMutationVariables = Exact<{
  id: Scalars['UUID']['input'];
  input: UpdateTaskInput;
}>;


export type UpdateTaskMutation = { __typename?: 'Mutation', updateTask: { __typename?: 'Task', id: string, organizationId: string, title: string, description?: string | null, type: TaskType, priority: TaskPriority, status: TaskStatus, dueAt: string, reminderMinutesBefore?: number | null, reminderSentAt?: string | null, overdueAlertSentAt?: string | null, assigneeId: string, createdById: string, leadId?: string | null, contactId?: string | null, companyId?: string | null, dealId?: string | null, completedAt?: string | null, version: number, createdAt: string, updatedAt: string, assignee?: { __typename?: 'User', id: string, fullName: string } | null, createdBy?: { __typename?: 'User', id: string, fullName: string } | null, lead?: { __typename?: 'Lead', id: string, firstName: string, lastName: string } | null, contact?: { __typename?: 'Contact', id: string, firstName: string, lastName: string } | null, company?: { __typename?: 'Company', id: string, name: string } | null, deal?: { __typename?: 'Deal', id: string, title: string } | null } };

export type CompleteTaskMutationVariables = Exact<{
  id: Scalars['UUID']['input'];
  completionNote?: InputMaybe<Scalars['String']['input']>;
}>;


export type CompleteTaskMutation = { __typename?: 'Mutation', completeTask: { __typename?: 'Task', id: string, organizationId: string, title: string, description?: string | null, type: TaskType, priority: TaskPriority, status: TaskStatus, dueAt: string, reminderMinutesBefore?: number | null, reminderSentAt?: string | null, overdueAlertSentAt?: string | null, assigneeId: string, createdById: string, leadId?: string | null, contactId?: string | null, companyId?: string | null, dealId?: string | null, completedAt?: string | null, version: number, createdAt: string, updatedAt: string, assignee?: { __typename?: 'User', id: string, fullName: string } | null, createdBy?: { __typename?: 'User', id: string, fullName: string } | null, lead?: { __typename?: 'Lead', id: string, firstName: string, lastName: string } | null, contact?: { __typename?: 'Contact', id: string, firstName: string, lastName: string } | null, company?: { __typename?: 'Company', id: string, name: string } | null, deal?: { __typename?: 'Deal', id: string, title: string } | null } };

export type SoftDeleteTaskMutationVariables = Exact<{
  id: Scalars['UUID']['input'];
  version: Scalars['Int']['input'];
}>;


export type SoftDeleteTaskMutation = { __typename?: 'Mutation', softDeleteTask: { __typename?: 'SoftDeleteResult', id: string, deletedAt: string, version?: number | null } };

export type MyQuotaProgressQueryVariables = Exact<{
  periodType?: InputMaybe<QuotaPeriodType>;
}>;


export type MyQuotaProgressQuery = { __typename?: 'Query', myQuotaProgress: Array<{ __typename?: 'QuotaProgress', achievedAmountBase: string, targetAmountBase: string, remainingGapBase: string, attainmentPercent: string, expectedPacePercent: string, wonDealsCount: number, quota: { __typename?: 'SalesQuota', id: string, organizationId: string, userId?: string | null, scope: QuotaScope, periodType: QuotaPeriodType, periodStart: string, periodEnd: string, targetAmount: string, currency: string, createdAt: string, updatedAt: string, user?: { __typename?: 'User', id: string, fullName: string, role: UserRole } | null } }> };

export type QuotaLeaderboardQueryVariables = Exact<{
  periodType?: InputMaybe<QuotaPeriodType>;
  periodStart?: InputMaybe<Scalars['Date']['input']>;
}>;


export type QuotaLeaderboardQuery = { __typename?: 'Query', quotaLeaderboard: Array<{ __typename?: 'QuotaProgress', achievedAmountBase: string, targetAmountBase: string, remainingGapBase: string, attainmentPercent: string, expectedPacePercent: string, wonDealsCount: number, quota: { __typename?: 'SalesQuota', id: string, organizationId: string, userId?: string | null, scope: QuotaScope, periodType: QuotaPeriodType, periodStart: string, periodEnd: string, targetAmount: string, currency: string, createdAt: string, updatedAt: string, user?: { __typename?: 'User', id: string, fullName: string, role: UserRole } | null } }> };

export type UpsertSalesQuotaMutationVariables = Exact<{
  input: UpsertSalesQuotaInput;
}>;


export type UpsertSalesQuotaMutation = { __typename?: 'Mutation', upsertSalesQuota: { __typename?: 'SalesQuota', id: string, userId?: string | null, scope: QuotaScope, periodType: QuotaPeriodType, periodStart: string, periodEnd: string, targetAmount: string, currency: string } };

export type DeleteSalesQuotaMutationVariables = Exact<{
  id: Scalars['UUID']['input'];
}>;


export type DeleteSalesQuotaMutation = { __typename?: 'Mutation', deleteSalesQuota: boolean };

export type CatalogItemsQueryVariables = Exact<{
  filter?: InputMaybe<CatalogItemFilterInput>;
  pagination?: InputMaybe<OffsetPaginationInput>;
}>;


export type CatalogItemsQuery = { __typename?: 'Query', catalogItems: { __typename?: 'CatalogItemPage', totalCount: number, page: number, pageSize: number, totalPages: number, items: Array<{ __typename?: 'CatalogItem', id: string, organizationId: string, sku: string, name: string, description?: string | null, category?: string | null, unit: string, unitPrice: string, currency: string, defaultTaxRate: string, maxDiscountPercent: string, isActive: boolean, version: number, createdAt: string, updatedAt: string }> } };

export type CreateCatalogItemMutationVariables = Exact<{
  input: CreateCatalogItemInput;
}>;


export type CreateCatalogItemMutation = { __typename?: 'Mutation', createCatalogItem: { __typename?: 'CatalogItem', id: string, sku: string, name: string, unitPrice: string, currency: string, defaultTaxRate: string, maxDiscountPercent: string, isActive: boolean, version: number } };

export type UpdateCatalogItemMutationVariables = Exact<{
  id: Scalars['UUID']['input'];
  input: UpdateCatalogItemInput;
}>;


export type UpdateCatalogItemMutation = { __typename?: 'Mutation', updateCatalogItem: { __typename?: 'CatalogItem', id: string, sku: string, name: string, unitPrice: string, currency: string, defaultTaxRate: string, maxDiscountPercent: string, isActive: boolean, version: number } };

export type SoftDeleteCatalogItemMutationVariables = Exact<{
  id: Scalars['UUID']['input'];
  version: Scalars['Int']['input'];
}>;


export type SoftDeleteCatalogItemMutation = { __typename?: 'Mutation', softDeleteCatalogItem: { __typename?: 'SoftDeleteResult', id: string, deletedAt: string } };

export type QuotationsByDealQueryVariables = Exact<{
  dealId: Scalars['UUID']['input'];
}>;


export type QuotationsByDealQuery = { __typename?: 'Query', quotationsByDeal: Array<{ __typename?: 'Quotation', id: string, quoteGroupId: string, quoteNumber: string, version: number, publicShareToken?: string | null, dealId: string, companyId?: string | null, contactId?: string | null, status: QuotationStatus, currency: string, exchangeRateToBase: string, subtotal: string, discountTotal: string, taxTotal: string, grandTotal: string, grandTotalBase: string, validUntil?: string | null, paymentTerms?: string | null, notes?: string | null, syncDealAmount: boolean, createdAt: string, updatedAt: string, createdBy?: { __typename?: 'User', id: string, fullName: string } | null, lineItems: Array<{ __typename?: 'QuotationLineItem', id: string, catalogItemId?: string | null, sortOrder: number, skuSnapshot?: string | null, nameSnapshot: string, descriptionSnapshot?: string | null, unitSnapshot: string, quantity: string, unitPrice: string, discountPercent: string, taxRate: string, lineSubtotal: string, lineDiscount: string, lineTax: string, lineTotal: string }> }> };

export type CreateQuotationMutationVariables = Exact<{
  input: CreateQuotationInput;
}>;


export type CreateQuotationMutation = { __typename?: 'Mutation', createQuotation: { __typename?: 'Quotation', id: string, quoteNumber: string, version: number, status: QuotationStatus, grandTotal: string, currency: string } };

export type ReviseQuotationMutationVariables = Exact<{
  input: ReviseQuotationInput;
}>;


export type ReviseQuotationMutation = { __typename?: 'Mutation', reviseQuotation: { __typename?: 'Quotation', id: string, quoteNumber: string, version: number, status: QuotationStatus, grandTotal: string, currency: string } };

export type UpdateQuotationStatusMutationVariables = Exact<{
  id: Scalars['UUID']['input'];
  status: QuotationStatus;
}>;


export type UpdateQuotationStatusMutation = { __typename?: 'Mutation', updateQuotationStatus: { __typename?: 'Quotation', id: string, status: QuotationStatus } };

export type GenerateQuotationShareTokenMutationVariables = Exact<{
  id: Scalars['UUID']['input'];
}>;


export type GenerateQuotationShareTokenMutation = { __typename?: 'Mutation', generateQuotationShareToken: { __typename?: 'Quotation', id: string, publicShareToken?: string | null } };

export type SoftDeleteQuotationMutationVariables = Exact<{
  id: Scalars['UUID']['input'];
}>;


export type SoftDeleteQuotationMutation = { __typename?: 'Mutation', softDeleteQuotation: { __typename?: 'SoftDeleteResult', id: string, deletedAt: string } };

export type WebLeadFormsQueryVariables = Exact<{ [key: string]: never; }>;


export type WebLeadFormsQuery = { __typename?: 'Query', webLeadForms: Array<{ __typename?: 'WebLeadForm', id: string, name: string, publicKey: string, webhookSecretPreview: string, allowedOriginsJson: Array<string>, defaultSource: LeadSource, routingRuleId?: string | null, autoAssign: boolean, duplicatePolicy: DuplicatePolicy, honeypotFieldName: string, isActive: boolean, createdAt: string, updatedAt: string, fieldsSchemaJson: Array<{ __typename?: 'WebFormFieldConfig', key: string, label: string, type: WebFormFieldType, required: boolean, placeholder?: string | null, enabled: boolean }>, stylingJson: { __typename?: 'WebFormStylingConfig', heading: string, subheading: string, buttonLabel: string, accentColor: string, thankYouMessage: string } }> };

export type CreateWebLeadFormMutationVariables = Exact<{
  input: CreateWebLeadFormInput;
}>;


export type CreateWebLeadFormMutation = { __typename?: 'Mutation', createWebLeadForm: { __typename?: 'WebLeadFormWithSecret', webhookSecretOnce: string, form: { __typename?: 'WebLeadForm', id: string, name: string, publicKey: string, webhookSecretPreview: string, isActive: boolean } } };

export type UpdateWebLeadFormMutationVariables = Exact<{
  id: Scalars['UUID']['input'];
  input: UpdateWebLeadFormInput;
}>;


export type UpdateWebLeadFormMutation = { __typename?: 'Mutation', updateWebLeadForm: { __typename?: 'WebLeadForm', id: string, name: string, isActive: boolean, updatedAt: string } };

export type RotateWebLeadFormSecretMutationVariables = Exact<{
  id: Scalars['UUID']['input'];
}>;


export type RotateWebLeadFormSecretMutation = { __typename?: 'Mutation', rotateWebLeadFormSecret: { __typename?: 'WebLeadFormWithSecret', webhookSecretOnce: string, form: { __typename?: 'WebLeadForm', id: string, webhookSecretPreview: string } } };

export type DeleteWebLeadFormMutationVariables = Exact<{
  id: Scalars['UUID']['input'];
}>;


export type DeleteWebLeadFormMutation = { __typename?: 'Mutation', deleteWebLeadForm: boolean };

export type LeadScoringRulesQueryVariables = Exact<{ [key: string]: never; }>;


export type LeadScoringRulesQuery = { __typename?: 'Query', leadScoringRules: Array<{ __typename?: 'LeadScoringRule', id: string, organizationId: string, name: string, ruleType: LeadScoringRuleType, conditionJson: Record<string, unknown>, points: number, isActive: boolean, createdAt: string, updatedAt: string }> };

export type UpsertLeadScoringRuleMutationVariables = Exact<{
  input: UpsertLeadScoringRuleInput;
}>;


export type UpsertLeadScoringRuleMutation = { __typename?: 'Mutation', upsertLeadScoringRule: { __typename?: 'LeadScoringRule', id: string, organizationId: string, name: string, ruleType: LeadScoringRuleType, conditionJson: Record<string, unknown>, points: number, isActive: boolean, createdAt: string, updatedAt: string } };

export type DeleteLeadScoringRuleMutationVariables = Exact<{
  id: Scalars['UUID']['input'];
}>;


export type DeleteLeadScoringRuleMutation = { __typename?: 'Mutation', deleteLeadScoringRule: boolean };

export type RecalculateOrganizationLeadScoresMutationVariables = Exact<{ [key: string]: never; }>;


export type RecalculateOrganizationLeadScoresMutation = { __typename?: 'Mutation', recalculateOrganizationLeadScores: { __typename?: 'RecalculateLeadScoresResult', processedCount: number, hotCount: number, warmCount: number, coldCount: number } };

export type DraftSalesEmailMutationVariables = Exact<{
  input: DraftSalesEmailInput;
}>;


export type DraftSalesEmailMutation = { __typename?: 'Mutation', draftSalesEmail: { __typename?: 'DraftSalesEmailResult', subject: string, bodyText: string, bodyHtml: string, suggestedToEmail?: string | null, provider: string, model: string } };

export type SendSalesEmailMutationVariables = Exact<{
  input: SendSalesEmailInput;
}>;


export type SendSalesEmailMutation = { __typename?: 'Mutation', sendSalesEmail: { __typename?: 'SendSalesEmailResult', activityId: string, outboxId: string, status: string, emailMessageId?: string | null, trackingToken?: string | null, trackedLinksCount: number, deliveryError?: string | null } };

export type SummarizeInteractionsMutationVariables = Exact<{
  entityType: AiSummaryEntityType;
  entityId: Scalars['UUID']['input'];
  forceRefresh?: InputMaybe<Scalars['Boolean']['input']>;
}>;


export type SummarizeInteractionsMutation = { __typename?: 'Mutation', summarizeInteractions: { __typename?: 'SummarizeInteractionsResult', entityType: AiSummaryEntityType, entityId: string, cacheHit: boolean, sourceLastActivityAt: string, modelUsed: string, generatedAt: string, summary: { __typename?: 'AiInteractionSummary', currentStatus: string, keyNeedsAndObjections: Array<string>, recommendedNextActions: Array<{ __typename?: 'AiRecommendedAction', title: string, description: string, taskType: TaskType, priority: TaskPriority, suggestedDueInDays: number }> } } };

export type CreateTaskFromAiActionMutationVariables = Exact<{
  input: CreateTaskFromAiActionInput;
}>;


export type CreateTaskFromAiActionMutation = { __typename?: 'Mutation', createTaskFromAiAction: { __typename?: 'Task', id: string, title: string, type: TaskType, priority: TaskPriority, status: TaskStatus, dueAt: string, dealId?: string | null, contactId?: string | null, leadId?: string | null } };

export type EmailTemplatesQueryVariables = Exact<{
  category?: InputMaybe<Scalars['String']['input']>;
}>;


export type EmailTemplatesQuery = { __typename?: 'Query', emailTemplates: Array<{ __typename?: 'EmailTemplate', id: string, organizationId: string, createdById: string, name: string, category: string, subjectTemplate: string, bodyHtmlTemplate: string, isShared: boolean, createdAt: string, updatedAt: string }> };

export type PreviewRenderedTemplateQueryVariables = Exact<{
  input: PreviewRenderedTemplateInput;
}>;


export type PreviewRenderedTemplateQuery = { __typename?: 'Query', previewRenderedTemplate: { __typename?: 'RenderedTemplatePreview', subject: string, bodyHtml: string, bodyText: string, variablesUsed: Record<string, unknown> } };

export type CreateEmailTemplateMutationVariables = Exact<{
  input: CreateEmailTemplateInput;
}>;


export type CreateEmailTemplateMutation = { __typename?: 'Mutation', createEmailTemplate: { __typename?: 'EmailTemplate', id: string, organizationId: string, createdById: string, name: string, category: string, subjectTemplate: string, bodyHtmlTemplate: string, isShared: boolean, createdAt: string, updatedAt: string } };

export type UpdateEmailTemplateMutationVariables = Exact<{
  id: Scalars['UUID']['input'];
  input: UpdateEmailTemplateInput;
}>;


export type UpdateEmailTemplateMutation = { __typename?: 'Mutation', updateEmailTemplate: { __typename?: 'EmailTemplate', id: string, organizationId: string, createdById: string, name: string, category: string, subjectTemplate: string, bodyHtmlTemplate: string, isShared: boolean, createdAt: string, updatedAt: string } };

export type SoftDeleteEmailTemplateMutationVariables = Exact<{
  id: Scalars['UUID']['input'];
}>;


export type SoftDeleteEmailTemplateMutation = { __typename?: 'Mutation', softDeleteEmailTemplate: { __typename?: 'SoftDeleteResult', id: string, deletedAt: string } };

export type EmailMessagesQueryVariables = Exact<{
  entityType?: InputMaybe<AiSummaryEntityType>;
  entityId?: InputMaybe<Scalars['UUID']['input']>;
  limit?: InputMaybe<Scalars['Int']['input']>;
}>;


export type EmailMessagesQuery = { __typename?: 'Query', emailMessages: Array<{ __typename?: 'EmailMessageSummary', id: string, toEmail: string, subject: string, openCount: number, clickCount: number, firstOpenedAt?: string | null, lastOpenedAt?: string | null, firstClickedAt?: string | null, sentAt: string, templateId?: string | null, quotationId?: string | null, dealId?: string | null, contactId?: string | null, leadId?: string | null }> };

export type UpcomingRenewalsQueryVariables = Exact<{
  withinDays?: InputMaybe<Scalars['Int']['input']>;
  includeOverdue?: InputMaybe<Scalars['Boolean']['input']>;
  limit?: InputMaybe<Scalars['Int']['input']>;
}>;


export type UpcomingRenewalsQuery = { __typename?: 'Query', upcomingRenewals: Array<{ __typename?: 'UpcomingRenewal', companyId: string, companyName: string, lifecycleStatus: CompanyLifecycleStatus, contractStartDate?: string | null, contractEndDate: string, expectedRenewalAmount?: string | null, renewalAlertTierSent?: string | null, daysRemaining: number, ownerId?: string | null, version: number }> };

export type UpdateCompanyLifecycleMutationVariables = Exact<{
  input: UpdateCompanyLifecycleInput;
}>;


export type UpdateCompanyLifecycleMutation = { __typename?: 'Mutation', updateCompanyLifecycle: { __typename?: 'Company', id: string, lifecycleStatus: CompanyLifecycleStatus, contractStartDate?: string | null, contractEndDate?: string | null, expectedRenewalAmount?: string | null, renewalAlertTierSent?: string | null, version: number } };

export type CreateRenewalDealMutationVariables = Exact<{
  input: CreateRenewalDealInput;
}>;


export type CreateRenewalDealMutation = { __typename?: 'Mutation', createRenewalDeal: { __typename?: 'Deal', id: string, title: string, value: string, amount?: string | null, baseAmount?: string | null, currency: string, status: DealStatus, stageId: string, companyId?: string | null, contactId?: string | null, sourceDealId?: string | null, expectedCloseDate?: string | null } };

export type SalesAnalyticsDashboardQueryVariables = Exact<{
  filter?: InputMaybe<SalesAnalyticsFilterInput>;
}>;


export type SalesAnalyticsDashboardQuery = { __typename?: 'Query', salesAnalyticsDashboard: { __typename?: 'SalesAnalyticsDashboard', kpis: { __typename?: 'AnalyticsKpis', defaultCurrency: string, timezone: string, dateFrom: string, dateTo: string, openDealsCount: number, wonDealsCount: number, lostDealsCount: number, excludedUnconvertedCount: number, openPipelineBase: string, weightedForecastBase: string, wonRevenueBase: string, winRatePercent: string, avgDealSizeBase: string }, weightedForecastByStage: Array<{ __typename?: 'WeightedForecastByStage', stageId: string, stageName: string, color: string, order: number, winProbability: string, dealCount: number, nominalAmountBase: string, weightedAmountBase: string }>, weightedForecastByMonth: Array<{ __typename?: 'WeightedForecastByMonth', monthKey: string, dealCount: number, nominalAmountBase: string, weightedAmountBase: string }>, funnelConversions: Array<{ __typename?: 'FunnelConversion', stageId: string, stageName: string, color: string, order: number, enteredDealCount: number, nextStageId?: string | null, nextStageName?: string | null, progressedDealCount: number, conversionRatePercent: string }>, cycleVelocity: { __typename?: 'CycleVelocity', sampleSize: number, meanDays: string, medianDays: string }, winLossBreakdown: Array<{ __typename?: 'WinLossBreakdown', reasonType: string, reasonLabel: string, dealCount: number, totalAmountBase: string, sharePercent: string }>, leadSourceRoi: Array<{ __typename?: 'LeadSourceRoi', source: string, leadsCount: number, convertedLeadsCount: number, wonDealsCount: number, conversionRatePercent: string, pipelineAmountBase: string, wonRevenueBase: string }> } };

export type PipelineStagesQueryVariables = Exact<{
  includeInactive?: InputMaybe<Scalars['Boolean']['input']>;
}>;


export type PipelineStagesQuery = { __typename?: 'Query', pipelineStages: Array<{ __typename?: 'PipelineStage', id: string, organizationId: string, name: string, slug: string, order: number, winProbability: string, color: string, isInitialQualified: boolean, isClosed: boolean, isWon: boolean, staleDaysOverride?: number | null, isActive: boolean, createdAt: string, updatedAt: string }> };

export type WinLossReasonsQueryVariables = Exact<{
  type?: InputMaybe<WinLossType>;
  includeInactive?: InputMaybe<Scalars['Boolean']['input']>;
}>;


export type WinLossReasonsQuery = { __typename?: 'Query', winLossReasons: Array<{ __typename?: 'WinLossReason', id: string, organizationId: string, type: WinLossType, label: string, isActive: boolean, sortOrder: number, createdAt: string }> };

export type CreatePipelineStageMutationVariables = Exact<{
  input: CreatePipelineStageInput;
}>;


export type CreatePipelineStageMutation = { __typename?: 'Mutation', createPipelineStage: { __typename?: 'PipelineStage', id: string, name: string, slug: string, order: number, winProbability: string, color: string, isInitialQualified: boolean, isClosed: boolean, isWon: boolean, staleDaysOverride?: number | null, isActive: boolean } };

export type UpdatePipelineStageMutationVariables = Exact<{
  id: Scalars['UUID']['input'];
  input: UpdatePipelineStageInput;
}>;


export type UpdatePipelineStageMutation = { __typename?: 'Mutation', updatePipelineStage: { __typename?: 'PipelineStage', id: string, name: string, slug: string, order: number, winProbability: string, color: string, isInitialQualified: boolean, isClosed: boolean, isWon: boolean, staleDaysOverride?: number | null, isActive: boolean } };

export type ReorderPipelineStagesMutationVariables = Exact<{
  stageIds: Array<Scalars['UUID']['input']> | Scalars['UUID']['input'];
}>;


export type ReorderPipelineStagesMutation = { __typename?: 'Mutation', reorderPipelineStages: Array<{ __typename?: 'PipelineStage', id: string, order: number }> };

export type DeactivatePipelineStageMutationVariables = Exact<{
  stageId: Scalars['UUID']['input'];
  migrateDealsToStageId?: InputMaybe<Scalars['UUID']['input']>;
}>;


export type DeactivatePipelineStageMutation = { __typename?: 'Mutation', deactivatePipelineStage: { __typename?: 'DeactivateStageResult', migratedDealCount: number, stage: { __typename?: 'PipelineStage', id: string, isActive: boolean } } };

export type UpsertWinLossReasonMutationVariables = Exact<{
  input: UpsertWinLossReasonInput;
}>;


export type UpsertWinLossReasonMutation = { __typename?: 'Mutation', upsertWinLossReason: { __typename?: 'WinLossReason', id: string, type: WinLossType, label: string, isActive: boolean, sortOrder: number } };

export type OrganizationUsersQueryVariables = Exact<{
  filter?: InputMaybe<OrganizationUsersFilterInput>;
  pagination?: InputMaybe<OffsetPaginationInput>;
}>;


export type OrganizationUsersQuery = { __typename?: 'Query', organizationUsers: { __typename?: 'OrganizationUserPage', totalCount: number, page: number, pageSize: number, totalPages: number, items: Array<{ __typename?: 'User', id: string, organizationId: string, email: string, fullName: string, role: UserRole, status: UserStatus, isRoutingEligible: boolean, isAvailableForRouting: boolean, maxActiveLeads?: number | null, lastLoginAt?: string | null, createdAt: string, updatedAt: string }> } };

export type PendingInvitationsQueryVariables = Exact<{ [key: string]: never; }>;


export type PendingInvitationsQuery = { __typename?: 'Query', pendingInvitations: Array<{ __typename?: 'Invitation', id: string, organizationId: string, email: string, role: UserRole, invitedById: string, expiresAt: string, acceptedAt?: string | null, revokedAt?: string | null, createdAt: string, invitedBy?: { __typename?: 'User', id: string, fullName: string, email: string } | null }> };

export type InviteUserMutationVariables = Exact<{
  input: InviteUserInput;
}>;


export type InviteUserMutation = { __typename?: 'Mutation', inviteUser: { __typename?: 'Invitation', id: string, organizationId: string, email: string, role: UserRole, invitedById: string, expiresAt: string, createdAt: string, emailSent?: boolean | null, emailError?: string | null, inviteUrl?: string | null } };

export type ResendInvitationMutationVariables = Exact<{
  invitationId: Scalars['UUID']['input'];
}>;


export type ResendInvitationMutation = { __typename?: 'Mutation', resendInvitation: { __typename?: 'Invitation', id: string, organizationId: string, email: string, role: UserRole, invitedById: string, expiresAt: string, createdAt: string, emailSent?: boolean | null, emailError?: string | null, inviteUrl?: string | null } };

export type RevokeInvitationMutationVariables = Exact<{
  invitationId: Scalars['UUID']['input'];
}>;


export type RevokeInvitationMutation = { __typename?: 'Mutation', revokeInvitation: { __typename?: 'Invitation', id: string, revokedAt?: string | null } };

export type UpdateUserRoleMutationVariables = Exact<{
  userId: Scalars['UUID']['input'];
  role: UserRole;
}>;


export type UpdateUserRoleMutation = { __typename?: 'Mutation', updateUserRole: { __typename?: 'User', id: string, role: UserRole, updatedAt: string } };

export type DeactivateUserMutationVariables = Exact<{
  userId: Scalars['UUID']['input'];
  reassignToUserId?: InputMaybe<Scalars['UUID']['input']>;
}>;


export type DeactivateUserMutation = { __typename?: 'Mutation', deactivateUser: { __typename?: 'DeactivateUserResult', reassignedCount: number, user: { __typename?: 'User', id: string, status: UserStatus, isAvailableForRouting: boolean, updatedAt: string } } };

export type UpdateMyPreferencesMutationVariables = Exact<{
  input: UpdateMyPreferencesInput;
}>;


export type UpdateMyPreferencesMutation = { __typename?: 'Mutation', updateMyPreferences: { __typename?: 'User', id: string, fullName: string, isAvailableForRouting: boolean, notificationPrefsJson: Record<string, unknown>, updatedAt: string } };

export const Phase3ActivityFieldsFragmentDoc = gql`
    fragment Phase3ActivityFields on Activity {
  id
  type
  subject
  outcome
  body
  metadataJson
  occurredAt
  editedAt
  dueAt
  completedAt
  actorId
  actor {
    id
    fullName
  }
  leadId
  contactId
  companyId
  dealId
}
    `;
export const Phase3AttachmentFieldsFragmentDoc = gql`
    fragment Phase3AttachmentFields on Attachment {
  id
  originalFilename
  mimeType
  sizeBytes
  uploadedById
  uploadedBy {
    id
    fullName
  }
  createdAt
}
    `;
export const Phase4DealCardFieldsFragmentDoc = gql`
    fragment Phase4DealCardFields on Deal {
  id
  organizationId
  title
  value
  amount
  currency
  exchangeRateToBase
  baseAmount
  status
  expectedCloseDate
  stageId
  position
  stageEnteredAt
  closedAt
  winLossReasonId
  winLossNote
  lastActivityAt
  isAtRisk
  atRiskReason
  companyId
  company {
    id
    name
  }
  contactId
  contact {
    id
    firstName
    lastName
    email
  }
  ownerId
  owner {
    id
    fullName
  }
  version
  createdAt
  updatedAt
}
    `;
export const Phase4NotificationFieldsFragmentDoc = gql`
    fragment Phase4NotificationFields on Notification {
  id
  organizationId
  recipientId
  actorId
  actor {
    id
    fullName
  }
  type
  title
  body
  entityType
  entityId
  actionUrl
  isRead
  readAt
  createdAt
}
    `;
export const Phase5RoutingRuleFieldsFragmentDoc = gql`
    fragment Phase5RoutingRuleFields on RoutingRule {
  id
  organizationId
  name
  isActive
  priority
  strategy
  matchConditionsJson {
    sources
  }
  eligibleUserIdsJson
  lastAssignedIndex
  lastAssignedUserId
  lastAssignedUser {
    id
    fullName
  }
  respectMaxActiveLeads
  fallbackManagerId
  fallbackManager {
    id
    fullName
  }
  createdAt
  updatedAt
}
    `;
export const Phase5TaskFieldsFragmentDoc = gql`
    fragment Phase5TaskFields on Task {
  id
  organizationId
  title
  description
  type
  priority
  status
  dueAt
  reminderMinutesBefore
  reminderSentAt
  overdueAlertSentAt
  assigneeId
  assignee {
    id
    fullName
  }
  createdById
  createdBy {
    id
    fullName
  }
  leadId
  lead {
    id
    firstName
    lastName
  }
  contactId
  contact {
    id
    firstName
    lastName
  }
  companyId
  company {
    id
    name
  }
  dealId
  deal {
    id
    title
  }
  completedAt
  version
  createdAt
  updatedAt
}
    `;
export const Phase5QuotaProgressFieldsFragmentDoc = gql`
    fragment Phase5QuotaProgressFields on QuotaProgress {
  quota {
    id
    organizationId
    userId
    user {
      id
      fullName
      role
    }
    scope
    periodType
    periodStart
    periodEnd
    targetAmount
    currency
    createdAt
    updatedAt
  }
  achievedAmountBase
  targetAmountBase
  remainingGapBase
  attainmentPercent
  expectedPacePercent
  wonDealsCount
}
    `;
export const AuditLogsDocument = gql`
    query AuditLogs($filter: AuditLogsFilterInput, $pagination: OffsetPaginationInput) {
  auditLogs(filter: $filter, pagination: $pagination) {
    items {
      id
      organizationId
      actorId
      actor {
        id
        fullName
        email
        role
      }
      actorRole
      action
      entityType
      entityId
      beforeJson
      afterJson
      changedFieldsJson
      ipAddress
      userAgent
      requestId
      createdAt
    }
    totalCount
    page
    pageSize
    totalPages
  }
}
    `;

/**
 * __useAuditLogsQuery__
 *
 * To run a query within a React component, call `useAuditLogsQuery` and pass it any options that fit your needs.
 * When your component renders, `useAuditLogsQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useAuditLogsQuery({
 *   variables: {
 *      filter: // value for 'filter'
 *      pagination: // value for 'pagination'
 *   },
 * });
 */
export function useAuditLogsQuery(baseOptions?: Apollo.QueryHookOptions<AuditLogsQuery, AuditLogsQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<AuditLogsQuery, AuditLogsQueryVariables>(AuditLogsDocument, options);
      }
export function useAuditLogsLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<AuditLogsQuery, AuditLogsQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<AuditLogsQuery, AuditLogsQueryVariables>(AuditLogsDocument, options);
        }
// @ts-ignore
export function useAuditLogsSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<AuditLogsQuery, AuditLogsQueryVariables>): Apollo.UseSuspenseQueryResult<AuditLogsQuery, AuditLogsQueryVariables>;
export function useAuditLogsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<AuditLogsQuery, AuditLogsQueryVariables>): Apollo.UseSuspenseQueryResult<AuditLogsQuery | undefined, AuditLogsQueryVariables>;
export function useAuditLogsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<AuditLogsQuery, AuditLogsQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<AuditLogsQuery, AuditLogsQueryVariables>(AuditLogsDocument, options);
        }
export type AuditLogsQueryHookResult = ReturnType<typeof useAuditLogsQuery>;
export type AuditLogsLazyQueryHookResult = ReturnType<typeof useAuditLogsLazyQuery>;
export type AuditLogsSuspenseQueryHookResult = ReturnType<typeof useAuditLogsSuspenseQuery>;
export type AuditLogsQueryResult = Apollo.QueryResult<AuditLogsQuery, AuditLogsQueryVariables>;
export const RecycleBinItemsDocument = gql`
    query RecycleBinItems($entityType: RecycleBinEntityType!, $pagination: OffsetPaginationInput) {
  recycleBinItems(entityType: $entityType, pagination: $pagination) {
    items {
      id
      entityType
      displayName
      subtitle
      deletedAt
      deletedById
      deletedBy {
        id
        fullName
        email
      }
      metadataJson
    }
    totalCount
    page
    pageSize
    totalPages
  }
}
    `;

/**
 * __useRecycleBinItemsQuery__
 *
 * To run a query within a React component, call `useRecycleBinItemsQuery` and pass it any options that fit your needs.
 * When your component renders, `useRecycleBinItemsQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useRecycleBinItemsQuery({
 *   variables: {
 *      entityType: // value for 'entityType'
 *      pagination: // value for 'pagination'
 *   },
 * });
 */
export function useRecycleBinItemsQuery(baseOptions: Apollo.QueryHookOptions<RecycleBinItemsQuery, RecycleBinItemsQueryVariables> & ({ variables: RecycleBinItemsQueryVariables; skip?: boolean; } | { skip: boolean; }) ) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<RecycleBinItemsQuery, RecycleBinItemsQueryVariables>(RecycleBinItemsDocument, options);
      }
export function useRecycleBinItemsLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<RecycleBinItemsQuery, RecycleBinItemsQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<RecycleBinItemsQuery, RecycleBinItemsQueryVariables>(RecycleBinItemsDocument, options);
        }
// @ts-ignore
export function useRecycleBinItemsSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<RecycleBinItemsQuery, RecycleBinItemsQueryVariables>): Apollo.UseSuspenseQueryResult<RecycleBinItemsQuery, RecycleBinItemsQueryVariables>;
export function useRecycleBinItemsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<RecycleBinItemsQuery, RecycleBinItemsQueryVariables>): Apollo.UseSuspenseQueryResult<RecycleBinItemsQuery | undefined, RecycleBinItemsQueryVariables>;
export function useRecycleBinItemsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<RecycleBinItemsQuery, RecycleBinItemsQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<RecycleBinItemsQuery, RecycleBinItemsQueryVariables>(RecycleBinItemsDocument, options);
        }
export type RecycleBinItemsQueryHookResult = ReturnType<typeof useRecycleBinItemsQuery>;
export type RecycleBinItemsLazyQueryHookResult = ReturnType<typeof useRecycleBinItemsLazyQuery>;
export type RecycleBinItemsSuspenseQueryHookResult = ReturnType<typeof useRecycleBinItemsSuspenseQuery>;
export type RecycleBinItemsQueryResult = Apollo.QueryResult<RecycleBinItemsQuery, RecycleBinItemsQueryVariables>;
export const RestoreSoftDeletedRecordDocument = gql`
    mutation RestoreSoftDeletedRecord($entityType: RecycleBinEntityType!, $id: UUID!) {
  restoreSoftDeletedRecord(entityType: $entityType, id: $id) {
    id
    entityType
    displayName
    action
  }
}
    `;
export type RestoreSoftDeletedRecordMutationFn = Apollo.MutationFunction<RestoreSoftDeletedRecordMutation, RestoreSoftDeletedRecordMutationVariables>;

/**
 * __useRestoreSoftDeletedRecordMutation__
 *
 * To run a mutation, you first call `useRestoreSoftDeletedRecordMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useRestoreSoftDeletedRecordMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [restoreSoftDeletedRecordMutation, { data, loading, error }] = useRestoreSoftDeletedRecordMutation({
 *   variables: {
 *      entityType: // value for 'entityType'
 *      id: // value for 'id'
 *   },
 * });
 */
export function useRestoreSoftDeletedRecordMutation(baseOptions?: Apollo.MutationHookOptions<RestoreSoftDeletedRecordMutation, RestoreSoftDeletedRecordMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<RestoreSoftDeletedRecordMutation, RestoreSoftDeletedRecordMutationVariables>(RestoreSoftDeletedRecordDocument, options);
      }
export type RestoreSoftDeletedRecordMutationHookResult = ReturnType<typeof useRestoreSoftDeletedRecordMutation>;
export type RestoreSoftDeletedRecordMutationResult = Apollo.MutationResult<RestoreSoftDeletedRecordMutation>;
export type RestoreSoftDeletedRecordMutationOptions = Apollo.BaseMutationOptions<RestoreSoftDeletedRecordMutation, RestoreSoftDeletedRecordMutationVariables>;
export const PurgeSoftDeletedRecordDocument = gql`
    mutation PurgeSoftDeletedRecord($entityType: RecycleBinEntityType!, $id: UUID!) {
  purgeSoftDeletedRecord(entityType: $entityType, id: $id) {
    id
    entityType
    displayName
    action
  }
}
    `;
export type PurgeSoftDeletedRecordMutationFn = Apollo.MutationFunction<PurgeSoftDeletedRecordMutation, PurgeSoftDeletedRecordMutationVariables>;

/**
 * __usePurgeSoftDeletedRecordMutation__
 *
 * To run a mutation, you first call `usePurgeSoftDeletedRecordMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `usePurgeSoftDeletedRecordMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [purgeSoftDeletedRecordMutation, { data, loading, error }] = usePurgeSoftDeletedRecordMutation({
 *   variables: {
 *      entityType: // value for 'entityType'
 *      id: // value for 'id'
 *   },
 * });
 */
export function usePurgeSoftDeletedRecordMutation(baseOptions?: Apollo.MutationHookOptions<PurgeSoftDeletedRecordMutation, PurgeSoftDeletedRecordMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<PurgeSoftDeletedRecordMutation, PurgeSoftDeletedRecordMutationVariables>(PurgeSoftDeletedRecordDocument, options);
      }
export type PurgeSoftDeletedRecordMutationHookResult = ReturnType<typeof usePurgeSoftDeletedRecordMutation>;
export type PurgeSoftDeletedRecordMutationResult = Apollo.MutationResult<PurgeSoftDeletedRecordMutation>;
export type PurgeSoftDeletedRecordMutationOptions = Apollo.BaseMutationOptions<PurgeSoftDeletedRecordMutation, PurgeSoftDeletedRecordMutationVariables>;
export const MeDocument = gql`
    query Me {
  me {
    id
    organizationId
    email
    fullName
    avatarStorageKey
    role
    status
    isRoutingEligible
    isAvailableForRouting
    maxActiveLeads
    notificationPrefsJson
    lastLoginAt
    createdAt
    updatedAt
  }
}
    `;

/**
 * __useMeQuery__
 *
 * To run a query within a React component, call `useMeQuery` and pass it any options that fit your needs.
 * When your component renders, `useMeQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useMeQuery({
 *   variables: {
 *   },
 * });
 */
export function useMeQuery(baseOptions?: Apollo.QueryHookOptions<MeQuery, MeQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<MeQuery, MeQueryVariables>(MeDocument, options);
      }
export function useMeLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<MeQuery, MeQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<MeQuery, MeQueryVariables>(MeDocument, options);
        }
// @ts-ignore
export function useMeSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<MeQuery, MeQueryVariables>): Apollo.UseSuspenseQueryResult<MeQuery, MeQueryVariables>;
export function useMeSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<MeQuery, MeQueryVariables>): Apollo.UseSuspenseQueryResult<MeQuery | undefined, MeQueryVariables>;
export function useMeSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<MeQuery, MeQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<MeQuery, MeQueryVariables>(MeDocument, options);
        }
export type MeQueryHookResult = ReturnType<typeof useMeQuery>;
export type MeLazyQueryHookResult = ReturnType<typeof useMeLazyQuery>;
export type MeSuspenseQueryHookResult = ReturnType<typeof useMeSuspenseQuery>;
export type MeQueryResult = Apollo.QueryResult<MeQuery, MeQueryVariables>;
export const WorkspaceSummaryDocument = gql`
    query WorkspaceSummary {
  me {
    id
    organizationId
    email
    fullName
    role
    status
    isAvailableForRouting
    lastLoginAt
  }
  organizationProfile {
    id
    name
    slug
    logoStorageKey
    hasLogo
    status
    createdAt
    updatedAt
  }
}
    `;

/**
 * __useWorkspaceSummaryQuery__
 *
 * To run a query within a React component, call `useWorkspaceSummaryQuery` and pass it any options that fit your needs.
 * When your component renders, `useWorkspaceSummaryQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useWorkspaceSummaryQuery({
 *   variables: {
 *   },
 * });
 */
export function useWorkspaceSummaryQuery(baseOptions?: Apollo.QueryHookOptions<WorkspaceSummaryQuery, WorkspaceSummaryQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<WorkspaceSummaryQuery, WorkspaceSummaryQueryVariables>(WorkspaceSummaryDocument, options);
      }
export function useWorkspaceSummaryLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<WorkspaceSummaryQuery, WorkspaceSummaryQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<WorkspaceSummaryQuery, WorkspaceSummaryQueryVariables>(WorkspaceSummaryDocument, options);
        }
// @ts-ignore
export function useWorkspaceSummarySuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<WorkspaceSummaryQuery, WorkspaceSummaryQueryVariables>): Apollo.UseSuspenseQueryResult<WorkspaceSummaryQuery, WorkspaceSummaryQueryVariables>;
export function useWorkspaceSummarySuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<WorkspaceSummaryQuery, WorkspaceSummaryQueryVariables>): Apollo.UseSuspenseQueryResult<WorkspaceSummaryQuery | undefined, WorkspaceSummaryQueryVariables>;
export function useWorkspaceSummarySuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<WorkspaceSummaryQuery, WorkspaceSummaryQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<WorkspaceSummaryQuery, WorkspaceSummaryQueryVariables>(WorkspaceSummaryDocument, options);
        }
export type WorkspaceSummaryQueryHookResult = ReturnType<typeof useWorkspaceSummaryQuery>;
export type WorkspaceSummaryLazyQueryHookResult = ReturnType<typeof useWorkspaceSummaryLazyQuery>;
export type WorkspaceSummarySuspenseQueryHookResult = ReturnType<typeof useWorkspaceSummarySuspenseQuery>;
export type WorkspaceSummaryQueryResult = Apollo.QueryResult<WorkspaceSummaryQuery, WorkspaceSummaryQueryVariables>;
export const HealthCheckDocument = gql`
    query HealthCheck {
  health
  serverTime
}
    `;

/**
 * __useHealthCheckQuery__
 *
 * To run a query within a React component, call `useHealthCheckQuery` and pass it any options that fit your needs.
 * When your component renders, `useHealthCheckQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useHealthCheckQuery({
 *   variables: {
 *   },
 * });
 */
export function useHealthCheckQuery(baseOptions?: Apollo.QueryHookOptions<HealthCheckQuery, HealthCheckQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<HealthCheckQuery, HealthCheckQueryVariables>(HealthCheckDocument, options);
      }
export function useHealthCheckLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<HealthCheckQuery, HealthCheckQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<HealthCheckQuery, HealthCheckQueryVariables>(HealthCheckDocument, options);
        }
// @ts-ignore
export function useHealthCheckSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<HealthCheckQuery, HealthCheckQueryVariables>): Apollo.UseSuspenseQueryResult<HealthCheckQuery, HealthCheckQueryVariables>;
export function useHealthCheckSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<HealthCheckQuery, HealthCheckQueryVariables>): Apollo.UseSuspenseQueryResult<HealthCheckQuery | undefined, HealthCheckQueryVariables>;
export function useHealthCheckSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<HealthCheckQuery, HealthCheckQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<HealthCheckQuery, HealthCheckQueryVariables>(HealthCheckDocument, options);
        }
export type HealthCheckQueryHookResult = ReturnType<typeof useHealthCheckQuery>;
export type HealthCheckLazyQueryHookResult = ReturnType<typeof useHealthCheckLazyQuery>;
export type HealthCheckSuspenseQueryHookResult = ReturnType<typeof useHealthCheckSuspenseQuery>;
export type HealthCheckQueryResult = Apollo.QueryResult<HealthCheckQuery, HealthCheckQueryVariables>;
export const OrganizationProfileDocument = gql`
    query OrganizationProfile {
  organizationProfile {
    id
    name
    slug
    logoStorageKey
    hasLogo
    status
    createdAt
    updatedAt
  }
}
    `;

/**
 * __useOrganizationProfileQuery__
 *
 * To run a query within a React component, call `useOrganizationProfileQuery` and pass it any options that fit your needs.
 * When your component renders, `useOrganizationProfileQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useOrganizationProfileQuery({
 *   variables: {
 *   },
 * });
 */
export function useOrganizationProfileQuery(baseOptions?: Apollo.QueryHookOptions<OrganizationProfileQuery, OrganizationProfileQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<OrganizationProfileQuery, OrganizationProfileQueryVariables>(OrganizationProfileDocument, options);
      }
export function useOrganizationProfileLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<OrganizationProfileQuery, OrganizationProfileQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<OrganizationProfileQuery, OrganizationProfileQueryVariables>(OrganizationProfileDocument, options);
        }
// @ts-ignore
export function useOrganizationProfileSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<OrganizationProfileQuery, OrganizationProfileQueryVariables>): Apollo.UseSuspenseQueryResult<OrganizationProfileQuery, OrganizationProfileQueryVariables>;
export function useOrganizationProfileSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<OrganizationProfileQuery, OrganizationProfileQueryVariables>): Apollo.UseSuspenseQueryResult<OrganizationProfileQuery | undefined, OrganizationProfileQueryVariables>;
export function useOrganizationProfileSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<OrganizationProfileQuery, OrganizationProfileQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<OrganizationProfileQuery, OrganizationProfileQueryVariables>(OrganizationProfileDocument, options);
        }
export type OrganizationProfileQueryHookResult = ReturnType<typeof useOrganizationProfileQuery>;
export type OrganizationProfileLazyQueryHookResult = ReturnType<typeof useOrganizationProfileLazyQuery>;
export type OrganizationProfileSuspenseQueryHookResult = ReturnType<typeof useOrganizationProfileSuspenseQuery>;
export type OrganizationProfileQueryResult = Apollo.QueryResult<OrganizationProfileQuery, OrganizationProfileQueryVariables>;
export const OrganizationSettingsDocument = gql`
    query OrganizationSettings {
  organizationProfile {
    id
    name
    slug
    logoStorageKey
    hasLogo
    status
    updatedAt
  }
  organizationSettings {
    id
    organizationId
    defaultCurrency
    defaultTaxRate
    timezone
    defaultPhoneCountry
    fiscalYearStartMonth
    staleDealInactivityDays
    staleDealStageDays
    taskReminderLeadMinutes
    renewalAlertLeadDaysJson
    repVisibilityScope
    leadScoreHotThreshold
    leadScoreWarmThreshold
    activityOutcomeTagsJson
    rolePoliciesJson {
      repMaxDiscountPercent
      managerMaxDiscountPercent
      repCanReopenClosedDeals
    }
    currencyRates {
      id
      organizationId
      currencyCode
      rateToBase
      updatedAt
    }
    updatedAt
  }
}
    `;

/**
 * __useOrganizationSettingsQuery__
 *
 * To run a query within a React component, call `useOrganizationSettingsQuery` and pass it any options that fit your needs.
 * When your component renders, `useOrganizationSettingsQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useOrganizationSettingsQuery({
 *   variables: {
 *   },
 * });
 */
export function useOrganizationSettingsQuery(baseOptions?: Apollo.QueryHookOptions<OrganizationSettingsQuery, OrganizationSettingsQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<OrganizationSettingsQuery, OrganizationSettingsQueryVariables>(OrganizationSettingsDocument, options);
      }
export function useOrganizationSettingsLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<OrganizationSettingsQuery, OrganizationSettingsQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<OrganizationSettingsQuery, OrganizationSettingsQueryVariables>(OrganizationSettingsDocument, options);
        }
// @ts-ignore
export function useOrganizationSettingsSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<OrganizationSettingsQuery, OrganizationSettingsQueryVariables>): Apollo.UseSuspenseQueryResult<OrganizationSettingsQuery, OrganizationSettingsQueryVariables>;
export function useOrganizationSettingsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<OrganizationSettingsQuery, OrganizationSettingsQueryVariables>): Apollo.UseSuspenseQueryResult<OrganizationSettingsQuery | undefined, OrganizationSettingsQueryVariables>;
export function useOrganizationSettingsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<OrganizationSettingsQuery, OrganizationSettingsQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<OrganizationSettingsQuery, OrganizationSettingsQueryVariables>(OrganizationSettingsDocument, options);
        }
export type OrganizationSettingsQueryHookResult = ReturnType<typeof useOrganizationSettingsQuery>;
export type OrganizationSettingsLazyQueryHookResult = ReturnType<typeof useOrganizationSettingsLazyQuery>;
export type OrganizationSettingsSuspenseQueryHookResult = ReturnType<typeof useOrganizationSettingsSuspenseQuery>;
export type OrganizationSettingsQueryResult = Apollo.QueryResult<OrganizationSettingsQuery, OrganizationSettingsQueryVariables>;
export const UpdateOrganizationProfileDocument = gql`
    mutation UpdateOrganizationProfile($input: UpdateOrganizationProfileInput!) {
  updateOrganizationProfile(input: $input) {
    id
    name
    slug
    logoStorageKey
    hasLogo
    status
    updatedAt
  }
}
    `;
export type UpdateOrganizationProfileMutationFn = Apollo.MutationFunction<UpdateOrganizationProfileMutation, UpdateOrganizationProfileMutationVariables>;

/**
 * __useUpdateOrganizationProfileMutation__
 *
 * To run a mutation, you first call `useUpdateOrganizationProfileMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useUpdateOrganizationProfileMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [updateOrganizationProfileMutation, { data, loading, error }] = useUpdateOrganizationProfileMutation({
 *   variables: {
 *      input: // value for 'input'
 *   },
 * });
 */
export function useUpdateOrganizationProfileMutation(baseOptions?: Apollo.MutationHookOptions<UpdateOrganizationProfileMutation, UpdateOrganizationProfileMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<UpdateOrganizationProfileMutation, UpdateOrganizationProfileMutationVariables>(UpdateOrganizationProfileDocument, options);
      }
export type UpdateOrganizationProfileMutationHookResult = ReturnType<typeof useUpdateOrganizationProfileMutation>;
export type UpdateOrganizationProfileMutationResult = Apollo.MutationResult<UpdateOrganizationProfileMutation>;
export type UpdateOrganizationProfileMutationOptions = Apollo.BaseMutationOptions<UpdateOrganizationProfileMutation, UpdateOrganizationProfileMutationVariables>;
export const UpdateOrganizationSettingsDocument = gql`
    mutation UpdateOrganizationSettings($input: UpdateOrganizationSettingsInput!) {
  updateOrganizationSettings(input: $input) {
    id
    organizationId
    defaultCurrency
    defaultTaxRate
    timezone
    defaultPhoneCountry
    fiscalYearStartMonth
    staleDealInactivityDays
    staleDealStageDays
    taskReminderLeadMinutes
    renewalAlertLeadDaysJson
    repVisibilityScope
    leadScoreHotThreshold
    leadScoreWarmThreshold
    activityOutcomeTagsJson
    rolePoliciesJson {
      repMaxDiscountPercent
      managerMaxDiscountPercent
      repCanReopenClosedDeals
    }
    currencyRates {
      id
      organizationId
      currencyCode
      rateToBase
      updatedAt
    }
    updatedAt
  }
}
    `;
export type UpdateOrganizationSettingsMutationFn = Apollo.MutationFunction<UpdateOrganizationSettingsMutation, UpdateOrganizationSettingsMutationVariables>;

/**
 * __useUpdateOrganizationSettingsMutation__
 *
 * To run a mutation, you first call `useUpdateOrganizationSettingsMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useUpdateOrganizationSettingsMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [updateOrganizationSettingsMutation, { data, loading, error }] = useUpdateOrganizationSettingsMutation({
 *   variables: {
 *      input: // value for 'input'
 *   },
 * });
 */
export function useUpdateOrganizationSettingsMutation(baseOptions?: Apollo.MutationHookOptions<UpdateOrganizationSettingsMutation, UpdateOrganizationSettingsMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<UpdateOrganizationSettingsMutation, UpdateOrganizationSettingsMutationVariables>(UpdateOrganizationSettingsDocument, options);
      }
export type UpdateOrganizationSettingsMutationHookResult = ReturnType<typeof useUpdateOrganizationSettingsMutation>;
export type UpdateOrganizationSettingsMutationResult = Apollo.MutationResult<UpdateOrganizationSettingsMutation>;
export type UpdateOrganizationSettingsMutationOptions = Apollo.BaseMutationOptions<UpdateOrganizationSettingsMutation, UpdateOrganizationSettingsMutationVariables>;
export const UpsertCurrencyRateDocument = gql`
    mutation UpsertCurrencyRate($input: UpsertCurrencyRateInput!) {
  upsertCurrencyRate(input: $input) {
    id
    organizationId
    currencyCode
    rateToBase
    updatedAt
  }
}
    `;
export type UpsertCurrencyRateMutationFn = Apollo.MutationFunction<UpsertCurrencyRateMutation, UpsertCurrencyRateMutationVariables>;

/**
 * __useUpsertCurrencyRateMutation__
 *
 * To run a mutation, you first call `useUpsertCurrencyRateMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useUpsertCurrencyRateMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [upsertCurrencyRateMutation, { data, loading, error }] = useUpsertCurrencyRateMutation({
 *   variables: {
 *      input: // value for 'input'
 *   },
 * });
 */
export function useUpsertCurrencyRateMutation(baseOptions?: Apollo.MutationHookOptions<UpsertCurrencyRateMutation, UpsertCurrencyRateMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<UpsertCurrencyRateMutation, UpsertCurrencyRateMutationVariables>(UpsertCurrencyRateDocument, options);
      }
export type UpsertCurrencyRateMutationHookResult = ReturnType<typeof useUpsertCurrencyRateMutation>;
export type UpsertCurrencyRateMutationResult = Apollo.MutationResult<UpsertCurrencyRateMutation>;
export type UpsertCurrencyRateMutationOptions = Apollo.BaseMutationOptions<UpsertCurrencyRateMutation, UpsertCurrencyRateMutationVariables>;
export const LeadsDocument = gql`
    query Leads($filter: LeadFilterInput, $pagination: OffsetPaginationInput) {
  leads(filter: $filter, pagination: $pagination) {
    items {
      id
      firstName
      lastName
      companyName
      email
      phone
      status
      source
      score
      scoreTier
      scoreBreakdownJson
      estimatedValue
      notes
      tags
      ownerId
      convertedAt
      convertedDealId
      version
      createdAt
    }
    totalCount
    page
    pageSize
    totalPages
  }
}
    `;

/**
 * __useLeadsQuery__
 *
 * To run a query within a React component, call `useLeadsQuery` and pass it any options that fit your needs.
 * When your component renders, `useLeadsQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useLeadsQuery({
 *   variables: {
 *      filter: // value for 'filter'
 *      pagination: // value for 'pagination'
 *   },
 * });
 */
export function useLeadsQuery(baseOptions?: Apollo.QueryHookOptions<LeadsQuery, LeadsQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<LeadsQuery, LeadsQueryVariables>(LeadsDocument, options);
      }
export function useLeadsLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<LeadsQuery, LeadsQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<LeadsQuery, LeadsQueryVariables>(LeadsDocument, options);
        }
// @ts-ignore
export function useLeadsSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<LeadsQuery, LeadsQueryVariables>): Apollo.UseSuspenseQueryResult<LeadsQuery, LeadsQueryVariables>;
export function useLeadsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<LeadsQuery, LeadsQueryVariables>): Apollo.UseSuspenseQueryResult<LeadsQuery | undefined, LeadsQueryVariables>;
export function useLeadsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<LeadsQuery, LeadsQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<LeadsQuery, LeadsQueryVariables>(LeadsDocument, options);
        }
export type LeadsQueryHookResult = ReturnType<typeof useLeadsQuery>;
export type LeadsLazyQueryHookResult = ReturnType<typeof useLeadsLazyQuery>;
export type LeadsSuspenseQueryHookResult = ReturnType<typeof useLeadsSuspenseQuery>;
export type LeadsQueryResult = Apollo.QueryResult<LeadsQuery, LeadsQueryVariables>;
export const LeadByIdDocument = gql`
    query LeadById($id: UUID!) {
  lead(id: $id) {
    id
    firstName
    lastName
    jobTitle
    companyName
    email
    phone
    status
    source
    score
    scoreTier
    scoreBreakdownJson
    estimatedValue
    notes
    tags
    ownershipHistory {
      id
      leadId
      previousOwnerId
      previousOwner {
        id
        fullName
      }
      newOwnerId
      newOwner {
        id
        fullName
      }
      changedById
      changedBy {
        id
        fullName
      }
      assignmentMode
      reason
      changedAt
    }
    ownerId
    convertedAt
    convertedCompanyId
    convertedCompany {
      id
      name
    }
    convertedContactId
    convertedContact {
      id
      firstName
      lastName
      email
    }
    convertedDealId
    convertedDeal {
      id
      title
    }
    version
    createdAt
    updatedAt
  }
}
    `;

/**
 * __useLeadByIdQuery__
 *
 * To run a query within a React component, call `useLeadByIdQuery` and pass it any options that fit your needs.
 * When your component renders, `useLeadByIdQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useLeadByIdQuery({
 *   variables: {
 *      id: // value for 'id'
 *   },
 * });
 */
export function useLeadByIdQuery(baseOptions: Apollo.QueryHookOptions<LeadByIdQuery, LeadByIdQueryVariables> & ({ variables: LeadByIdQueryVariables; skip?: boolean; } | { skip: boolean; }) ) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<LeadByIdQuery, LeadByIdQueryVariables>(LeadByIdDocument, options);
      }
export function useLeadByIdLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<LeadByIdQuery, LeadByIdQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<LeadByIdQuery, LeadByIdQueryVariables>(LeadByIdDocument, options);
        }
// @ts-ignore
export function useLeadByIdSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<LeadByIdQuery, LeadByIdQueryVariables>): Apollo.UseSuspenseQueryResult<LeadByIdQuery, LeadByIdQueryVariables>;
export function useLeadByIdSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<LeadByIdQuery, LeadByIdQueryVariables>): Apollo.UseSuspenseQueryResult<LeadByIdQuery | undefined, LeadByIdQueryVariables>;
export function useLeadByIdSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<LeadByIdQuery, LeadByIdQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<LeadByIdQuery, LeadByIdQueryVariables>(LeadByIdDocument, options);
        }
export type LeadByIdQueryHookResult = ReturnType<typeof useLeadByIdQuery>;
export type LeadByIdLazyQueryHookResult = ReturnType<typeof useLeadByIdLazyQuery>;
export type LeadByIdSuspenseQueryHookResult = ReturnType<typeof useLeadByIdSuspenseQuery>;
export type LeadByIdQueryResult = Apollo.QueryResult<LeadByIdQuery, LeadByIdQueryVariables>;
export const CreateLeadDocument = gql`
    mutation CreateLead($input: CreateLeadInput!) {
  createLead(input: $input) {
    lead {
      id
      firstName
      lastName
      companyName
      email
      phone
      status
      source
      score
      scoreTier
      scoreBreakdownJson
      estimatedValue
      notes
      tags
      ownerId
      version
      createdAt
    }
    dedupAction
    matchedLeadId
    duplicateMatch {
      leadId
      matchType
      matchedNormalizedEmail
      matchedNormalizedPhone
    }
  }
}
    `;
export type CreateLeadMutationFn = Apollo.MutationFunction<CreateLeadMutation, CreateLeadMutationVariables>;

/**
 * __useCreateLeadMutation__
 *
 * To run a mutation, you first call `useCreateLeadMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useCreateLeadMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [createLeadMutation, { data, loading, error }] = useCreateLeadMutation({
 *   variables: {
 *      input: // value for 'input'
 *   },
 * });
 */
export function useCreateLeadMutation(baseOptions?: Apollo.MutationHookOptions<CreateLeadMutation, CreateLeadMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<CreateLeadMutation, CreateLeadMutationVariables>(CreateLeadDocument, options);
      }
export type CreateLeadMutationHookResult = ReturnType<typeof useCreateLeadMutation>;
export type CreateLeadMutationResult = Apollo.MutationResult<CreateLeadMutation>;
export type CreateLeadMutationOptions = Apollo.BaseMutationOptions<CreateLeadMutation, CreateLeadMutationVariables>;
export const UpdateLeadDocument = gql`
    mutation UpdateLead($id: UUID!, $input: UpdateLeadInput!) {
  updateLead(id: $id, input: $input) {
    id
    firstName
    lastName
    companyName
    email
    phone
    status
    source
    score
    estimatedValue
    notes
    ownerId
    version
    updatedAt
  }
}
    `;
export type UpdateLeadMutationFn = Apollo.MutationFunction<UpdateLeadMutation, UpdateLeadMutationVariables>;

/**
 * __useUpdateLeadMutation__
 *
 * To run a mutation, you first call `useUpdateLeadMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useUpdateLeadMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [updateLeadMutation, { data, loading, error }] = useUpdateLeadMutation({
 *   variables: {
 *      id: // value for 'id'
 *      input: // value for 'input'
 *   },
 * });
 */
export function useUpdateLeadMutation(baseOptions?: Apollo.MutationHookOptions<UpdateLeadMutation, UpdateLeadMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<UpdateLeadMutation, UpdateLeadMutationVariables>(UpdateLeadDocument, options);
      }
export type UpdateLeadMutationHookResult = ReturnType<typeof useUpdateLeadMutation>;
export type UpdateLeadMutationResult = Apollo.MutationResult<UpdateLeadMutation>;
export type UpdateLeadMutationOptions = Apollo.BaseMutationOptions<UpdateLeadMutation, UpdateLeadMutationVariables>;
export const DeleteLeadDocument = gql`
    mutation DeleteLead($id: UUID!, $version: Int!) {
  deleteLead(id: $id, version: $version) {
    id
    deletedAt
    version
  }
}
    `;
export type DeleteLeadMutationFn = Apollo.MutationFunction<DeleteLeadMutation, DeleteLeadMutationVariables>;

/**
 * __useDeleteLeadMutation__
 *
 * To run a mutation, you first call `useDeleteLeadMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useDeleteLeadMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [deleteLeadMutation, { data, loading, error }] = useDeleteLeadMutation({
 *   variables: {
 *      id: // value for 'id'
 *      version: // value for 'version'
 *   },
 * });
 */
export function useDeleteLeadMutation(baseOptions?: Apollo.MutationHookOptions<DeleteLeadMutation, DeleteLeadMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<DeleteLeadMutation, DeleteLeadMutationVariables>(DeleteLeadDocument, options);
      }
export type DeleteLeadMutationHookResult = ReturnType<typeof useDeleteLeadMutation>;
export type DeleteLeadMutationResult = Apollo.MutationResult<DeleteLeadMutation>;
export type DeleteLeadMutationOptions = Apollo.BaseMutationOptions<DeleteLeadMutation, DeleteLeadMutationVariables>;
export const CheckLeadDuplicateDocument = gql`
    mutation CheckLeadDuplicate($email: String, $phone: String) {
  checkLeadDuplicate(email: $email, phone: $phone) {
    leadId
    matchType
    matchedNormalizedEmail
    matchedNormalizedPhone
  }
}
    `;
export type CheckLeadDuplicateMutationFn = Apollo.MutationFunction<CheckLeadDuplicateMutation, CheckLeadDuplicateMutationVariables>;

/**
 * __useCheckLeadDuplicateMutation__
 *
 * To run a mutation, you first call `useCheckLeadDuplicateMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useCheckLeadDuplicateMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [checkLeadDuplicateMutation, { data, loading, error }] = useCheckLeadDuplicateMutation({
 *   variables: {
 *      email: // value for 'email'
 *      phone: // value for 'phone'
 *   },
 * });
 */
export function useCheckLeadDuplicateMutation(baseOptions?: Apollo.MutationHookOptions<CheckLeadDuplicateMutation, CheckLeadDuplicateMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<CheckLeadDuplicateMutation, CheckLeadDuplicateMutationVariables>(CheckLeadDuplicateDocument, options);
      }
export type CheckLeadDuplicateMutationHookResult = ReturnType<typeof useCheckLeadDuplicateMutation>;
export type CheckLeadDuplicateMutationResult = Apollo.MutationResult<CheckLeadDuplicateMutation>;
export type CheckLeadDuplicateMutationOptions = Apollo.BaseMutationOptions<CheckLeadDuplicateMutation, CheckLeadDuplicateMutationVariables>;
export const FindLeadDuplicatesDocument = gql`
    query FindLeadDuplicates($email: String, $phone: String) {
  findLeadDuplicates(email: $email, phone: $phone) {
    entityType
    entityId
    matchType
    matchedNormalizedEmail
    matchedNormalizedPhone
  }
}
    `;

/**
 * __useFindLeadDuplicatesQuery__
 *
 * To run a query within a React component, call `useFindLeadDuplicatesQuery` and pass it any options that fit your needs.
 * When your component renders, `useFindLeadDuplicatesQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useFindLeadDuplicatesQuery({
 *   variables: {
 *      email: // value for 'email'
 *      phone: // value for 'phone'
 *   },
 * });
 */
export function useFindLeadDuplicatesQuery(baseOptions?: Apollo.QueryHookOptions<FindLeadDuplicatesQuery, FindLeadDuplicatesQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<FindLeadDuplicatesQuery, FindLeadDuplicatesQueryVariables>(FindLeadDuplicatesDocument, options);
      }
export function useFindLeadDuplicatesLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<FindLeadDuplicatesQuery, FindLeadDuplicatesQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<FindLeadDuplicatesQuery, FindLeadDuplicatesQueryVariables>(FindLeadDuplicatesDocument, options);
        }
// @ts-ignore
export function useFindLeadDuplicatesSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<FindLeadDuplicatesQuery, FindLeadDuplicatesQueryVariables>): Apollo.UseSuspenseQueryResult<FindLeadDuplicatesQuery, FindLeadDuplicatesQueryVariables>;
export function useFindLeadDuplicatesSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<FindLeadDuplicatesQuery, FindLeadDuplicatesQueryVariables>): Apollo.UseSuspenseQueryResult<FindLeadDuplicatesQuery | undefined, FindLeadDuplicatesQueryVariables>;
export function useFindLeadDuplicatesSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<FindLeadDuplicatesQuery, FindLeadDuplicatesQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<FindLeadDuplicatesQuery, FindLeadDuplicatesQueryVariables>(FindLeadDuplicatesDocument, options);
        }
export type FindLeadDuplicatesQueryHookResult = ReturnType<typeof useFindLeadDuplicatesQuery>;
export type FindLeadDuplicatesLazyQueryHookResult = ReturnType<typeof useFindLeadDuplicatesLazyQuery>;
export type FindLeadDuplicatesSuspenseQueryHookResult = ReturnType<typeof useFindLeadDuplicatesSuspenseQuery>;
export type FindLeadDuplicatesQueryResult = Apollo.QueryResult<FindLeadDuplicatesQuery, FindLeadDuplicatesQueryVariables>;
export const CsvImportJobDocument = gql`
    query CsvImportJob($jobId: UUID!, $statusFilter: CsvImportRowStatus, $page: Int, $pageSize: Int) {
  csvImportJob(
    jobId: $jobId
    statusFilter: $statusFilter
    page: $page
    pageSize: $pageSize
  ) {
    id
    status
    totalRows
    processedRows
    createdRows
    skippedRows
    mergedRows
    failedRows
    errorMessage
    errorReportStorageKey
    rows {
      id
      rowNumber
      status
      matchType
      resolution
      matchedLeadId
      matchedContactId
      errorMessage
    }
    totalRowCount
    page
    pageSize
    totalPages
  }
}
    `;

/**
 * __useCsvImportJobQuery__
 *
 * To run a query within a React component, call `useCsvImportJobQuery` and pass it any options that fit your needs.
 * When your component renders, `useCsvImportJobQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useCsvImportJobQuery({
 *   variables: {
 *      jobId: // value for 'jobId'
 *      statusFilter: // value for 'statusFilter'
 *      page: // value for 'page'
 *      pageSize: // value for 'pageSize'
 *   },
 * });
 */
export function useCsvImportJobQuery(baseOptions: Apollo.QueryHookOptions<CsvImportJobQuery, CsvImportJobQueryVariables> & ({ variables: CsvImportJobQueryVariables; skip?: boolean; } | { skip: boolean; }) ) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<CsvImportJobQuery, CsvImportJobQueryVariables>(CsvImportJobDocument, options);
      }
export function useCsvImportJobLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<CsvImportJobQuery, CsvImportJobQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<CsvImportJobQuery, CsvImportJobQueryVariables>(CsvImportJobDocument, options);
        }
// @ts-ignore
export function useCsvImportJobSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<CsvImportJobQuery, CsvImportJobQueryVariables>): Apollo.UseSuspenseQueryResult<CsvImportJobQuery, CsvImportJobQueryVariables>;
export function useCsvImportJobSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<CsvImportJobQuery, CsvImportJobQueryVariables>): Apollo.UseSuspenseQueryResult<CsvImportJobQuery | undefined, CsvImportJobQueryVariables>;
export function useCsvImportJobSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<CsvImportJobQuery, CsvImportJobQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<CsvImportJobQuery, CsvImportJobQueryVariables>(CsvImportJobDocument, options);
        }
export type CsvImportJobQueryHookResult = ReturnType<typeof useCsvImportJobQuery>;
export type CsvImportJobLazyQueryHookResult = ReturnType<typeof useCsvImportJobLazyQuery>;
export type CsvImportJobSuspenseQueryHookResult = ReturnType<typeof useCsvImportJobSuspenseQuery>;
export type CsvImportJobQueryResult = Apollo.QueryResult<CsvImportJobQuery, CsvImportJobQueryVariables>;
export const BulkAssignLeadsDocument = gql`
    mutation BulkAssignLeads($input: BulkAssignLeadsInput!) {
  bulkAssignLeads(input: $input) {
    total
    succeeded
    failed
    items {
      leadId
      success
      error
    }
  }
}
    `;
export type BulkAssignLeadsMutationFn = Apollo.MutationFunction<BulkAssignLeadsMutation, BulkAssignLeadsMutationVariables>;

/**
 * __useBulkAssignLeadsMutation__
 *
 * To run a mutation, you first call `useBulkAssignLeadsMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useBulkAssignLeadsMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [bulkAssignLeadsMutation, { data, loading, error }] = useBulkAssignLeadsMutation({
 *   variables: {
 *      input: // value for 'input'
 *   },
 * });
 */
export function useBulkAssignLeadsMutation(baseOptions?: Apollo.MutationHookOptions<BulkAssignLeadsMutation, BulkAssignLeadsMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<BulkAssignLeadsMutation, BulkAssignLeadsMutationVariables>(BulkAssignLeadsDocument, options);
      }
export type BulkAssignLeadsMutationHookResult = ReturnType<typeof useBulkAssignLeadsMutation>;
export type BulkAssignLeadsMutationResult = Apollo.MutationResult<BulkAssignLeadsMutation>;
export type BulkAssignLeadsMutationOptions = Apollo.BaseMutationOptions<BulkAssignLeadsMutation, BulkAssignLeadsMutationVariables>;
export const BulkTagLeadsDocument = gql`
    mutation BulkTagLeads($input: BulkTagLeadsInput!) {
  bulkTagLeads(input: $input) {
    total
    succeeded
    failed
    items {
      leadId
      success
      error
    }
  }
}
    `;
export type BulkTagLeadsMutationFn = Apollo.MutationFunction<BulkTagLeadsMutation, BulkTagLeadsMutationVariables>;

/**
 * __useBulkTagLeadsMutation__
 *
 * To run a mutation, you first call `useBulkTagLeadsMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useBulkTagLeadsMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [bulkTagLeadsMutation, { data, loading, error }] = useBulkTagLeadsMutation({
 *   variables: {
 *      input: // value for 'input'
 *   },
 * });
 */
export function useBulkTagLeadsMutation(baseOptions?: Apollo.MutationHookOptions<BulkTagLeadsMutation, BulkTagLeadsMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<BulkTagLeadsMutation, BulkTagLeadsMutationVariables>(BulkTagLeadsDocument, options);
      }
export type BulkTagLeadsMutationHookResult = ReturnType<typeof useBulkTagLeadsMutation>;
export type BulkTagLeadsMutationResult = Apollo.MutationResult<BulkTagLeadsMutation>;
export type BulkTagLeadsMutationOptions = Apollo.BaseMutationOptions<BulkTagLeadsMutation, BulkTagLeadsMutationVariables>;
export const BulkSoftDeleteLeadsDocument = gql`
    mutation BulkSoftDeleteLeads($input: BulkSoftDeleteLeadsInput!) {
  bulkSoftDeleteLeads(input: $input) {
    total
    succeeded
    failed
    items {
      leadId
      success
      error
    }
  }
}
    `;
export type BulkSoftDeleteLeadsMutationFn = Apollo.MutationFunction<BulkSoftDeleteLeadsMutation, BulkSoftDeleteLeadsMutationVariables>;

/**
 * __useBulkSoftDeleteLeadsMutation__
 *
 * To run a mutation, you first call `useBulkSoftDeleteLeadsMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useBulkSoftDeleteLeadsMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [bulkSoftDeleteLeadsMutation, { data, loading, error }] = useBulkSoftDeleteLeadsMutation({
 *   variables: {
 *      input: // value for 'input'
 *   },
 * });
 */
export function useBulkSoftDeleteLeadsMutation(baseOptions?: Apollo.MutationHookOptions<BulkSoftDeleteLeadsMutation, BulkSoftDeleteLeadsMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<BulkSoftDeleteLeadsMutation, BulkSoftDeleteLeadsMutationVariables>(BulkSoftDeleteLeadsDocument, options);
      }
export type BulkSoftDeleteLeadsMutationHookResult = ReturnType<typeof useBulkSoftDeleteLeadsMutation>;
export type BulkSoftDeleteLeadsMutationResult = Apollo.MutationResult<BulkSoftDeleteLeadsMutation>;
export type BulkSoftDeleteLeadsMutationOptions = Apollo.BaseMutationOptions<BulkSoftDeleteLeadsMutation, BulkSoftDeleteLeadsMutationVariables>;
export const ConvertLeadToDealDocument = gql`
    mutation ConvertLeadToDeal($id: UUID!, $input: ConvertLeadToDealInput!) {
  convertLeadToDeal(id: $id, input: $input) {
    lead {
      id
      status
      convertedAt
      convertedCompanyId
      convertedContactId
      convertedDealId
      version
    }
    companyId
    contactId
    deal {
      id
      title
      value
      currency
      status
      stageId
      companyId
      contactId
      ownerId
      expectedCloseDate
      version
    }
  }
}
    `;
export type ConvertLeadToDealMutationFn = Apollo.MutationFunction<ConvertLeadToDealMutation, ConvertLeadToDealMutationVariables>;

/**
 * __useConvertLeadToDealMutation__
 *
 * To run a mutation, you first call `useConvertLeadToDealMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useConvertLeadToDealMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [convertLeadToDealMutation, { data, loading, error }] = useConvertLeadToDealMutation({
 *   variables: {
 *      id: // value for 'id'
 *      input: // value for 'input'
 *   },
 * });
 */
export function useConvertLeadToDealMutation(baseOptions?: Apollo.MutationHookOptions<ConvertLeadToDealMutation, ConvertLeadToDealMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<ConvertLeadToDealMutation, ConvertLeadToDealMutationVariables>(ConvertLeadToDealDocument, options);
      }
export type ConvertLeadToDealMutationHookResult = ReturnType<typeof useConvertLeadToDealMutation>;
export type ConvertLeadToDealMutationResult = Apollo.MutationResult<ConvertLeadToDealMutation>;
export type ConvertLeadToDealMutationOptions = Apollo.BaseMutationOptions<ConvertLeadToDealMutation, ConvertLeadToDealMutationVariables>;
export const CompaniesDocument = gql`
    query Companies($filter: CompanyFilterInput, $pagination: OffsetPaginationInput) {
  companies(filter: $filter, pagination: $pagination) {
    items {
      id
      name
      website
      industry
      phone
      address
      notes
      ownerId
      version
      createdAt
      updatedAt
    }
    totalCount
    page
    pageSize
    totalPages
  }
}
    `;

/**
 * __useCompaniesQuery__
 *
 * To run a query within a React component, call `useCompaniesQuery` and pass it any options that fit your needs.
 * When your component renders, `useCompaniesQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useCompaniesQuery({
 *   variables: {
 *      filter: // value for 'filter'
 *      pagination: // value for 'pagination'
 *   },
 * });
 */
export function useCompaniesQuery(baseOptions?: Apollo.QueryHookOptions<CompaniesQuery, CompaniesQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<CompaniesQuery, CompaniesQueryVariables>(CompaniesDocument, options);
      }
export function useCompaniesLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<CompaniesQuery, CompaniesQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<CompaniesQuery, CompaniesQueryVariables>(CompaniesDocument, options);
        }
// @ts-ignore
export function useCompaniesSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<CompaniesQuery, CompaniesQueryVariables>): Apollo.UseSuspenseQueryResult<CompaniesQuery, CompaniesQueryVariables>;
export function useCompaniesSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<CompaniesQuery, CompaniesQueryVariables>): Apollo.UseSuspenseQueryResult<CompaniesQuery | undefined, CompaniesQueryVariables>;
export function useCompaniesSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<CompaniesQuery, CompaniesQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<CompaniesQuery, CompaniesQueryVariables>(CompaniesDocument, options);
        }
export type CompaniesQueryHookResult = ReturnType<typeof useCompaniesQuery>;
export type CompaniesLazyQueryHookResult = ReturnType<typeof useCompaniesLazyQuery>;
export type CompaniesSuspenseQueryHookResult = ReturnType<typeof useCompaniesSuspenseQuery>;
export type CompaniesQueryResult = Apollo.QueryResult<CompaniesQuery, CompaniesQueryVariables>;
export const CompanyByIdDocument = gql`
    query CompanyById($id: UUID!) {
  company(id: $id) {
    id
    name
    website
    industry
    phone
    address
    notes
    ownerId
    version
    createdAt
    updatedAt
  }
}
    `;

/**
 * __useCompanyByIdQuery__
 *
 * To run a query within a React component, call `useCompanyByIdQuery` and pass it any options that fit your needs.
 * When your component renders, `useCompanyByIdQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useCompanyByIdQuery({
 *   variables: {
 *      id: // value for 'id'
 *   },
 * });
 */
export function useCompanyByIdQuery(baseOptions: Apollo.QueryHookOptions<CompanyByIdQuery, CompanyByIdQueryVariables> & ({ variables: CompanyByIdQueryVariables; skip?: boolean; } | { skip: boolean; }) ) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<CompanyByIdQuery, CompanyByIdQueryVariables>(CompanyByIdDocument, options);
      }
export function useCompanyByIdLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<CompanyByIdQuery, CompanyByIdQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<CompanyByIdQuery, CompanyByIdQueryVariables>(CompanyByIdDocument, options);
        }
// @ts-ignore
export function useCompanyByIdSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<CompanyByIdQuery, CompanyByIdQueryVariables>): Apollo.UseSuspenseQueryResult<CompanyByIdQuery, CompanyByIdQueryVariables>;
export function useCompanyByIdSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<CompanyByIdQuery, CompanyByIdQueryVariables>): Apollo.UseSuspenseQueryResult<CompanyByIdQuery | undefined, CompanyByIdQueryVariables>;
export function useCompanyByIdSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<CompanyByIdQuery, CompanyByIdQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<CompanyByIdQuery, CompanyByIdQueryVariables>(CompanyByIdDocument, options);
        }
export type CompanyByIdQueryHookResult = ReturnType<typeof useCompanyByIdQuery>;
export type CompanyByIdLazyQueryHookResult = ReturnType<typeof useCompanyByIdLazyQuery>;
export type CompanyByIdSuspenseQueryHookResult = ReturnType<typeof useCompanyByIdSuspenseQuery>;
export type CompanyByIdQueryResult = Apollo.QueryResult<CompanyByIdQuery, CompanyByIdQueryVariables>;
export const CreateCompanyDocument = gql`
    mutation CreateCompany($input: CreateCompanyInput!) {
  createCompany(input: $input) {
    id
    name
    website
    industry
    phone
    address
    notes
    ownerId
    version
    createdAt
    updatedAt
  }
}
    `;
export type CreateCompanyMutationFn = Apollo.MutationFunction<CreateCompanyMutation, CreateCompanyMutationVariables>;

/**
 * __useCreateCompanyMutation__
 *
 * To run a mutation, you first call `useCreateCompanyMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useCreateCompanyMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [createCompanyMutation, { data, loading, error }] = useCreateCompanyMutation({
 *   variables: {
 *      input: // value for 'input'
 *   },
 * });
 */
export function useCreateCompanyMutation(baseOptions?: Apollo.MutationHookOptions<CreateCompanyMutation, CreateCompanyMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<CreateCompanyMutation, CreateCompanyMutationVariables>(CreateCompanyDocument, options);
      }
export type CreateCompanyMutationHookResult = ReturnType<typeof useCreateCompanyMutation>;
export type CreateCompanyMutationResult = Apollo.MutationResult<CreateCompanyMutation>;
export type CreateCompanyMutationOptions = Apollo.BaseMutationOptions<CreateCompanyMutation, CreateCompanyMutationVariables>;
export const UpdateCompanyDocument = gql`
    mutation UpdateCompany($id: UUID!, $input: UpdateCompanyInput!) {
  updateCompany(id: $id, input: $input) {
    id
    name
    website
    industry
    phone
    address
    notes
    ownerId
    version
    updatedAt
  }
}
    `;
export type UpdateCompanyMutationFn = Apollo.MutationFunction<UpdateCompanyMutation, UpdateCompanyMutationVariables>;

/**
 * __useUpdateCompanyMutation__
 *
 * To run a mutation, you first call `useUpdateCompanyMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useUpdateCompanyMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [updateCompanyMutation, { data, loading, error }] = useUpdateCompanyMutation({
 *   variables: {
 *      id: // value for 'id'
 *      input: // value for 'input'
 *   },
 * });
 */
export function useUpdateCompanyMutation(baseOptions?: Apollo.MutationHookOptions<UpdateCompanyMutation, UpdateCompanyMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<UpdateCompanyMutation, UpdateCompanyMutationVariables>(UpdateCompanyDocument, options);
      }
export type UpdateCompanyMutationHookResult = ReturnType<typeof useUpdateCompanyMutation>;
export type UpdateCompanyMutationResult = Apollo.MutationResult<UpdateCompanyMutation>;
export type UpdateCompanyMutationOptions = Apollo.BaseMutationOptions<UpdateCompanyMutation, UpdateCompanyMutationVariables>;
export const DeleteCompanyDocument = gql`
    mutation DeleteCompany($id: UUID!, $version: Int!) {
  deleteCompany(id: $id, version: $version) {
    id
    deletedAt
    version
  }
}
    `;
export type DeleteCompanyMutationFn = Apollo.MutationFunction<DeleteCompanyMutation, DeleteCompanyMutationVariables>;

/**
 * __useDeleteCompanyMutation__
 *
 * To run a mutation, you first call `useDeleteCompanyMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useDeleteCompanyMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [deleteCompanyMutation, { data, loading, error }] = useDeleteCompanyMutation({
 *   variables: {
 *      id: // value for 'id'
 *      version: // value for 'version'
 *   },
 * });
 */
export function useDeleteCompanyMutation(baseOptions?: Apollo.MutationHookOptions<DeleteCompanyMutation, DeleteCompanyMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<DeleteCompanyMutation, DeleteCompanyMutationVariables>(DeleteCompanyDocument, options);
      }
export type DeleteCompanyMutationHookResult = ReturnType<typeof useDeleteCompanyMutation>;
export type DeleteCompanyMutationResult = Apollo.MutationResult<DeleteCompanyMutation>;
export type DeleteCompanyMutationOptions = Apollo.BaseMutationOptions<DeleteCompanyMutation, DeleteCompanyMutationVariables>;
export const ContactsDocument = gql`
    query Contacts($filter: ContactFilterInput, $pagination: OffsetPaginationInput) {
  contacts(filter: $filter, pagination: $pagination) {
    items {
      id
      firstName
      lastName
      email
      phone
      jobTitle
      companyId
      company {
        id
        name
      }
      ownerId
      version
      createdAt
      updatedAt
    }
    totalCount
    page
    pageSize
    totalPages
  }
}
    `;

/**
 * __useContactsQuery__
 *
 * To run a query within a React component, call `useContactsQuery` and pass it any options that fit your needs.
 * When your component renders, `useContactsQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useContactsQuery({
 *   variables: {
 *      filter: // value for 'filter'
 *      pagination: // value for 'pagination'
 *   },
 * });
 */
export function useContactsQuery(baseOptions?: Apollo.QueryHookOptions<ContactsQuery, ContactsQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<ContactsQuery, ContactsQueryVariables>(ContactsDocument, options);
      }
export function useContactsLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<ContactsQuery, ContactsQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<ContactsQuery, ContactsQueryVariables>(ContactsDocument, options);
        }
// @ts-ignore
export function useContactsSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<ContactsQuery, ContactsQueryVariables>): Apollo.UseSuspenseQueryResult<ContactsQuery, ContactsQueryVariables>;
export function useContactsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<ContactsQuery, ContactsQueryVariables>): Apollo.UseSuspenseQueryResult<ContactsQuery | undefined, ContactsQueryVariables>;
export function useContactsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<ContactsQuery, ContactsQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<ContactsQuery, ContactsQueryVariables>(ContactsDocument, options);
        }
export type ContactsQueryHookResult = ReturnType<typeof useContactsQuery>;
export type ContactsLazyQueryHookResult = ReturnType<typeof useContactsLazyQuery>;
export type ContactsSuspenseQueryHookResult = ReturnType<typeof useContactsSuspenseQuery>;
export type ContactsQueryResult = Apollo.QueryResult<ContactsQuery, ContactsQueryVariables>;
export const ContactByIdDocument = gql`
    query ContactById($id: UUID!) {
  contact(id: $id) {
    id
    firstName
    lastName
    email
    phone
    jobTitle
    companyId
    ownerId
    version
    createdAt
    updatedAt
  }
}
    `;

/**
 * __useContactByIdQuery__
 *
 * To run a query within a React component, call `useContactByIdQuery` and pass it any options that fit your needs.
 * When your component renders, `useContactByIdQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useContactByIdQuery({
 *   variables: {
 *      id: // value for 'id'
 *   },
 * });
 */
export function useContactByIdQuery(baseOptions: Apollo.QueryHookOptions<ContactByIdQuery, ContactByIdQueryVariables> & ({ variables: ContactByIdQueryVariables; skip?: boolean; } | { skip: boolean; }) ) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<ContactByIdQuery, ContactByIdQueryVariables>(ContactByIdDocument, options);
      }
export function useContactByIdLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<ContactByIdQuery, ContactByIdQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<ContactByIdQuery, ContactByIdQueryVariables>(ContactByIdDocument, options);
        }
// @ts-ignore
export function useContactByIdSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<ContactByIdQuery, ContactByIdQueryVariables>): Apollo.UseSuspenseQueryResult<ContactByIdQuery, ContactByIdQueryVariables>;
export function useContactByIdSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<ContactByIdQuery, ContactByIdQueryVariables>): Apollo.UseSuspenseQueryResult<ContactByIdQuery | undefined, ContactByIdQueryVariables>;
export function useContactByIdSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<ContactByIdQuery, ContactByIdQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<ContactByIdQuery, ContactByIdQueryVariables>(ContactByIdDocument, options);
        }
export type ContactByIdQueryHookResult = ReturnType<typeof useContactByIdQuery>;
export type ContactByIdLazyQueryHookResult = ReturnType<typeof useContactByIdLazyQuery>;
export type ContactByIdSuspenseQueryHookResult = ReturnType<typeof useContactByIdSuspenseQuery>;
export type ContactByIdQueryResult = Apollo.QueryResult<ContactByIdQuery, ContactByIdQueryVariables>;
export const CreateContactDocument = gql`
    mutation CreateContact($input: CreateContactInput!) {
  createContact(input: $input) {
    id
    firstName
    lastName
    email
    phone
    jobTitle
    companyId
    ownerId
    version
    createdAt
    updatedAt
  }
}
    `;
export type CreateContactMutationFn = Apollo.MutationFunction<CreateContactMutation, CreateContactMutationVariables>;

/**
 * __useCreateContactMutation__
 *
 * To run a mutation, you first call `useCreateContactMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useCreateContactMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [createContactMutation, { data, loading, error }] = useCreateContactMutation({
 *   variables: {
 *      input: // value for 'input'
 *   },
 * });
 */
export function useCreateContactMutation(baseOptions?: Apollo.MutationHookOptions<CreateContactMutation, CreateContactMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<CreateContactMutation, CreateContactMutationVariables>(CreateContactDocument, options);
      }
export type CreateContactMutationHookResult = ReturnType<typeof useCreateContactMutation>;
export type CreateContactMutationResult = Apollo.MutationResult<CreateContactMutation>;
export type CreateContactMutationOptions = Apollo.BaseMutationOptions<CreateContactMutation, CreateContactMutationVariables>;
export const UpdateContactDocument = gql`
    mutation UpdateContact($id: UUID!, $input: UpdateContactInput!) {
  updateContact(id: $id, input: $input) {
    id
    firstName
    lastName
    email
    phone
    jobTitle
    companyId
    ownerId
    version
    updatedAt
  }
}
    `;
export type UpdateContactMutationFn = Apollo.MutationFunction<UpdateContactMutation, UpdateContactMutationVariables>;

/**
 * __useUpdateContactMutation__
 *
 * To run a mutation, you first call `useUpdateContactMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useUpdateContactMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [updateContactMutation, { data, loading, error }] = useUpdateContactMutation({
 *   variables: {
 *      id: // value for 'id'
 *      input: // value for 'input'
 *   },
 * });
 */
export function useUpdateContactMutation(baseOptions?: Apollo.MutationHookOptions<UpdateContactMutation, UpdateContactMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<UpdateContactMutation, UpdateContactMutationVariables>(UpdateContactDocument, options);
      }
export type UpdateContactMutationHookResult = ReturnType<typeof useUpdateContactMutation>;
export type UpdateContactMutationResult = Apollo.MutationResult<UpdateContactMutation>;
export type UpdateContactMutationOptions = Apollo.BaseMutationOptions<UpdateContactMutation, UpdateContactMutationVariables>;
export const DeleteContactDocument = gql`
    mutation DeleteContact($id: UUID!, $version: Int!) {
  deleteContact(id: $id, version: $version) {
    id
    deletedAt
    version
  }
}
    `;
export type DeleteContactMutationFn = Apollo.MutationFunction<DeleteContactMutation, DeleteContactMutationVariables>;

/**
 * __useDeleteContactMutation__
 *
 * To run a mutation, you first call `useDeleteContactMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useDeleteContactMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [deleteContactMutation, { data, loading, error }] = useDeleteContactMutation({
 *   variables: {
 *      id: // value for 'id'
 *      version: // value for 'version'
 *   },
 * });
 */
export function useDeleteContactMutation(baseOptions?: Apollo.MutationHookOptions<DeleteContactMutation, DeleteContactMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<DeleteContactMutation, DeleteContactMutationVariables>(DeleteContactDocument, options);
      }
export type DeleteContactMutationHookResult = ReturnType<typeof useDeleteContactMutation>;
export type DeleteContactMutationResult = Apollo.MutationResult<DeleteContactMutation>;
export type DeleteContactMutationOptions = Apollo.BaseMutationOptions<DeleteContactMutation, DeleteContactMutationVariables>;
export const DealsDocument = gql`
    query Deals($filter: DealFilterInput, $pagination: OffsetPaginationInput) {
  deals(filter: $filter, pagination: $pagination) {
    items {
      id
      title
      value
      currency
      status
      expectedCloseDate
      stageId
      companyId
      contactId
      ownerId
      version
      createdAt
      updatedAt
    }
    totalCount
    page
    pageSize
    totalPages
  }
}
    `;

/**
 * __useDealsQuery__
 *
 * To run a query within a React component, call `useDealsQuery` and pass it any options that fit your needs.
 * When your component renders, `useDealsQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useDealsQuery({
 *   variables: {
 *      filter: // value for 'filter'
 *      pagination: // value for 'pagination'
 *   },
 * });
 */
export function useDealsQuery(baseOptions?: Apollo.QueryHookOptions<DealsQuery, DealsQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<DealsQuery, DealsQueryVariables>(DealsDocument, options);
      }
export function useDealsLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<DealsQuery, DealsQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<DealsQuery, DealsQueryVariables>(DealsDocument, options);
        }
// @ts-ignore
export function useDealsSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<DealsQuery, DealsQueryVariables>): Apollo.UseSuspenseQueryResult<DealsQuery, DealsQueryVariables>;
export function useDealsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<DealsQuery, DealsQueryVariables>): Apollo.UseSuspenseQueryResult<DealsQuery | undefined, DealsQueryVariables>;
export function useDealsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<DealsQuery, DealsQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<DealsQuery, DealsQueryVariables>(DealsDocument, options);
        }
export type DealsQueryHookResult = ReturnType<typeof useDealsQuery>;
export type DealsLazyQueryHookResult = ReturnType<typeof useDealsLazyQuery>;
export type DealsSuspenseQueryHookResult = ReturnType<typeof useDealsSuspenseQuery>;
export type DealsQueryResult = Apollo.QueryResult<DealsQuery, DealsQueryVariables>;
export const DealByIdDocument = gql`
    query DealById($id: UUID!) {
  deal(id: $id) {
    id
    title
    value
    currency
    status
    expectedCloseDate
    stageId
    companyId
    contactId
    ownerId
    version
    createdAt
    updatedAt
  }
}
    `;

/**
 * __useDealByIdQuery__
 *
 * To run a query within a React component, call `useDealByIdQuery` and pass it any options that fit your needs.
 * When your component renders, `useDealByIdQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useDealByIdQuery({
 *   variables: {
 *      id: // value for 'id'
 *   },
 * });
 */
export function useDealByIdQuery(baseOptions: Apollo.QueryHookOptions<DealByIdQuery, DealByIdQueryVariables> & ({ variables: DealByIdQueryVariables; skip?: boolean; } | { skip: boolean; }) ) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<DealByIdQuery, DealByIdQueryVariables>(DealByIdDocument, options);
      }
export function useDealByIdLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<DealByIdQuery, DealByIdQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<DealByIdQuery, DealByIdQueryVariables>(DealByIdDocument, options);
        }
// @ts-ignore
export function useDealByIdSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<DealByIdQuery, DealByIdQueryVariables>): Apollo.UseSuspenseQueryResult<DealByIdQuery, DealByIdQueryVariables>;
export function useDealByIdSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<DealByIdQuery, DealByIdQueryVariables>): Apollo.UseSuspenseQueryResult<DealByIdQuery | undefined, DealByIdQueryVariables>;
export function useDealByIdSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<DealByIdQuery, DealByIdQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<DealByIdQuery, DealByIdQueryVariables>(DealByIdDocument, options);
        }
export type DealByIdQueryHookResult = ReturnType<typeof useDealByIdQuery>;
export type DealByIdLazyQueryHookResult = ReturnType<typeof useDealByIdLazyQuery>;
export type DealByIdSuspenseQueryHookResult = ReturnType<typeof useDealByIdSuspenseQuery>;
export type DealByIdQueryResult = Apollo.QueryResult<DealByIdQuery, DealByIdQueryVariables>;
export const CreateDealDocument = gql`
    mutation CreateDeal($input: CreateDealInput!) {
  createDeal(input: $input) {
    id
    title
    value
    currency
    status
    expectedCloseDate
    stageId
    companyId
    contactId
    ownerId
    version
    createdAt
    updatedAt
  }
}
    `;
export type CreateDealMutationFn = Apollo.MutationFunction<CreateDealMutation, CreateDealMutationVariables>;

/**
 * __useCreateDealMutation__
 *
 * To run a mutation, you first call `useCreateDealMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useCreateDealMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [createDealMutation, { data, loading, error }] = useCreateDealMutation({
 *   variables: {
 *      input: // value for 'input'
 *   },
 * });
 */
export function useCreateDealMutation(baseOptions?: Apollo.MutationHookOptions<CreateDealMutation, CreateDealMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<CreateDealMutation, CreateDealMutationVariables>(CreateDealDocument, options);
      }
export type CreateDealMutationHookResult = ReturnType<typeof useCreateDealMutation>;
export type CreateDealMutationResult = Apollo.MutationResult<CreateDealMutation>;
export type CreateDealMutationOptions = Apollo.BaseMutationOptions<CreateDealMutation, CreateDealMutationVariables>;
export const UpdateDealDocument = gql`
    mutation UpdateDeal($id: UUID!, $input: UpdateDealInput!) {
  updateDeal(id: $id, input: $input) {
    id
    title
    value
    currency
    status
    expectedCloseDate
    stageId
    companyId
    contactId
    ownerId
    version
    updatedAt
  }
}
    `;
export type UpdateDealMutationFn = Apollo.MutationFunction<UpdateDealMutation, UpdateDealMutationVariables>;

/**
 * __useUpdateDealMutation__
 *
 * To run a mutation, you first call `useUpdateDealMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useUpdateDealMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [updateDealMutation, { data, loading, error }] = useUpdateDealMutation({
 *   variables: {
 *      id: // value for 'id'
 *      input: // value for 'input'
 *   },
 * });
 */
export function useUpdateDealMutation(baseOptions?: Apollo.MutationHookOptions<UpdateDealMutation, UpdateDealMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<UpdateDealMutation, UpdateDealMutationVariables>(UpdateDealDocument, options);
      }
export type UpdateDealMutationHookResult = ReturnType<typeof useUpdateDealMutation>;
export type UpdateDealMutationResult = Apollo.MutationResult<UpdateDealMutation>;
export type UpdateDealMutationOptions = Apollo.BaseMutationOptions<UpdateDealMutation, UpdateDealMutationVariables>;
export const DeleteDealDocument = gql`
    mutation DeleteDeal($id: UUID!, $version: Int!) {
  deleteDeal(id: $id, version: $version) {
    id
    deletedAt
    version
  }
}
    `;
export type DeleteDealMutationFn = Apollo.MutationFunction<DeleteDealMutation, DeleteDealMutationVariables>;

/**
 * __useDeleteDealMutation__
 *
 * To run a mutation, you first call `useDeleteDealMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useDeleteDealMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [deleteDealMutation, { data, loading, error }] = useDeleteDealMutation({
 *   variables: {
 *      id: // value for 'id'
 *      version: // value for 'version'
 *   },
 * });
 */
export function useDeleteDealMutation(baseOptions?: Apollo.MutationHookOptions<DeleteDealMutation, DeleteDealMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<DeleteDealMutation, DeleteDealMutationVariables>(DeleteDealDocument, options);
      }
export type DeleteDealMutationHookResult = ReturnType<typeof useDeleteDealMutation>;
export type DeleteDealMutationResult = Apollo.MutationResult<DeleteDealMutation>;
export type DeleteDealMutationOptions = Apollo.BaseMutationOptions<DeleteDealMutation, DeleteDealMutationVariables>;
export const ActivitiesDocument = gql`
    query Activities($filter: ActivityFilterInput, $pagination: OffsetPaginationInput) {
  activities(filter: $filter, pagination: $pagination) {
    items {
      id
      type
      subject
      body
      occurredAt
      dueAt
      completedAt
      actorId
      leadId
      contactId
      companyId
      dealId
      createdAt
      updatedAt
    }
    totalCount
    page
    pageSize
    totalPages
  }
}
    `;

/**
 * __useActivitiesQuery__
 *
 * To run a query within a React component, call `useActivitiesQuery` and pass it any options that fit your needs.
 * When your component renders, `useActivitiesQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useActivitiesQuery({
 *   variables: {
 *      filter: // value for 'filter'
 *      pagination: // value for 'pagination'
 *   },
 * });
 */
export function useActivitiesQuery(baseOptions?: Apollo.QueryHookOptions<ActivitiesQuery, ActivitiesQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<ActivitiesQuery, ActivitiesQueryVariables>(ActivitiesDocument, options);
      }
export function useActivitiesLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<ActivitiesQuery, ActivitiesQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<ActivitiesQuery, ActivitiesQueryVariables>(ActivitiesDocument, options);
        }
// @ts-ignore
export function useActivitiesSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<ActivitiesQuery, ActivitiesQueryVariables>): Apollo.UseSuspenseQueryResult<ActivitiesQuery, ActivitiesQueryVariables>;
export function useActivitiesSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<ActivitiesQuery, ActivitiesQueryVariables>): Apollo.UseSuspenseQueryResult<ActivitiesQuery | undefined, ActivitiesQueryVariables>;
export function useActivitiesSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<ActivitiesQuery, ActivitiesQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<ActivitiesQuery, ActivitiesQueryVariables>(ActivitiesDocument, options);
        }
export type ActivitiesQueryHookResult = ReturnType<typeof useActivitiesQuery>;
export type ActivitiesLazyQueryHookResult = ReturnType<typeof useActivitiesLazyQuery>;
export type ActivitiesSuspenseQueryHookResult = ReturnType<typeof useActivitiesSuspenseQuery>;
export type ActivitiesQueryResult = Apollo.QueryResult<ActivitiesQuery, ActivitiesQueryVariables>;
export const ActivityByIdDocument = gql`
    query ActivityById($id: UUID!) {
  activity(id: $id) {
    id
    type
    subject
    body
    occurredAt
    dueAt
    completedAt
    actorId
    leadId
    contactId
    companyId
    dealId
    createdAt
    updatedAt
  }
}
    `;

/**
 * __useActivityByIdQuery__
 *
 * To run a query within a React component, call `useActivityByIdQuery` and pass it any options that fit your needs.
 * When your component renders, `useActivityByIdQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useActivityByIdQuery({
 *   variables: {
 *      id: // value for 'id'
 *   },
 * });
 */
export function useActivityByIdQuery(baseOptions: Apollo.QueryHookOptions<ActivityByIdQuery, ActivityByIdQueryVariables> & ({ variables: ActivityByIdQueryVariables; skip?: boolean; } | { skip: boolean; }) ) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<ActivityByIdQuery, ActivityByIdQueryVariables>(ActivityByIdDocument, options);
      }
export function useActivityByIdLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<ActivityByIdQuery, ActivityByIdQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<ActivityByIdQuery, ActivityByIdQueryVariables>(ActivityByIdDocument, options);
        }
// @ts-ignore
export function useActivityByIdSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<ActivityByIdQuery, ActivityByIdQueryVariables>): Apollo.UseSuspenseQueryResult<ActivityByIdQuery, ActivityByIdQueryVariables>;
export function useActivityByIdSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<ActivityByIdQuery, ActivityByIdQueryVariables>): Apollo.UseSuspenseQueryResult<ActivityByIdQuery | undefined, ActivityByIdQueryVariables>;
export function useActivityByIdSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<ActivityByIdQuery, ActivityByIdQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<ActivityByIdQuery, ActivityByIdQueryVariables>(ActivityByIdDocument, options);
        }
export type ActivityByIdQueryHookResult = ReturnType<typeof useActivityByIdQuery>;
export type ActivityByIdLazyQueryHookResult = ReturnType<typeof useActivityByIdLazyQuery>;
export type ActivityByIdSuspenseQueryHookResult = ReturnType<typeof useActivityByIdSuspenseQuery>;
export type ActivityByIdQueryResult = Apollo.QueryResult<ActivityByIdQuery, ActivityByIdQueryVariables>;
export const CreateActivityDocument = gql`
    mutation CreateActivity($input: CreateActivityInput!) {
  createActivity(input: $input) {
    id
    type
    subject
    body
    occurredAt
    dueAt
    completedAt
    actorId
    leadId
    contactId
    companyId
    dealId
    createdAt
    updatedAt
  }
}
    `;
export type CreateActivityMutationFn = Apollo.MutationFunction<CreateActivityMutation, CreateActivityMutationVariables>;

/**
 * __useCreateActivityMutation__
 *
 * To run a mutation, you first call `useCreateActivityMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useCreateActivityMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [createActivityMutation, { data, loading, error }] = useCreateActivityMutation({
 *   variables: {
 *      input: // value for 'input'
 *   },
 * });
 */
export function useCreateActivityMutation(baseOptions?: Apollo.MutationHookOptions<CreateActivityMutation, CreateActivityMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<CreateActivityMutation, CreateActivityMutationVariables>(CreateActivityDocument, options);
      }
export type CreateActivityMutationHookResult = ReturnType<typeof useCreateActivityMutation>;
export type CreateActivityMutationResult = Apollo.MutationResult<CreateActivityMutation>;
export type CreateActivityMutationOptions = Apollo.BaseMutationOptions<CreateActivityMutation, CreateActivityMutationVariables>;
export const UpdateActivityDocument = gql`
    mutation UpdateActivity($id: UUID!, $input: UpdateActivityInput!) {
  updateActivity(id: $id, input: $input) {
    id
    type
    subject
    body
    occurredAt
    dueAt
    completedAt
    actorId
    leadId
    contactId
    companyId
    dealId
    updatedAt
  }
}
    `;
export type UpdateActivityMutationFn = Apollo.MutationFunction<UpdateActivityMutation, UpdateActivityMutationVariables>;

/**
 * __useUpdateActivityMutation__
 *
 * To run a mutation, you first call `useUpdateActivityMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useUpdateActivityMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [updateActivityMutation, { data, loading, error }] = useUpdateActivityMutation({
 *   variables: {
 *      id: // value for 'id'
 *      input: // value for 'input'
 *   },
 * });
 */
export function useUpdateActivityMutation(baseOptions?: Apollo.MutationHookOptions<UpdateActivityMutation, UpdateActivityMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<UpdateActivityMutation, UpdateActivityMutationVariables>(UpdateActivityDocument, options);
      }
export type UpdateActivityMutationHookResult = ReturnType<typeof useUpdateActivityMutation>;
export type UpdateActivityMutationResult = Apollo.MutationResult<UpdateActivityMutation>;
export type UpdateActivityMutationOptions = Apollo.BaseMutationOptions<UpdateActivityMutation, UpdateActivityMutationVariables>;
export const MarkActivityCompleteDocument = gql`
    mutation MarkActivityComplete($id: UUID!) {
  markActivityComplete(id: $id) {
    id
    completedAt
    actorId
    updatedAt
  }
}
    `;
export type MarkActivityCompleteMutationFn = Apollo.MutationFunction<MarkActivityCompleteMutation, MarkActivityCompleteMutationVariables>;

/**
 * __useMarkActivityCompleteMutation__
 *
 * To run a mutation, you first call `useMarkActivityCompleteMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useMarkActivityCompleteMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [markActivityCompleteMutation, { data, loading, error }] = useMarkActivityCompleteMutation({
 *   variables: {
 *      id: // value for 'id'
 *   },
 * });
 */
export function useMarkActivityCompleteMutation(baseOptions?: Apollo.MutationHookOptions<MarkActivityCompleteMutation, MarkActivityCompleteMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<MarkActivityCompleteMutation, MarkActivityCompleteMutationVariables>(MarkActivityCompleteDocument, options);
      }
export type MarkActivityCompleteMutationHookResult = ReturnType<typeof useMarkActivityCompleteMutation>;
export type MarkActivityCompleteMutationResult = Apollo.MutationResult<MarkActivityCompleteMutation>;
export type MarkActivityCompleteMutationOptions = Apollo.BaseMutationOptions<MarkActivityCompleteMutation, MarkActivityCompleteMutationVariables>;
export const DeleteActivityDocument = gql`
    mutation DeleteActivity($id: UUID!) {
  deleteActivity(id: $id) {
    id
    deletedAt
  }
}
    `;
export type DeleteActivityMutationFn = Apollo.MutationFunction<DeleteActivityMutation, DeleteActivityMutationVariables>;

/**
 * __useDeleteActivityMutation__
 *
 * To run a mutation, you first call `useDeleteActivityMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useDeleteActivityMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [deleteActivityMutation, { data, loading, error }] = useDeleteActivityMutation({
 *   variables: {
 *      id: // value for 'id'
 *   },
 * });
 */
export function useDeleteActivityMutation(baseOptions?: Apollo.MutationHookOptions<DeleteActivityMutation, DeleteActivityMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<DeleteActivityMutation, DeleteActivityMutationVariables>(DeleteActivityDocument, options);
      }
export type DeleteActivityMutationHookResult = ReturnType<typeof useDeleteActivityMutation>;
export type DeleteActivityMutationResult = Apollo.MutationResult<DeleteActivityMutation>;
export type DeleteActivityMutationOptions = Apollo.BaseMutationOptions<DeleteActivityMutation, DeleteActivityMutationVariables>;
export const Company360Document = gql`
    query Company360($id: UUID!) {
  company360(id: $id) {
    company {
      id
      name
      website
      industry
      phone
      address
      notes
      lifecycleStatus
      contractStartDate
      contractEndDate
      expectedRenewalAmount
      renewalAlertTierSent
      ownerId
      owner {
        id
        fullName
      }
      version
      createdAt
      updatedAt
    }
    contacts {
      id
      firstName
      lastName
      email
      phone
      jobTitle
      owner {
        id
        fullName
      }
    }
    deals {
      id
      title
      value
      amount
      currency
      status
      stageId
      stage {
        id
        name
        color
      }
      expectedCloseDate
      owner {
        id
        fullName
      }
    }
    attachments {
      ...Phase3AttachmentFields
    }
    openTasksCount
    timeline {
      totalCount
      pageInfo {
        hasNextPage
        endCursor
      }
      items {
        ...Phase3ActivityFields
      }
    }
  }
}
    ${Phase3AttachmentFieldsFragmentDoc}
${Phase3ActivityFieldsFragmentDoc}`;

/**
 * __useCompany360Query__
 *
 * To run a query within a React component, call `useCompany360Query` and pass it any options that fit your needs.
 * When your component renders, `useCompany360Query` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useCompany360Query({
 *   variables: {
 *      id: // value for 'id'
 *   },
 * });
 */
export function useCompany360Query(baseOptions: Apollo.QueryHookOptions<Company360Query, Company360QueryVariables> & ({ variables: Company360QueryVariables; skip?: boolean; } | { skip: boolean; }) ) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<Company360Query, Company360QueryVariables>(Company360Document, options);
      }
export function useCompany360LazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<Company360Query, Company360QueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<Company360Query, Company360QueryVariables>(Company360Document, options);
        }
// @ts-ignore
export function useCompany360SuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<Company360Query, Company360QueryVariables>): Apollo.UseSuspenseQueryResult<Company360Query, Company360QueryVariables>;
export function useCompany360SuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<Company360Query, Company360QueryVariables>): Apollo.UseSuspenseQueryResult<Company360Query | undefined, Company360QueryVariables>;
export function useCompany360SuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<Company360Query, Company360QueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<Company360Query, Company360QueryVariables>(Company360Document, options);
        }
export type Company360QueryHookResult = ReturnType<typeof useCompany360Query>;
export type Company360LazyQueryHookResult = ReturnType<typeof useCompany360LazyQuery>;
export type Company360SuspenseQueryHookResult = ReturnType<typeof useCompany360SuspenseQuery>;
export type Company360QueryResult = Apollo.QueryResult<Company360Query, Company360QueryVariables>;
export const Contact360Document = gql`
    query Contact360($id: UUID!) {
  contact360(id: $id) {
    contact {
      id
      firstName
      lastName
      email
      phone
      jobTitle
      companyId
      ownerId
      owner {
        id
        fullName
      }
      version
      createdAt
      updatedAt
    }
    company {
      id
      name
      website
      industry
      phone
    }
    deals {
      id
      title
      value
      amount
      currency
      status
      stageId
      stage {
        id
        name
        color
      }
      expectedCloseDate
    }
    attachments {
      ...Phase3AttachmentFields
    }
    openTasksCount
    timeline {
      totalCount
      pageInfo {
        hasNextPage
        endCursor
      }
      items {
        ...Phase3ActivityFields
      }
    }
  }
}
    ${Phase3AttachmentFieldsFragmentDoc}
${Phase3ActivityFieldsFragmentDoc}`;

/**
 * __useContact360Query__
 *
 * To run a query within a React component, call `useContact360Query` and pass it any options that fit your needs.
 * When your component renders, `useContact360Query` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useContact360Query({
 *   variables: {
 *      id: // value for 'id'
 *   },
 * });
 */
export function useContact360Query(baseOptions: Apollo.QueryHookOptions<Contact360Query, Contact360QueryVariables> & ({ variables: Contact360QueryVariables; skip?: boolean; } | { skip: boolean; }) ) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<Contact360Query, Contact360QueryVariables>(Contact360Document, options);
      }
export function useContact360LazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<Contact360Query, Contact360QueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<Contact360Query, Contact360QueryVariables>(Contact360Document, options);
        }
// @ts-ignore
export function useContact360SuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<Contact360Query, Contact360QueryVariables>): Apollo.UseSuspenseQueryResult<Contact360Query, Contact360QueryVariables>;
export function useContact360SuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<Contact360Query, Contact360QueryVariables>): Apollo.UseSuspenseQueryResult<Contact360Query | undefined, Contact360QueryVariables>;
export function useContact360SuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<Contact360Query, Contact360QueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<Contact360Query, Contact360QueryVariables>(Contact360Document, options);
        }
export type Contact360QueryHookResult = ReturnType<typeof useContact360Query>;
export type Contact360LazyQueryHookResult = ReturnType<typeof useContact360LazyQuery>;
export type Contact360SuspenseQueryHookResult = ReturnType<typeof useContact360SuspenseQuery>;
export type Contact360QueryResult = Apollo.QueryResult<Contact360Query, Contact360QueryVariables>;
export const ActivityTimelineDocument = gql`
    query ActivityTimeline($entityType: ActivityEntityType!, $entityId: UUID!, $types: [ActivityType!], $cursor: String, $limit: Int) {
  activities(
    entityType: $entityType
    entityId: $entityId
    types: $types
    cursor: $cursor
    limit: $limit
  ) {
    totalCount
    pageInfo {
      hasNextPage
      endCursor
    }
    items {
      ...Phase3ActivityFields
    }
  }
}
    ${Phase3ActivityFieldsFragmentDoc}`;

/**
 * __useActivityTimelineQuery__
 *
 * To run a query within a React component, call `useActivityTimelineQuery` and pass it any options that fit your needs.
 * When your component renders, `useActivityTimelineQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useActivityTimelineQuery({
 *   variables: {
 *      entityType: // value for 'entityType'
 *      entityId: // value for 'entityId'
 *      types: // value for 'types'
 *      cursor: // value for 'cursor'
 *      limit: // value for 'limit'
 *   },
 * });
 */
export function useActivityTimelineQuery(baseOptions: Apollo.QueryHookOptions<ActivityTimelineQuery, ActivityTimelineQueryVariables> & ({ variables: ActivityTimelineQueryVariables; skip?: boolean; } | { skip: boolean; }) ) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<ActivityTimelineQuery, ActivityTimelineQueryVariables>(ActivityTimelineDocument, options);
      }
export function useActivityTimelineLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<ActivityTimelineQuery, ActivityTimelineQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<ActivityTimelineQuery, ActivityTimelineQueryVariables>(ActivityTimelineDocument, options);
        }
// @ts-ignore
export function useActivityTimelineSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<ActivityTimelineQuery, ActivityTimelineQueryVariables>): Apollo.UseSuspenseQueryResult<ActivityTimelineQuery, ActivityTimelineQueryVariables>;
export function useActivityTimelineSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<ActivityTimelineQuery, ActivityTimelineQueryVariables>): Apollo.UseSuspenseQueryResult<ActivityTimelineQuery | undefined, ActivityTimelineQueryVariables>;
export function useActivityTimelineSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<ActivityTimelineQuery, ActivityTimelineQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<ActivityTimelineQuery, ActivityTimelineQueryVariables>(ActivityTimelineDocument, options);
        }
export type ActivityTimelineQueryHookResult = ReturnType<typeof useActivityTimelineQuery>;
export type ActivityTimelineLazyQueryHookResult = ReturnType<typeof useActivityTimelineLazyQuery>;
export type ActivityTimelineSuspenseQueryHookResult = ReturnType<typeof useActivityTimelineSuspenseQuery>;
export type ActivityTimelineQueryResult = Apollo.QueryResult<ActivityTimelineQuery, ActivityTimelineQueryVariables>;
export const LogActivityDocument = gql`
    mutation LogActivity($input: LogActivityInput!) {
  logActivity(input: $input) {
    ...Phase3ActivityFields
  }
}
    ${Phase3ActivityFieldsFragmentDoc}`;
export type LogActivityMutationFn = Apollo.MutationFunction<LogActivityMutation, LogActivityMutationVariables>;

/**
 * __useLogActivityMutation__
 *
 * To run a mutation, you first call `useLogActivityMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useLogActivityMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [logActivityMutation, { data, loading, error }] = useLogActivityMutation({
 *   variables: {
 *      input: // value for 'input'
 *   },
 * });
 */
export function useLogActivityMutation(baseOptions?: Apollo.MutationHookOptions<LogActivityMutation, LogActivityMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<LogActivityMutation, LogActivityMutationVariables>(LogActivityDocument, options);
      }
export type LogActivityMutationHookResult = ReturnType<typeof useLogActivityMutation>;
export type LogActivityMutationResult = Apollo.MutationResult<LogActivityMutation>;
export type LogActivityMutationOptions = Apollo.BaseMutationOptions<LogActivityMutation, LogActivityMutationVariables>;
export const UpdateActivityNoteDocument = gql`
    mutation UpdateActivityNote($id: UUID!, $input: UpdateActivityNoteInput!) {
  updateActivityNote(id: $id, input: $input) {
    ...Phase3ActivityFields
  }
}
    ${Phase3ActivityFieldsFragmentDoc}`;
export type UpdateActivityNoteMutationFn = Apollo.MutationFunction<UpdateActivityNoteMutation, UpdateActivityNoteMutationVariables>;

/**
 * __useUpdateActivityNoteMutation__
 *
 * To run a mutation, you first call `useUpdateActivityNoteMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useUpdateActivityNoteMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [updateActivityNoteMutation, { data, loading, error }] = useUpdateActivityNoteMutation({
 *   variables: {
 *      id: // value for 'id'
 *      input: // value for 'input'
 *   },
 * });
 */
export function useUpdateActivityNoteMutation(baseOptions?: Apollo.MutationHookOptions<UpdateActivityNoteMutation, UpdateActivityNoteMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<UpdateActivityNoteMutation, UpdateActivityNoteMutationVariables>(UpdateActivityNoteDocument, options);
      }
export type UpdateActivityNoteMutationHookResult = ReturnType<typeof useUpdateActivityNoteMutation>;
export type UpdateActivityNoteMutationResult = Apollo.MutationResult<UpdateActivityNoteMutation>;
export type UpdateActivityNoteMutationOptions = Apollo.BaseMutationOptions<UpdateActivityNoteMutation, UpdateActivityNoteMutationVariables>;
export const SoftDeleteActivityDocument = gql`
    mutation SoftDeleteActivity($id: UUID!) {
  softDeleteActivity(id: $id) {
    id
    deletedAt
  }
}
    `;
export type SoftDeleteActivityMutationFn = Apollo.MutationFunction<SoftDeleteActivityMutation, SoftDeleteActivityMutationVariables>;

/**
 * __useSoftDeleteActivityMutation__
 *
 * To run a mutation, you first call `useSoftDeleteActivityMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useSoftDeleteActivityMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [softDeleteActivityMutation, { data, loading, error }] = useSoftDeleteActivityMutation({
 *   variables: {
 *      id: // value for 'id'
 *   },
 * });
 */
export function useSoftDeleteActivityMutation(baseOptions?: Apollo.MutationHookOptions<SoftDeleteActivityMutation, SoftDeleteActivityMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<SoftDeleteActivityMutation, SoftDeleteActivityMutationVariables>(SoftDeleteActivityDocument, options);
      }
export type SoftDeleteActivityMutationHookResult = ReturnType<typeof useSoftDeleteActivityMutation>;
export type SoftDeleteActivityMutationResult = Apollo.MutationResult<SoftDeleteActivityMutation>;
export type SoftDeleteActivityMutationOptions = Apollo.BaseMutationOptions<SoftDeleteActivityMutation, SoftDeleteActivityMutationVariables>;
export const SoftDeleteAttachmentDocument = gql`
    mutation SoftDeleteAttachment($id: UUID!) {
  softDeleteAttachment(id: $id) {
    id
    deletedAt
  }
}
    `;
export type SoftDeleteAttachmentMutationFn = Apollo.MutationFunction<SoftDeleteAttachmentMutation, SoftDeleteAttachmentMutationVariables>;

/**
 * __useSoftDeleteAttachmentMutation__
 *
 * To run a mutation, you first call `useSoftDeleteAttachmentMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useSoftDeleteAttachmentMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [softDeleteAttachmentMutation, { data, loading, error }] = useSoftDeleteAttachmentMutation({
 *   variables: {
 *      id: // value for 'id'
 *   },
 * });
 */
export function useSoftDeleteAttachmentMutation(baseOptions?: Apollo.MutationHookOptions<SoftDeleteAttachmentMutation, SoftDeleteAttachmentMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<SoftDeleteAttachmentMutation, SoftDeleteAttachmentMutationVariables>(SoftDeleteAttachmentDocument, options);
      }
export type SoftDeleteAttachmentMutationHookResult = ReturnType<typeof useSoftDeleteAttachmentMutation>;
export type SoftDeleteAttachmentMutationResult = Apollo.MutationResult<SoftDeleteAttachmentMutation>;
export type SoftDeleteAttachmentMutationOptions = Apollo.BaseMutationOptions<SoftDeleteAttachmentMutation, SoftDeleteAttachmentMutationVariables>;
export const SoftDeleteCompanyDocument = gql`
    mutation SoftDeleteCompany($id: UUID!, $version: Int!) {
  softDeleteCompany(id: $id, version: $version) {
    id
    deletedAt
    version
  }
}
    `;
export type SoftDeleteCompanyMutationFn = Apollo.MutationFunction<SoftDeleteCompanyMutation, SoftDeleteCompanyMutationVariables>;

/**
 * __useSoftDeleteCompanyMutation__
 *
 * To run a mutation, you first call `useSoftDeleteCompanyMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useSoftDeleteCompanyMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [softDeleteCompanyMutation, { data, loading, error }] = useSoftDeleteCompanyMutation({
 *   variables: {
 *      id: // value for 'id'
 *      version: // value for 'version'
 *   },
 * });
 */
export function useSoftDeleteCompanyMutation(baseOptions?: Apollo.MutationHookOptions<SoftDeleteCompanyMutation, SoftDeleteCompanyMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<SoftDeleteCompanyMutation, SoftDeleteCompanyMutationVariables>(SoftDeleteCompanyDocument, options);
      }
export type SoftDeleteCompanyMutationHookResult = ReturnType<typeof useSoftDeleteCompanyMutation>;
export type SoftDeleteCompanyMutationResult = Apollo.MutationResult<SoftDeleteCompanyMutation>;
export type SoftDeleteCompanyMutationOptions = Apollo.BaseMutationOptions<SoftDeleteCompanyMutation, SoftDeleteCompanyMutationVariables>;
export const SoftDeleteContactDocument = gql`
    mutation SoftDeleteContact($id: UUID!, $version: Int!) {
  softDeleteContact(id: $id, version: $version) {
    id
    deletedAt
    version
  }
}
    `;
export type SoftDeleteContactMutationFn = Apollo.MutationFunction<SoftDeleteContactMutation, SoftDeleteContactMutationVariables>;

/**
 * __useSoftDeleteContactMutation__
 *
 * To run a mutation, you first call `useSoftDeleteContactMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useSoftDeleteContactMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [softDeleteContactMutation, { data, loading, error }] = useSoftDeleteContactMutation({
 *   variables: {
 *      id: // value for 'id'
 *      version: // value for 'version'
 *   },
 * });
 */
export function useSoftDeleteContactMutation(baseOptions?: Apollo.MutationHookOptions<SoftDeleteContactMutation, SoftDeleteContactMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<SoftDeleteContactMutation, SoftDeleteContactMutationVariables>(SoftDeleteContactDocument, options);
      }
export type SoftDeleteContactMutationHookResult = ReturnType<typeof useSoftDeleteContactMutation>;
export type SoftDeleteContactMutationResult = Apollo.MutationResult<SoftDeleteContactMutation>;
export type SoftDeleteContactMutationOptions = Apollo.BaseMutationOptions<SoftDeleteContactMutation, SoftDeleteContactMutationVariables>;
export const GlobalSearchDocument = gql`
    query GlobalSearch($query: String!, $limitPerType: Int) {
  globalSearch(query: $query, limitPerType: $limitPerType) {
    query
    leads {
      id
      entityType
      title
      subtitle
      href
      score
    }
    contacts {
      id
      entityType
      title
      subtitle
      href
      score
    }
    companies {
      id
      entityType
      title
      subtitle
      href
      score
    }
    deals {
      id
      entityType
      title
      subtitle
      href
      score
    }
  }
}
    `;

/**
 * __useGlobalSearchQuery__
 *
 * To run a query within a React component, call `useGlobalSearchQuery` and pass it any options that fit your needs.
 * When your component renders, `useGlobalSearchQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useGlobalSearchQuery({
 *   variables: {
 *      query: // value for 'query'
 *      limitPerType: // value for 'limitPerType'
 *   },
 * });
 */
export function useGlobalSearchQuery(baseOptions: Apollo.QueryHookOptions<GlobalSearchQuery, GlobalSearchQueryVariables> & ({ variables: GlobalSearchQueryVariables; skip?: boolean; } | { skip: boolean; }) ) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<GlobalSearchQuery, GlobalSearchQueryVariables>(GlobalSearchDocument, options);
      }
export function useGlobalSearchLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<GlobalSearchQuery, GlobalSearchQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<GlobalSearchQuery, GlobalSearchQueryVariables>(GlobalSearchDocument, options);
        }
// @ts-ignore
export function useGlobalSearchSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<GlobalSearchQuery, GlobalSearchQueryVariables>): Apollo.UseSuspenseQueryResult<GlobalSearchQuery, GlobalSearchQueryVariables>;
export function useGlobalSearchSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<GlobalSearchQuery, GlobalSearchQueryVariables>): Apollo.UseSuspenseQueryResult<GlobalSearchQuery | undefined, GlobalSearchQueryVariables>;
export function useGlobalSearchSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<GlobalSearchQuery, GlobalSearchQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<GlobalSearchQuery, GlobalSearchQueryVariables>(GlobalSearchDocument, options);
        }
export type GlobalSearchQueryHookResult = ReturnType<typeof useGlobalSearchQuery>;
export type GlobalSearchLazyQueryHookResult = ReturnType<typeof useGlobalSearchLazyQuery>;
export type GlobalSearchSuspenseQueryHookResult = ReturnType<typeof useGlobalSearchSuspenseQuery>;
export type GlobalSearchQueryResult = Apollo.QueryResult<GlobalSearchQuery, GlobalSearchQueryVariables>;
export const SavedViewsDocument = gql`
    query SavedViews($entityType: SavedViewEntityType!) {
  savedViews(entityType: $entityType) {
    id
    organizationId
    createdById
    entityType
    name
    filtersJson
    sortJson
    columnsJson
    isShared
    isSystemPreset
    createdAt
    updatedAt
  }
}
    `;

/**
 * __useSavedViewsQuery__
 *
 * To run a query within a React component, call `useSavedViewsQuery` and pass it any options that fit your needs.
 * When your component renders, `useSavedViewsQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useSavedViewsQuery({
 *   variables: {
 *      entityType: // value for 'entityType'
 *   },
 * });
 */
export function useSavedViewsQuery(baseOptions: Apollo.QueryHookOptions<SavedViewsQuery, SavedViewsQueryVariables> & ({ variables: SavedViewsQueryVariables; skip?: boolean; } | { skip: boolean; }) ) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<SavedViewsQuery, SavedViewsQueryVariables>(SavedViewsDocument, options);
      }
export function useSavedViewsLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<SavedViewsQuery, SavedViewsQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<SavedViewsQuery, SavedViewsQueryVariables>(SavedViewsDocument, options);
        }
// @ts-ignore
export function useSavedViewsSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<SavedViewsQuery, SavedViewsQueryVariables>): Apollo.UseSuspenseQueryResult<SavedViewsQuery, SavedViewsQueryVariables>;
export function useSavedViewsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<SavedViewsQuery, SavedViewsQueryVariables>): Apollo.UseSuspenseQueryResult<SavedViewsQuery | undefined, SavedViewsQueryVariables>;
export function useSavedViewsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<SavedViewsQuery, SavedViewsQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<SavedViewsQuery, SavedViewsQueryVariables>(SavedViewsDocument, options);
        }
export type SavedViewsQueryHookResult = ReturnType<typeof useSavedViewsQuery>;
export type SavedViewsLazyQueryHookResult = ReturnType<typeof useSavedViewsLazyQuery>;
export type SavedViewsSuspenseQueryHookResult = ReturnType<typeof useSavedViewsSuspenseQuery>;
export type SavedViewsQueryResult = Apollo.QueryResult<SavedViewsQuery, SavedViewsQueryVariables>;
export const CreateSavedViewDocument = gql`
    mutation CreateSavedView($input: CreateSavedViewInput!) {
  createSavedView(input: $input) {
    id
    name
    entityType
    filtersJson
    sortJson
    columnsJson
    isShared
    isSystemPreset
  }
}
    `;
export type CreateSavedViewMutationFn = Apollo.MutationFunction<CreateSavedViewMutation, CreateSavedViewMutationVariables>;

/**
 * __useCreateSavedViewMutation__
 *
 * To run a mutation, you first call `useCreateSavedViewMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useCreateSavedViewMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [createSavedViewMutation, { data, loading, error }] = useCreateSavedViewMutation({
 *   variables: {
 *      input: // value for 'input'
 *   },
 * });
 */
export function useCreateSavedViewMutation(baseOptions?: Apollo.MutationHookOptions<CreateSavedViewMutation, CreateSavedViewMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<CreateSavedViewMutation, CreateSavedViewMutationVariables>(CreateSavedViewDocument, options);
      }
export type CreateSavedViewMutationHookResult = ReturnType<typeof useCreateSavedViewMutation>;
export type CreateSavedViewMutationResult = Apollo.MutationResult<CreateSavedViewMutation>;
export type CreateSavedViewMutationOptions = Apollo.BaseMutationOptions<CreateSavedViewMutation, CreateSavedViewMutationVariables>;
export const UpdateSavedViewDocument = gql`
    mutation UpdateSavedView($id: UUID!, $input: UpdateSavedViewInput!) {
  updateSavedView(id: $id, input: $input) {
    id
    name
    filtersJson
    sortJson
    columnsJson
    isShared
  }
}
    `;
export type UpdateSavedViewMutationFn = Apollo.MutationFunction<UpdateSavedViewMutation, UpdateSavedViewMutationVariables>;

/**
 * __useUpdateSavedViewMutation__
 *
 * To run a mutation, you first call `useUpdateSavedViewMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useUpdateSavedViewMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [updateSavedViewMutation, { data, loading, error }] = useUpdateSavedViewMutation({
 *   variables: {
 *      id: // value for 'id'
 *      input: // value for 'input'
 *   },
 * });
 */
export function useUpdateSavedViewMutation(baseOptions?: Apollo.MutationHookOptions<UpdateSavedViewMutation, UpdateSavedViewMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<UpdateSavedViewMutation, UpdateSavedViewMutationVariables>(UpdateSavedViewDocument, options);
      }
export type UpdateSavedViewMutationHookResult = ReturnType<typeof useUpdateSavedViewMutation>;
export type UpdateSavedViewMutationResult = Apollo.MutationResult<UpdateSavedViewMutation>;
export type UpdateSavedViewMutationOptions = Apollo.BaseMutationOptions<UpdateSavedViewMutation, UpdateSavedViewMutationVariables>;
export const DeleteSavedViewDocument = gql`
    mutation DeleteSavedView($id: UUID!) {
  deleteSavedView(id: $id) {
    id
    deleted
  }
}
    `;
export type DeleteSavedViewMutationFn = Apollo.MutationFunction<DeleteSavedViewMutation, DeleteSavedViewMutationVariables>;

/**
 * __useDeleteSavedViewMutation__
 *
 * To run a mutation, you first call `useDeleteSavedViewMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useDeleteSavedViewMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [deleteSavedViewMutation, { data, loading, error }] = useDeleteSavedViewMutation({
 *   variables: {
 *      id: // value for 'id'
 *   },
 * });
 */
export function useDeleteSavedViewMutation(baseOptions?: Apollo.MutationHookOptions<DeleteSavedViewMutation, DeleteSavedViewMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<DeleteSavedViewMutation, DeleteSavedViewMutationVariables>(DeleteSavedViewDocument, options);
      }
export type DeleteSavedViewMutationHookResult = ReturnType<typeof useDeleteSavedViewMutation>;
export type DeleteSavedViewMutationResult = Apollo.MutationResult<DeleteSavedViewMutation>;
export type DeleteSavedViewMutationOptions = Apollo.BaseMutationOptions<DeleteSavedViewMutation, DeleteSavedViewMutationVariables>;
export const PipelineBoardDocument = gql`
    query PipelineBoard($filters: PipelineBoardFilterInput) {
  pipelineBoard(filters: $filters) {
    defaultCurrency
    stages {
      stage {
        id
        name
        slug
        order
        winProbability
        color
        isInitialQualified
        isClosed
        isWon
        isActive
      }
      dealCount
      totalAmountBase
      weightedAmountBase
      deals {
        items {
          ...Phase4DealCardFields
        }
        totalCount
        pageInfo {
          hasNextPage
          endCursor
        }
      }
    }
  }
}
    ${Phase4DealCardFieldsFragmentDoc}`;

/**
 * __usePipelineBoardQuery__
 *
 * To run a query within a React component, call `usePipelineBoardQuery` and pass it any options that fit your needs.
 * When your component renders, `usePipelineBoardQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = usePipelineBoardQuery({
 *   variables: {
 *      filters: // value for 'filters'
 *   },
 * });
 */
export function usePipelineBoardQuery(baseOptions?: Apollo.QueryHookOptions<PipelineBoardQuery, PipelineBoardQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<PipelineBoardQuery, PipelineBoardQueryVariables>(PipelineBoardDocument, options);
      }
export function usePipelineBoardLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<PipelineBoardQuery, PipelineBoardQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<PipelineBoardQuery, PipelineBoardQueryVariables>(PipelineBoardDocument, options);
        }
// @ts-ignore
export function usePipelineBoardSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<PipelineBoardQuery, PipelineBoardQueryVariables>): Apollo.UseSuspenseQueryResult<PipelineBoardQuery, PipelineBoardQueryVariables>;
export function usePipelineBoardSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<PipelineBoardQuery, PipelineBoardQueryVariables>): Apollo.UseSuspenseQueryResult<PipelineBoardQuery | undefined, PipelineBoardQueryVariables>;
export function usePipelineBoardSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<PipelineBoardQuery, PipelineBoardQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<PipelineBoardQuery, PipelineBoardQueryVariables>(PipelineBoardDocument, options);
        }
export type PipelineBoardQueryHookResult = ReturnType<typeof usePipelineBoardQuery>;
export type PipelineBoardLazyQueryHookResult = ReturnType<typeof usePipelineBoardLazyQuery>;
export type PipelineBoardSuspenseQueryHookResult = ReturnType<typeof usePipelineBoardSuspenseQuery>;
export type PipelineBoardQueryResult = Apollo.QueryResult<PipelineBoardQuery, PipelineBoardQueryVariables>;
export const StageDealsDocument = gql`
    query StageDeals($stageId: UUID!, $filters: PipelineBoardFilterInput, $cursor: String, $limit: Int) {
  stageDeals(stageId: $stageId, filters: $filters, cursor: $cursor, limit: $limit) {
    items {
      ...Phase4DealCardFields
    }
    totalCount
    pageInfo {
      hasNextPage
      endCursor
    }
  }
}
    ${Phase4DealCardFieldsFragmentDoc}`;

/**
 * __useStageDealsQuery__
 *
 * To run a query within a React component, call `useStageDealsQuery` and pass it any options that fit your needs.
 * When your component renders, `useStageDealsQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useStageDealsQuery({
 *   variables: {
 *      stageId: // value for 'stageId'
 *      filters: // value for 'filters'
 *      cursor: // value for 'cursor'
 *      limit: // value for 'limit'
 *   },
 * });
 */
export function useStageDealsQuery(baseOptions: Apollo.QueryHookOptions<StageDealsQuery, StageDealsQueryVariables> & ({ variables: StageDealsQueryVariables; skip?: boolean; } | { skip: boolean; }) ) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<StageDealsQuery, StageDealsQueryVariables>(StageDealsDocument, options);
      }
export function useStageDealsLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<StageDealsQuery, StageDealsQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<StageDealsQuery, StageDealsQueryVariables>(StageDealsDocument, options);
        }
// @ts-ignore
export function useStageDealsSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<StageDealsQuery, StageDealsQueryVariables>): Apollo.UseSuspenseQueryResult<StageDealsQuery, StageDealsQueryVariables>;
export function useStageDealsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<StageDealsQuery, StageDealsQueryVariables>): Apollo.UseSuspenseQueryResult<StageDealsQuery | undefined, StageDealsQueryVariables>;
export function useStageDealsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<StageDealsQuery, StageDealsQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<StageDealsQuery, StageDealsQueryVariables>(StageDealsDocument, options);
        }
export type StageDealsQueryHookResult = ReturnType<typeof useStageDealsQuery>;
export type StageDealsLazyQueryHookResult = ReturnType<typeof useStageDealsLazyQuery>;
export type StageDealsSuspenseQueryHookResult = ReturnType<typeof useStageDealsSuspenseQuery>;
export type StageDealsQueryResult = Apollo.QueryResult<StageDealsQuery, StageDealsQueryVariables>;
export const DealWorkspaceDocument = gql`
    query DealWorkspace($id: UUID!) {
  deal(id: $id) {
    ...Phase4DealCardFields
    stage {
      id
      name
      slug
      order
      winProbability
      color
      isClosed
      isWon
    }
    winLossReason {
      id
      type
      label
    }
    stageHistory {
      id
      fromStageId
      fromStage {
        id
        name
        color
      }
      toStageId
      toStage {
        id
        name
        color
      }
      movedById
      movedBy {
        id
        fullName
      }
      durationInPreviousStageSeconds
      note
      movedAt
    }
    attachments {
      ...Phase3AttachmentFields
    }
    timeline {
      items {
        ...Phase3ActivityFields
      }
      totalCount
      pageInfo {
        hasNextPage
        endCursor
      }
    }
  }
}
    ${Phase4DealCardFieldsFragmentDoc}
${Phase3AttachmentFieldsFragmentDoc}
${Phase3ActivityFieldsFragmentDoc}`;

/**
 * __useDealWorkspaceQuery__
 *
 * To run a query within a React component, call `useDealWorkspaceQuery` and pass it any options that fit your needs.
 * When your component renders, `useDealWorkspaceQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useDealWorkspaceQuery({
 *   variables: {
 *      id: // value for 'id'
 *   },
 * });
 */
export function useDealWorkspaceQuery(baseOptions: Apollo.QueryHookOptions<DealWorkspaceQuery, DealWorkspaceQueryVariables> & ({ variables: DealWorkspaceQueryVariables; skip?: boolean; } | { skip: boolean; }) ) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<DealWorkspaceQuery, DealWorkspaceQueryVariables>(DealWorkspaceDocument, options);
      }
export function useDealWorkspaceLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<DealWorkspaceQuery, DealWorkspaceQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<DealWorkspaceQuery, DealWorkspaceQueryVariables>(DealWorkspaceDocument, options);
        }
// @ts-ignore
export function useDealWorkspaceSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<DealWorkspaceQuery, DealWorkspaceQueryVariables>): Apollo.UseSuspenseQueryResult<DealWorkspaceQuery, DealWorkspaceQueryVariables>;
export function useDealWorkspaceSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<DealWorkspaceQuery, DealWorkspaceQueryVariables>): Apollo.UseSuspenseQueryResult<DealWorkspaceQuery | undefined, DealWorkspaceQueryVariables>;
export function useDealWorkspaceSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<DealWorkspaceQuery, DealWorkspaceQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<DealWorkspaceQuery, DealWorkspaceQueryVariables>(DealWorkspaceDocument, options);
        }
export type DealWorkspaceQueryHookResult = ReturnType<typeof useDealWorkspaceQuery>;
export type DealWorkspaceLazyQueryHookResult = ReturnType<typeof useDealWorkspaceLazyQuery>;
export type DealWorkspaceSuspenseQueryHookResult = ReturnType<typeof useDealWorkspaceSuspenseQuery>;
export type DealWorkspaceQueryResult = Apollo.QueryResult<DealWorkspaceQuery, DealWorkspaceQueryVariables>;
export const MoveDealStageDocument = gql`
    mutation MoveDealStage($input: MoveDealStageInput!) {
  moveDealStage(input: $input) {
    deal {
      ...Phase4DealCardFields
    }
    stageHistory {
      id
      fromStageId
      toStageId
      durationInPreviousStageSeconds
      note
      movedAt
    }
  }
}
    ${Phase4DealCardFieldsFragmentDoc}`;
export type MoveDealStageMutationFn = Apollo.MutationFunction<MoveDealStageMutation, MoveDealStageMutationVariables>;

/**
 * __useMoveDealStageMutation__
 *
 * To run a mutation, you first call `useMoveDealStageMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useMoveDealStageMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [moveDealStageMutation, { data, loading, error }] = useMoveDealStageMutation({
 *   variables: {
 *      input: // value for 'input'
 *   },
 * });
 */
export function useMoveDealStageMutation(baseOptions?: Apollo.MutationHookOptions<MoveDealStageMutation, MoveDealStageMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<MoveDealStageMutation, MoveDealStageMutationVariables>(MoveDealStageDocument, options);
      }
export type MoveDealStageMutationHookResult = ReturnType<typeof useMoveDealStageMutation>;
export type MoveDealStageMutationResult = Apollo.MutationResult<MoveDealStageMutation>;
export type MoveDealStageMutationOptions = Apollo.BaseMutationOptions<MoveDealStageMutation, MoveDealStageMutationVariables>;
export const SoftDeleteDealDocument = gql`
    mutation SoftDeleteDeal($id: UUID!, $version: Int!) {
  softDeleteDeal(id: $id, version: $version) {
    id
    deletedAt
    version
  }
}
    `;
export type SoftDeleteDealMutationFn = Apollo.MutationFunction<SoftDeleteDealMutation, SoftDeleteDealMutationVariables>;

/**
 * __useSoftDeleteDealMutation__
 *
 * To run a mutation, you first call `useSoftDeleteDealMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useSoftDeleteDealMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [softDeleteDealMutation, { data, loading, error }] = useSoftDeleteDealMutation({
 *   variables: {
 *      id: // value for 'id'
 *      version: // value for 'version'
 *   },
 * });
 */
export function useSoftDeleteDealMutation(baseOptions?: Apollo.MutationHookOptions<SoftDeleteDealMutation, SoftDeleteDealMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<SoftDeleteDealMutation, SoftDeleteDealMutationVariables>(SoftDeleteDealDocument, options);
      }
export type SoftDeleteDealMutationHookResult = ReturnType<typeof useSoftDeleteDealMutation>;
export type SoftDeleteDealMutationResult = Apollo.MutationResult<SoftDeleteDealMutation>;
export type SoftDeleteDealMutationOptions = Apollo.BaseMutationOptions<SoftDeleteDealMutation, SoftDeleteDealMutationVariables>;
export const NotificationsDocument = gql`
    query Notifications($unreadOnly: Boolean, $cursor: String, $limit: Int) {
  notifications(unreadOnly: $unreadOnly, cursor: $cursor, limit: $limit) {
    items {
      ...Phase4NotificationFields
    }
    totalCount
    pageInfo {
      hasNextPage
      endCursor
    }
  }
}
    ${Phase4NotificationFieldsFragmentDoc}`;

/**
 * __useNotificationsQuery__
 *
 * To run a query within a React component, call `useNotificationsQuery` and pass it any options that fit your needs.
 * When your component renders, `useNotificationsQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useNotificationsQuery({
 *   variables: {
 *      unreadOnly: // value for 'unreadOnly'
 *      cursor: // value for 'cursor'
 *      limit: // value for 'limit'
 *   },
 * });
 */
export function useNotificationsQuery(baseOptions?: Apollo.QueryHookOptions<NotificationsQuery, NotificationsQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<NotificationsQuery, NotificationsQueryVariables>(NotificationsDocument, options);
      }
export function useNotificationsLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<NotificationsQuery, NotificationsQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<NotificationsQuery, NotificationsQueryVariables>(NotificationsDocument, options);
        }
// @ts-ignore
export function useNotificationsSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<NotificationsQuery, NotificationsQueryVariables>): Apollo.UseSuspenseQueryResult<NotificationsQuery, NotificationsQueryVariables>;
export function useNotificationsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<NotificationsQuery, NotificationsQueryVariables>): Apollo.UseSuspenseQueryResult<NotificationsQuery | undefined, NotificationsQueryVariables>;
export function useNotificationsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<NotificationsQuery, NotificationsQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<NotificationsQuery, NotificationsQueryVariables>(NotificationsDocument, options);
        }
export type NotificationsQueryHookResult = ReturnType<typeof useNotificationsQuery>;
export type NotificationsLazyQueryHookResult = ReturnType<typeof useNotificationsLazyQuery>;
export type NotificationsSuspenseQueryHookResult = ReturnType<typeof useNotificationsSuspenseQuery>;
export type NotificationsQueryResult = Apollo.QueryResult<NotificationsQuery, NotificationsQueryVariables>;
export const UnreadNotificationCountDocument = gql`
    query UnreadNotificationCount {
  unreadNotificationCount
}
    `;

/**
 * __useUnreadNotificationCountQuery__
 *
 * To run a query within a React component, call `useUnreadNotificationCountQuery` and pass it any options that fit your needs.
 * When your component renders, `useUnreadNotificationCountQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useUnreadNotificationCountQuery({
 *   variables: {
 *   },
 * });
 */
export function useUnreadNotificationCountQuery(baseOptions?: Apollo.QueryHookOptions<UnreadNotificationCountQuery, UnreadNotificationCountQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<UnreadNotificationCountQuery, UnreadNotificationCountQueryVariables>(UnreadNotificationCountDocument, options);
      }
export function useUnreadNotificationCountLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<UnreadNotificationCountQuery, UnreadNotificationCountQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<UnreadNotificationCountQuery, UnreadNotificationCountQueryVariables>(UnreadNotificationCountDocument, options);
        }
// @ts-ignore
export function useUnreadNotificationCountSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<UnreadNotificationCountQuery, UnreadNotificationCountQueryVariables>): Apollo.UseSuspenseQueryResult<UnreadNotificationCountQuery, UnreadNotificationCountQueryVariables>;
export function useUnreadNotificationCountSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<UnreadNotificationCountQuery, UnreadNotificationCountQueryVariables>): Apollo.UseSuspenseQueryResult<UnreadNotificationCountQuery | undefined, UnreadNotificationCountQueryVariables>;
export function useUnreadNotificationCountSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<UnreadNotificationCountQuery, UnreadNotificationCountQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<UnreadNotificationCountQuery, UnreadNotificationCountQueryVariables>(UnreadNotificationCountDocument, options);
        }
export type UnreadNotificationCountQueryHookResult = ReturnType<typeof useUnreadNotificationCountQuery>;
export type UnreadNotificationCountLazyQueryHookResult = ReturnType<typeof useUnreadNotificationCountLazyQuery>;
export type UnreadNotificationCountSuspenseQueryHookResult = ReturnType<typeof useUnreadNotificationCountSuspenseQuery>;
export type UnreadNotificationCountQueryResult = Apollo.QueryResult<UnreadNotificationCountQuery, UnreadNotificationCountQueryVariables>;
export const MarkNotificationReadDocument = gql`
    mutation MarkNotificationRead($id: UUID!) {
  markNotificationRead(id: $id) {
    ...Phase4NotificationFields
  }
}
    ${Phase4NotificationFieldsFragmentDoc}`;
export type MarkNotificationReadMutationFn = Apollo.MutationFunction<MarkNotificationReadMutation, MarkNotificationReadMutationVariables>;

/**
 * __useMarkNotificationReadMutation__
 *
 * To run a mutation, you first call `useMarkNotificationReadMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useMarkNotificationReadMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [markNotificationReadMutation, { data, loading, error }] = useMarkNotificationReadMutation({
 *   variables: {
 *      id: // value for 'id'
 *   },
 * });
 */
export function useMarkNotificationReadMutation(baseOptions?: Apollo.MutationHookOptions<MarkNotificationReadMutation, MarkNotificationReadMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<MarkNotificationReadMutation, MarkNotificationReadMutationVariables>(MarkNotificationReadDocument, options);
      }
export type MarkNotificationReadMutationHookResult = ReturnType<typeof useMarkNotificationReadMutation>;
export type MarkNotificationReadMutationResult = Apollo.MutationResult<MarkNotificationReadMutation>;
export type MarkNotificationReadMutationOptions = Apollo.BaseMutationOptions<MarkNotificationReadMutation, MarkNotificationReadMutationVariables>;
export const MarkAllNotificationsReadDocument = gql`
    mutation MarkAllNotificationsRead {
  markAllNotificationsRead
}
    `;
export type MarkAllNotificationsReadMutationFn = Apollo.MutationFunction<MarkAllNotificationsReadMutation, MarkAllNotificationsReadMutationVariables>;

/**
 * __useMarkAllNotificationsReadMutation__
 *
 * To run a mutation, you first call `useMarkAllNotificationsReadMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useMarkAllNotificationsReadMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [markAllNotificationsReadMutation, { data, loading, error }] = useMarkAllNotificationsReadMutation({
 *   variables: {
 *   },
 * });
 */
export function useMarkAllNotificationsReadMutation(baseOptions?: Apollo.MutationHookOptions<MarkAllNotificationsReadMutation, MarkAllNotificationsReadMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<MarkAllNotificationsReadMutation, MarkAllNotificationsReadMutationVariables>(MarkAllNotificationsReadDocument, options);
      }
export type MarkAllNotificationsReadMutationHookResult = ReturnType<typeof useMarkAllNotificationsReadMutation>;
export type MarkAllNotificationsReadMutationResult = Apollo.MutationResult<MarkAllNotificationsReadMutation>;
export type MarkAllNotificationsReadMutationOptions = Apollo.BaseMutationOptions<MarkAllNotificationsReadMutation, MarkAllNotificationsReadMutationVariables>;
export const RoutingRulesDocument = gql`
    query RoutingRules {
  routingRules {
    ...Phase5RoutingRuleFields
  }
}
    ${Phase5RoutingRuleFieldsFragmentDoc}`;

/**
 * __useRoutingRulesQuery__
 *
 * To run a query within a React component, call `useRoutingRulesQuery` and pass it any options that fit your needs.
 * When your component renders, `useRoutingRulesQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useRoutingRulesQuery({
 *   variables: {
 *   },
 * });
 */
export function useRoutingRulesQuery(baseOptions?: Apollo.QueryHookOptions<RoutingRulesQuery, RoutingRulesQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<RoutingRulesQuery, RoutingRulesQueryVariables>(RoutingRulesDocument, options);
      }
export function useRoutingRulesLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<RoutingRulesQuery, RoutingRulesQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<RoutingRulesQuery, RoutingRulesQueryVariables>(RoutingRulesDocument, options);
        }
// @ts-ignore
export function useRoutingRulesSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<RoutingRulesQuery, RoutingRulesQueryVariables>): Apollo.UseSuspenseQueryResult<RoutingRulesQuery, RoutingRulesQueryVariables>;
export function useRoutingRulesSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<RoutingRulesQuery, RoutingRulesQueryVariables>): Apollo.UseSuspenseQueryResult<RoutingRulesQuery | undefined, RoutingRulesQueryVariables>;
export function useRoutingRulesSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<RoutingRulesQuery, RoutingRulesQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<RoutingRulesQuery, RoutingRulesQueryVariables>(RoutingRulesDocument, options);
        }
export type RoutingRulesQueryHookResult = ReturnType<typeof useRoutingRulesQuery>;
export type RoutingRulesLazyQueryHookResult = ReturnType<typeof useRoutingRulesLazyQuery>;
export type RoutingRulesSuspenseQueryHookResult = ReturnType<typeof useRoutingRulesSuspenseQuery>;
export type RoutingRulesQueryResult = Apollo.QueryResult<RoutingRulesQuery, RoutingRulesQueryVariables>;
export const UpsertRoutingRuleDocument = gql`
    mutation UpsertRoutingRule($input: UpsertRoutingRuleInput!) {
  upsertRoutingRule(input: $input) {
    ...Phase5RoutingRuleFields
  }
}
    ${Phase5RoutingRuleFieldsFragmentDoc}`;
export type UpsertRoutingRuleMutationFn = Apollo.MutationFunction<UpsertRoutingRuleMutation, UpsertRoutingRuleMutationVariables>;

/**
 * __useUpsertRoutingRuleMutation__
 *
 * To run a mutation, you first call `useUpsertRoutingRuleMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useUpsertRoutingRuleMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [upsertRoutingRuleMutation, { data, loading, error }] = useUpsertRoutingRuleMutation({
 *   variables: {
 *      input: // value for 'input'
 *   },
 * });
 */
export function useUpsertRoutingRuleMutation(baseOptions?: Apollo.MutationHookOptions<UpsertRoutingRuleMutation, UpsertRoutingRuleMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<UpsertRoutingRuleMutation, UpsertRoutingRuleMutationVariables>(UpsertRoutingRuleDocument, options);
      }
export type UpsertRoutingRuleMutationHookResult = ReturnType<typeof useUpsertRoutingRuleMutation>;
export type UpsertRoutingRuleMutationResult = Apollo.MutationResult<UpsertRoutingRuleMutation>;
export type UpsertRoutingRuleMutationOptions = Apollo.BaseMutationOptions<UpsertRoutingRuleMutation, UpsertRoutingRuleMutationVariables>;
export const ToggleMyRoutingAvailabilityDocument = gql`
    mutation ToggleMyRoutingAvailability($isAvailable: Boolean!) {
  toggleMyRoutingAvailability(isAvailable: $isAvailable) {
    id
    isAvailableForRouting
  }
}
    `;
export type ToggleMyRoutingAvailabilityMutationFn = Apollo.MutationFunction<ToggleMyRoutingAvailabilityMutation, ToggleMyRoutingAvailabilityMutationVariables>;

/**
 * __useToggleMyRoutingAvailabilityMutation__
 *
 * To run a mutation, you first call `useToggleMyRoutingAvailabilityMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useToggleMyRoutingAvailabilityMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [toggleMyRoutingAvailabilityMutation, { data, loading, error }] = useToggleMyRoutingAvailabilityMutation({
 *   variables: {
 *      isAvailable: // value for 'isAvailable'
 *   },
 * });
 */
export function useToggleMyRoutingAvailabilityMutation(baseOptions?: Apollo.MutationHookOptions<ToggleMyRoutingAvailabilityMutation, ToggleMyRoutingAvailabilityMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<ToggleMyRoutingAvailabilityMutation, ToggleMyRoutingAvailabilityMutationVariables>(ToggleMyRoutingAvailabilityDocument, options);
      }
export type ToggleMyRoutingAvailabilityMutationHookResult = ReturnType<typeof useToggleMyRoutingAvailabilityMutation>;
export type ToggleMyRoutingAvailabilityMutationResult = Apollo.MutationResult<ToggleMyRoutingAvailabilityMutation>;
export type ToggleMyRoutingAvailabilityMutationOptions = Apollo.BaseMutationOptions<ToggleMyRoutingAvailabilityMutation, ToggleMyRoutingAvailabilityMutationVariables>;
export const ReassignLeadOwnerDocument = gql`
    mutation ReassignLeadOwner($leadId: UUID!, $newOwnerId: UUID!, $reason: String) {
  reassignLeadOwner(leadId: $leadId, newOwnerId: $newOwnerId, reason: $reason) {
    id
    ownerId
  }
}
    `;
export type ReassignLeadOwnerMutationFn = Apollo.MutationFunction<ReassignLeadOwnerMutation, ReassignLeadOwnerMutationVariables>;

/**
 * __useReassignLeadOwnerMutation__
 *
 * To run a mutation, you first call `useReassignLeadOwnerMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useReassignLeadOwnerMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [reassignLeadOwnerMutation, { data, loading, error }] = useReassignLeadOwnerMutation({
 *   variables: {
 *      leadId: // value for 'leadId'
 *      newOwnerId: // value for 'newOwnerId'
 *      reason: // value for 'reason'
 *   },
 * });
 */
export function useReassignLeadOwnerMutation(baseOptions?: Apollo.MutationHookOptions<ReassignLeadOwnerMutation, ReassignLeadOwnerMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<ReassignLeadOwnerMutation, ReassignLeadOwnerMutationVariables>(ReassignLeadOwnerDocument, options);
      }
export type ReassignLeadOwnerMutationHookResult = ReturnType<typeof useReassignLeadOwnerMutation>;
export type ReassignLeadOwnerMutationResult = Apollo.MutationResult<ReassignLeadOwnerMutation>;
export type ReassignLeadOwnerMutationOptions = Apollo.BaseMutationOptions<ReassignLeadOwnerMutation, ReassignLeadOwnerMutationVariables>;
export const TasksDocument = gql`
    query Tasks($filter: TaskFilterInput, $pagination: OffsetPaginationInput) {
  tasks(filter: $filter, pagination: $pagination) {
    items {
      ...Phase5TaskFields
    }
    totalCount
    page
    pageSize
    totalPages
  }
}
    ${Phase5TaskFieldsFragmentDoc}`;

/**
 * __useTasksQuery__
 *
 * To run a query within a React component, call `useTasksQuery` and pass it any options that fit your needs.
 * When your component renders, `useTasksQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useTasksQuery({
 *   variables: {
 *      filter: // value for 'filter'
 *      pagination: // value for 'pagination'
 *   },
 * });
 */
export function useTasksQuery(baseOptions?: Apollo.QueryHookOptions<TasksQuery, TasksQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<TasksQuery, TasksQueryVariables>(TasksDocument, options);
      }
export function useTasksLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<TasksQuery, TasksQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<TasksQuery, TasksQueryVariables>(TasksDocument, options);
        }
// @ts-ignore
export function useTasksSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<TasksQuery, TasksQueryVariables>): Apollo.UseSuspenseQueryResult<TasksQuery, TasksQueryVariables>;
export function useTasksSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<TasksQuery, TasksQueryVariables>): Apollo.UseSuspenseQueryResult<TasksQuery | undefined, TasksQueryVariables>;
export function useTasksSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<TasksQuery, TasksQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<TasksQuery, TasksQueryVariables>(TasksDocument, options);
        }
export type TasksQueryHookResult = ReturnType<typeof useTasksQuery>;
export type TasksLazyQueryHookResult = ReturnType<typeof useTasksLazyQuery>;
export type TasksSuspenseQueryHookResult = ReturnType<typeof useTasksSuspenseQuery>;
export type TasksQueryResult = Apollo.QueryResult<TasksQuery, TasksQueryVariables>;
export const CreateTaskDocument = gql`
    mutation CreateTask($input: CreateTaskInput!) {
  createTask(input: $input) {
    ...Phase5TaskFields
  }
}
    ${Phase5TaskFieldsFragmentDoc}`;
export type CreateTaskMutationFn = Apollo.MutationFunction<CreateTaskMutation, CreateTaskMutationVariables>;

/**
 * __useCreateTaskMutation__
 *
 * To run a mutation, you first call `useCreateTaskMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useCreateTaskMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [createTaskMutation, { data, loading, error }] = useCreateTaskMutation({
 *   variables: {
 *      input: // value for 'input'
 *   },
 * });
 */
export function useCreateTaskMutation(baseOptions?: Apollo.MutationHookOptions<CreateTaskMutation, CreateTaskMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<CreateTaskMutation, CreateTaskMutationVariables>(CreateTaskDocument, options);
      }
export type CreateTaskMutationHookResult = ReturnType<typeof useCreateTaskMutation>;
export type CreateTaskMutationResult = Apollo.MutationResult<CreateTaskMutation>;
export type CreateTaskMutationOptions = Apollo.BaseMutationOptions<CreateTaskMutation, CreateTaskMutationVariables>;
export const UpdateTaskDocument = gql`
    mutation UpdateTask($id: UUID!, $input: UpdateTaskInput!) {
  updateTask(id: $id, input: $input) {
    ...Phase5TaskFields
  }
}
    ${Phase5TaskFieldsFragmentDoc}`;
export type UpdateTaskMutationFn = Apollo.MutationFunction<UpdateTaskMutation, UpdateTaskMutationVariables>;

/**
 * __useUpdateTaskMutation__
 *
 * To run a mutation, you first call `useUpdateTaskMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useUpdateTaskMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [updateTaskMutation, { data, loading, error }] = useUpdateTaskMutation({
 *   variables: {
 *      id: // value for 'id'
 *      input: // value for 'input'
 *   },
 * });
 */
export function useUpdateTaskMutation(baseOptions?: Apollo.MutationHookOptions<UpdateTaskMutation, UpdateTaskMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<UpdateTaskMutation, UpdateTaskMutationVariables>(UpdateTaskDocument, options);
      }
export type UpdateTaskMutationHookResult = ReturnType<typeof useUpdateTaskMutation>;
export type UpdateTaskMutationResult = Apollo.MutationResult<UpdateTaskMutation>;
export type UpdateTaskMutationOptions = Apollo.BaseMutationOptions<UpdateTaskMutation, UpdateTaskMutationVariables>;
export const CompleteTaskDocument = gql`
    mutation CompleteTask($id: UUID!, $completionNote: String) {
  completeTask(id: $id, completionNote: $completionNote) {
    ...Phase5TaskFields
  }
}
    ${Phase5TaskFieldsFragmentDoc}`;
export type CompleteTaskMutationFn = Apollo.MutationFunction<CompleteTaskMutation, CompleteTaskMutationVariables>;

/**
 * __useCompleteTaskMutation__
 *
 * To run a mutation, you first call `useCompleteTaskMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useCompleteTaskMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [completeTaskMutation, { data, loading, error }] = useCompleteTaskMutation({
 *   variables: {
 *      id: // value for 'id'
 *      completionNote: // value for 'completionNote'
 *   },
 * });
 */
export function useCompleteTaskMutation(baseOptions?: Apollo.MutationHookOptions<CompleteTaskMutation, CompleteTaskMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<CompleteTaskMutation, CompleteTaskMutationVariables>(CompleteTaskDocument, options);
      }
export type CompleteTaskMutationHookResult = ReturnType<typeof useCompleteTaskMutation>;
export type CompleteTaskMutationResult = Apollo.MutationResult<CompleteTaskMutation>;
export type CompleteTaskMutationOptions = Apollo.BaseMutationOptions<CompleteTaskMutation, CompleteTaskMutationVariables>;
export const SoftDeleteTaskDocument = gql`
    mutation SoftDeleteTask($id: UUID!, $version: Int!) {
  softDeleteTask(id: $id, version: $version) {
    id
    deletedAt
    version
  }
}
    `;
export type SoftDeleteTaskMutationFn = Apollo.MutationFunction<SoftDeleteTaskMutation, SoftDeleteTaskMutationVariables>;

/**
 * __useSoftDeleteTaskMutation__
 *
 * To run a mutation, you first call `useSoftDeleteTaskMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useSoftDeleteTaskMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [softDeleteTaskMutation, { data, loading, error }] = useSoftDeleteTaskMutation({
 *   variables: {
 *      id: // value for 'id'
 *      version: // value for 'version'
 *   },
 * });
 */
export function useSoftDeleteTaskMutation(baseOptions?: Apollo.MutationHookOptions<SoftDeleteTaskMutation, SoftDeleteTaskMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<SoftDeleteTaskMutation, SoftDeleteTaskMutationVariables>(SoftDeleteTaskDocument, options);
      }
export type SoftDeleteTaskMutationHookResult = ReturnType<typeof useSoftDeleteTaskMutation>;
export type SoftDeleteTaskMutationResult = Apollo.MutationResult<SoftDeleteTaskMutation>;
export type SoftDeleteTaskMutationOptions = Apollo.BaseMutationOptions<SoftDeleteTaskMutation, SoftDeleteTaskMutationVariables>;
export const MyQuotaProgressDocument = gql`
    query MyQuotaProgress($periodType: QuotaPeriodType) {
  myQuotaProgress(periodType: $periodType) {
    ...Phase5QuotaProgressFields
  }
}
    ${Phase5QuotaProgressFieldsFragmentDoc}`;

/**
 * __useMyQuotaProgressQuery__
 *
 * To run a query within a React component, call `useMyQuotaProgressQuery` and pass it any options that fit your needs.
 * When your component renders, `useMyQuotaProgressQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useMyQuotaProgressQuery({
 *   variables: {
 *      periodType: // value for 'periodType'
 *   },
 * });
 */
export function useMyQuotaProgressQuery(baseOptions?: Apollo.QueryHookOptions<MyQuotaProgressQuery, MyQuotaProgressQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<MyQuotaProgressQuery, MyQuotaProgressQueryVariables>(MyQuotaProgressDocument, options);
      }
export function useMyQuotaProgressLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<MyQuotaProgressQuery, MyQuotaProgressQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<MyQuotaProgressQuery, MyQuotaProgressQueryVariables>(MyQuotaProgressDocument, options);
        }
// @ts-ignore
export function useMyQuotaProgressSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<MyQuotaProgressQuery, MyQuotaProgressQueryVariables>): Apollo.UseSuspenseQueryResult<MyQuotaProgressQuery, MyQuotaProgressQueryVariables>;
export function useMyQuotaProgressSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<MyQuotaProgressQuery, MyQuotaProgressQueryVariables>): Apollo.UseSuspenseQueryResult<MyQuotaProgressQuery | undefined, MyQuotaProgressQueryVariables>;
export function useMyQuotaProgressSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<MyQuotaProgressQuery, MyQuotaProgressQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<MyQuotaProgressQuery, MyQuotaProgressQueryVariables>(MyQuotaProgressDocument, options);
        }
export type MyQuotaProgressQueryHookResult = ReturnType<typeof useMyQuotaProgressQuery>;
export type MyQuotaProgressLazyQueryHookResult = ReturnType<typeof useMyQuotaProgressLazyQuery>;
export type MyQuotaProgressSuspenseQueryHookResult = ReturnType<typeof useMyQuotaProgressSuspenseQuery>;
export type MyQuotaProgressQueryResult = Apollo.QueryResult<MyQuotaProgressQuery, MyQuotaProgressQueryVariables>;
export const QuotaLeaderboardDocument = gql`
    query QuotaLeaderboard($periodType: QuotaPeriodType, $periodStart: Date) {
  quotaLeaderboard(periodType: $periodType, periodStart: $periodStart) {
    ...Phase5QuotaProgressFields
  }
}
    ${Phase5QuotaProgressFieldsFragmentDoc}`;

/**
 * __useQuotaLeaderboardQuery__
 *
 * To run a query within a React component, call `useQuotaLeaderboardQuery` and pass it any options that fit your needs.
 * When your component renders, `useQuotaLeaderboardQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useQuotaLeaderboardQuery({
 *   variables: {
 *      periodType: // value for 'periodType'
 *      periodStart: // value for 'periodStart'
 *   },
 * });
 */
export function useQuotaLeaderboardQuery(baseOptions?: Apollo.QueryHookOptions<QuotaLeaderboardQuery, QuotaLeaderboardQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<QuotaLeaderboardQuery, QuotaLeaderboardQueryVariables>(QuotaLeaderboardDocument, options);
      }
export function useQuotaLeaderboardLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<QuotaLeaderboardQuery, QuotaLeaderboardQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<QuotaLeaderboardQuery, QuotaLeaderboardQueryVariables>(QuotaLeaderboardDocument, options);
        }
// @ts-ignore
export function useQuotaLeaderboardSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<QuotaLeaderboardQuery, QuotaLeaderboardQueryVariables>): Apollo.UseSuspenseQueryResult<QuotaLeaderboardQuery, QuotaLeaderboardQueryVariables>;
export function useQuotaLeaderboardSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<QuotaLeaderboardQuery, QuotaLeaderboardQueryVariables>): Apollo.UseSuspenseQueryResult<QuotaLeaderboardQuery | undefined, QuotaLeaderboardQueryVariables>;
export function useQuotaLeaderboardSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<QuotaLeaderboardQuery, QuotaLeaderboardQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<QuotaLeaderboardQuery, QuotaLeaderboardQueryVariables>(QuotaLeaderboardDocument, options);
        }
export type QuotaLeaderboardQueryHookResult = ReturnType<typeof useQuotaLeaderboardQuery>;
export type QuotaLeaderboardLazyQueryHookResult = ReturnType<typeof useQuotaLeaderboardLazyQuery>;
export type QuotaLeaderboardSuspenseQueryHookResult = ReturnType<typeof useQuotaLeaderboardSuspenseQuery>;
export type QuotaLeaderboardQueryResult = Apollo.QueryResult<QuotaLeaderboardQuery, QuotaLeaderboardQueryVariables>;
export const UpsertSalesQuotaDocument = gql`
    mutation UpsertSalesQuota($input: UpsertSalesQuotaInput!) {
  upsertSalesQuota(input: $input) {
    id
    userId
    scope
    periodType
    periodStart
    periodEnd
    targetAmount
    currency
  }
}
    `;
export type UpsertSalesQuotaMutationFn = Apollo.MutationFunction<UpsertSalesQuotaMutation, UpsertSalesQuotaMutationVariables>;

/**
 * __useUpsertSalesQuotaMutation__
 *
 * To run a mutation, you first call `useUpsertSalesQuotaMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useUpsertSalesQuotaMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [upsertSalesQuotaMutation, { data, loading, error }] = useUpsertSalesQuotaMutation({
 *   variables: {
 *      input: // value for 'input'
 *   },
 * });
 */
export function useUpsertSalesQuotaMutation(baseOptions?: Apollo.MutationHookOptions<UpsertSalesQuotaMutation, UpsertSalesQuotaMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<UpsertSalesQuotaMutation, UpsertSalesQuotaMutationVariables>(UpsertSalesQuotaDocument, options);
      }
export type UpsertSalesQuotaMutationHookResult = ReturnType<typeof useUpsertSalesQuotaMutation>;
export type UpsertSalesQuotaMutationResult = Apollo.MutationResult<UpsertSalesQuotaMutation>;
export type UpsertSalesQuotaMutationOptions = Apollo.BaseMutationOptions<UpsertSalesQuotaMutation, UpsertSalesQuotaMutationVariables>;
export const DeleteSalesQuotaDocument = gql`
    mutation DeleteSalesQuota($id: UUID!) {
  deleteSalesQuota(id: $id)
}
    `;
export type DeleteSalesQuotaMutationFn = Apollo.MutationFunction<DeleteSalesQuotaMutation, DeleteSalesQuotaMutationVariables>;

/**
 * __useDeleteSalesQuotaMutation__
 *
 * To run a mutation, you first call `useDeleteSalesQuotaMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useDeleteSalesQuotaMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [deleteSalesQuotaMutation, { data, loading, error }] = useDeleteSalesQuotaMutation({
 *   variables: {
 *      id: // value for 'id'
 *   },
 * });
 */
export function useDeleteSalesQuotaMutation(baseOptions?: Apollo.MutationHookOptions<DeleteSalesQuotaMutation, DeleteSalesQuotaMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<DeleteSalesQuotaMutation, DeleteSalesQuotaMutationVariables>(DeleteSalesQuotaDocument, options);
      }
export type DeleteSalesQuotaMutationHookResult = ReturnType<typeof useDeleteSalesQuotaMutation>;
export type DeleteSalesQuotaMutationResult = Apollo.MutationResult<DeleteSalesQuotaMutation>;
export type DeleteSalesQuotaMutationOptions = Apollo.BaseMutationOptions<DeleteSalesQuotaMutation, DeleteSalesQuotaMutationVariables>;
export const CatalogItemsDocument = gql`
    query CatalogItems($filter: CatalogItemFilterInput, $pagination: OffsetPaginationInput) {
  catalogItems(filter: $filter, pagination: $pagination) {
    items {
      id
      organizationId
      sku
      name
      description
      category
      unit
      unitPrice
      currency
      defaultTaxRate
      maxDiscountPercent
      isActive
      version
      createdAt
      updatedAt
    }
    totalCount
    page
    pageSize
    totalPages
  }
}
    `;

/**
 * __useCatalogItemsQuery__
 *
 * To run a query within a React component, call `useCatalogItemsQuery` and pass it any options that fit your needs.
 * When your component renders, `useCatalogItemsQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useCatalogItemsQuery({
 *   variables: {
 *      filter: // value for 'filter'
 *      pagination: // value for 'pagination'
 *   },
 * });
 */
export function useCatalogItemsQuery(baseOptions?: Apollo.QueryHookOptions<CatalogItemsQuery, CatalogItemsQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<CatalogItemsQuery, CatalogItemsQueryVariables>(CatalogItemsDocument, options);
      }
export function useCatalogItemsLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<CatalogItemsQuery, CatalogItemsQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<CatalogItemsQuery, CatalogItemsQueryVariables>(CatalogItemsDocument, options);
        }
// @ts-ignore
export function useCatalogItemsSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<CatalogItemsQuery, CatalogItemsQueryVariables>): Apollo.UseSuspenseQueryResult<CatalogItemsQuery, CatalogItemsQueryVariables>;
export function useCatalogItemsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<CatalogItemsQuery, CatalogItemsQueryVariables>): Apollo.UseSuspenseQueryResult<CatalogItemsQuery | undefined, CatalogItemsQueryVariables>;
export function useCatalogItemsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<CatalogItemsQuery, CatalogItemsQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<CatalogItemsQuery, CatalogItemsQueryVariables>(CatalogItemsDocument, options);
        }
export type CatalogItemsQueryHookResult = ReturnType<typeof useCatalogItemsQuery>;
export type CatalogItemsLazyQueryHookResult = ReturnType<typeof useCatalogItemsLazyQuery>;
export type CatalogItemsSuspenseQueryHookResult = ReturnType<typeof useCatalogItemsSuspenseQuery>;
export type CatalogItemsQueryResult = Apollo.QueryResult<CatalogItemsQuery, CatalogItemsQueryVariables>;
export const CreateCatalogItemDocument = gql`
    mutation CreateCatalogItem($input: CreateCatalogItemInput!) {
  createCatalogItem(input: $input) {
    id
    sku
    name
    unitPrice
    currency
    defaultTaxRate
    maxDiscountPercent
    isActive
    version
  }
}
    `;
export type CreateCatalogItemMutationFn = Apollo.MutationFunction<CreateCatalogItemMutation, CreateCatalogItemMutationVariables>;

/**
 * __useCreateCatalogItemMutation__
 *
 * To run a mutation, you first call `useCreateCatalogItemMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useCreateCatalogItemMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [createCatalogItemMutation, { data, loading, error }] = useCreateCatalogItemMutation({
 *   variables: {
 *      input: // value for 'input'
 *   },
 * });
 */
export function useCreateCatalogItemMutation(baseOptions?: Apollo.MutationHookOptions<CreateCatalogItemMutation, CreateCatalogItemMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<CreateCatalogItemMutation, CreateCatalogItemMutationVariables>(CreateCatalogItemDocument, options);
      }
export type CreateCatalogItemMutationHookResult = ReturnType<typeof useCreateCatalogItemMutation>;
export type CreateCatalogItemMutationResult = Apollo.MutationResult<CreateCatalogItemMutation>;
export type CreateCatalogItemMutationOptions = Apollo.BaseMutationOptions<CreateCatalogItemMutation, CreateCatalogItemMutationVariables>;
export const UpdateCatalogItemDocument = gql`
    mutation UpdateCatalogItem($id: UUID!, $input: UpdateCatalogItemInput!) {
  updateCatalogItem(id: $id, input: $input) {
    id
    sku
    name
    unitPrice
    currency
    defaultTaxRate
    maxDiscountPercent
    isActive
    version
  }
}
    `;
export type UpdateCatalogItemMutationFn = Apollo.MutationFunction<UpdateCatalogItemMutation, UpdateCatalogItemMutationVariables>;

/**
 * __useUpdateCatalogItemMutation__
 *
 * To run a mutation, you first call `useUpdateCatalogItemMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useUpdateCatalogItemMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [updateCatalogItemMutation, { data, loading, error }] = useUpdateCatalogItemMutation({
 *   variables: {
 *      id: // value for 'id'
 *      input: // value for 'input'
 *   },
 * });
 */
export function useUpdateCatalogItemMutation(baseOptions?: Apollo.MutationHookOptions<UpdateCatalogItemMutation, UpdateCatalogItemMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<UpdateCatalogItemMutation, UpdateCatalogItemMutationVariables>(UpdateCatalogItemDocument, options);
      }
export type UpdateCatalogItemMutationHookResult = ReturnType<typeof useUpdateCatalogItemMutation>;
export type UpdateCatalogItemMutationResult = Apollo.MutationResult<UpdateCatalogItemMutation>;
export type UpdateCatalogItemMutationOptions = Apollo.BaseMutationOptions<UpdateCatalogItemMutation, UpdateCatalogItemMutationVariables>;
export const SoftDeleteCatalogItemDocument = gql`
    mutation SoftDeleteCatalogItem($id: UUID!, $version: Int!) {
  softDeleteCatalogItem(id: $id, version: $version) {
    id
    deletedAt
  }
}
    `;
export type SoftDeleteCatalogItemMutationFn = Apollo.MutationFunction<SoftDeleteCatalogItemMutation, SoftDeleteCatalogItemMutationVariables>;

/**
 * __useSoftDeleteCatalogItemMutation__
 *
 * To run a mutation, you first call `useSoftDeleteCatalogItemMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useSoftDeleteCatalogItemMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [softDeleteCatalogItemMutation, { data, loading, error }] = useSoftDeleteCatalogItemMutation({
 *   variables: {
 *      id: // value for 'id'
 *      version: // value for 'version'
 *   },
 * });
 */
export function useSoftDeleteCatalogItemMutation(baseOptions?: Apollo.MutationHookOptions<SoftDeleteCatalogItemMutation, SoftDeleteCatalogItemMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<SoftDeleteCatalogItemMutation, SoftDeleteCatalogItemMutationVariables>(SoftDeleteCatalogItemDocument, options);
      }
export type SoftDeleteCatalogItemMutationHookResult = ReturnType<typeof useSoftDeleteCatalogItemMutation>;
export type SoftDeleteCatalogItemMutationResult = Apollo.MutationResult<SoftDeleteCatalogItemMutation>;
export type SoftDeleteCatalogItemMutationOptions = Apollo.BaseMutationOptions<SoftDeleteCatalogItemMutation, SoftDeleteCatalogItemMutationVariables>;
export const QuotationsByDealDocument = gql`
    query QuotationsByDeal($dealId: UUID!) {
  quotationsByDeal(dealId: $dealId) {
    id
    quoteGroupId
    quoteNumber
    version
    publicShareToken
    dealId
    companyId
    contactId
    status
    currency
    exchangeRateToBase
    subtotal
    discountTotal
    taxTotal
    grandTotal
    grandTotalBase
    validUntil
    paymentTerms
    notes
    syncDealAmount
    createdAt
    updatedAt
    createdBy {
      id
      fullName
    }
    lineItems {
      id
      catalogItemId
      sortOrder
      skuSnapshot
      nameSnapshot
      descriptionSnapshot
      unitSnapshot
      quantity
      unitPrice
      discountPercent
      taxRate
      lineSubtotal
      lineDiscount
      lineTax
      lineTotal
    }
  }
}
    `;

/**
 * __useQuotationsByDealQuery__
 *
 * To run a query within a React component, call `useQuotationsByDealQuery` and pass it any options that fit your needs.
 * When your component renders, `useQuotationsByDealQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useQuotationsByDealQuery({
 *   variables: {
 *      dealId: // value for 'dealId'
 *   },
 * });
 */
export function useQuotationsByDealQuery(baseOptions: Apollo.QueryHookOptions<QuotationsByDealQuery, QuotationsByDealQueryVariables> & ({ variables: QuotationsByDealQueryVariables; skip?: boolean; } | { skip: boolean; }) ) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<QuotationsByDealQuery, QuotationsByDealQueryVariables>(QuotationsByDealDocument, options);
      }
export function useQuotationsByDealLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<QuotationsByDealQuery, QuotationsByDealQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<QuotationsByDealQuery, QuotationsByDealQueryVariables>(QuotationsByDealDocument, options);
        }
// @ts-ignore
export function useQuotationsByDealSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<QuotationsByDealQuery, QuotationsByDealQueryVariables>): Apollo.UseSuspenseQueryResult<QuotationsByDealQuery, QuotationsByDealQueryVariables>;
export function useQuotationsByDealSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<QuotationsByDealQuery, QuotationsByDealQueryVariables>): Apollo.UseSuspenseQueryResult<QuotationsByDealQuery | undefined, QuotationsByDealQueryVariables>;
export function useQuotationsByDealSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<QuotationsByDealQuery, QuotationsByDealQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<QuotationsByDealQuery, QuotationsByDealQueryVariables>(QuotationsByDealDocument, options);
        }
export type QuotationsByDealQueryHookResult = ReturnType<typeof useQuotationsByDealQuery>;
export type QuotationsByDealLazyQueryHookResult = ReturnType<typeof useQuotationsByDealLazyQuery>;
export type QuotationsByDealSuspenseQueryHookResult = ReturnType<typeof useQuotationsByDealSuspenseQuery>;
export type QuotationsByDealQueryResult = Apollo.QueryResult<QuotationsByDealQuery, QuotationsByDealQueryVariables>;
export const CreateQuotationDocument = gql`
    mutation CreateQuotation($input: CreateQuotationInput!) {
  createQuotation(input: $input) {
    id
    quoteNumber
    version
    status
    grandTotal
    currency
  }
}
    `;
export type CreateQuotationMutationFn = Apollo.MutationFunction<CreateQuotationMutation, CreateQuotationMutationVariables>;

/**
 * __useCreateQuotationMutation__
 *
 * To run a mutation, you first call `useCreateQuotationMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useCreateQuotationMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [createQuotationMutation, { data, loading, error }] = useCreateQuotationMutation({
 *   variables: {
 *      input: // value for 'input'
 *   },
 * });
 */
export function useCreateQuotationMutation(baseOptions?: Apollo.MutationHookOptions<CreateQuotationMutation, CreateQuotationMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<CreateQuotationMutation, CreateQuotationMutationVariables>(CreateQuotationDocument, options);
      }
export type CreateQuotationMutationHookResult = ReturnType<typeof useCreateQuotationMutation>;
export type CreateQuotationMutationResult = Apollo.MutationResult<CreateQuotationMutation>;
export type CreateQuotationMutationOptions = Apollo.BaseMutationOptions<CreateQuotationMutation, CreateQuotationMutationVariables>;
export const ReviseQuotationDocument = gql`
    mutation ReviseQuotation($input: ReviseQuotationInput!) {
  reviseQuotation(input: $input) {
    id
    quoteNumber
    version
    status
    grandTotal
    currency
  }
}
    `;
export type ReviseQuotationMutationFn = Apollo.MutationFunction<ReviseQuotationMutation, ReviseQuotationMutationVariables>;

/**
 * __useReviseQuotationMutation__
 *
 * To run a mutation, you first call `useReviseQuotationMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useReviseQuotationMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [reviseQuotationMutation, { data, loading, error }] = useReviseQuotationMutation({
 *   variables: {
 *      input: // value for 'input'
 *   },
 * });
 */
export function useReviseQuotationMutation(baseOptions?: Apollo.MutationHookOptions<ReviseQuotationMutation, ReviseQuotationMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<ReviseQuotationMutation, ReviseQuotationMutationVariables>(ReviseQuotationDocument, options);
      }
export type ReviseQuotationMutationHookResult = ReturnType<typeof useReviseQuotationMutation>;
export type ReviseQuotationMutationResult = Apollo.MutationResult<ReviseQuotationMutation>;
export type ReviseQuotationMutationOptions = Apollo.BaseMutationOptions<ReviseQuotationMutation, ReviseQuotationMutationVariables>;
export const UpdateQuotationStatusDocument = gql`
    mutation UpdateQuotationStatus($id: UUID!, $status: QuotationStatus!) {
  updateQuotationStatus(id: $id, status: $status) {
    id
    status
  }
}
    `;
export type UpdateQuotationStatusMutationFn = Apollo.MutationFunction<UpdateQuotationStatusMutation, UpdateQuotationStatusMutationVariables>;

/**
 * __useUpdateQuotationStatusMutation__
 *
 * To run a mutation, you first call `useUpdateQuotationStatusMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useUpdateQuotationStatusMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [updateQuotationStatusMutation, { data, loading, error }] = useUpdateQuotationStatusMutation({
 *   variables: {
 *      id: // value for 'id'
 *      status: // value for 'status'
 *   },
 * });
 */
export function useUpdateQuotationStatusMutation(baseOptions?: Apollo.MutationHookOptions<UpdateQuotationStatusMutation, UpdateQuotationStatusMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<UpdateQuotationStatusMutation, UpdateQuotationStatusMutationVariables>(UpdateQuotationStatusDocument, options);
      }
export type UpdateQuotationStatusMutationHookResult = ReturnType<typeof useUpdateQuotationStatusMutation>;
export type UpdateQuotationStatusMutationResult = Apollo.MutationResult<UpdateQuotationStatusMutation>;
export type UpdateQuotationStatusMutationOptions = Apollo.BaseMutationOptions<UpdateQuotationStatusMutation, UpdateQuotationStatusMutationVariables>;
export const GenerateQuotationShareTokenDocument = gql`
    mutation GenerateQuotationShareToken($id: UUID!) {
  generateQuotationShareToken(id: $id) {
    id
    publicShareToken
  }
}
    `;
export type GenerateQuotationShareTokenMutationFn = Apollo.MutationFunction<GenerateQuotationShareTokenMutation, GenerateQuotationShareTokenMutationVariables>;

/**
 * __useGenerateQuotationShareTokenMutation__
 *
 * To run a mutation, you first call `useGenerateQuotationShareTokenMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useGenerateQuotationShareTokenMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [generateQuotationShareTokenMutation, { data, loading, error }] = useGenerateQuotationShareTokenMutation({
 *   variables: {
 *      id: // value for 'id'
 *   },
 * });
 */
export function useGenerateQuotationShareTokenMutation(baseOptions?: Apollo.MutationHookOptions<GenerateQuotationShareTokenMutation, GenerateQuotationShareTokenMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<GenerateQuotationShareTokenMutation, GenerateQuotationShareTokenMutationVariables>(GenerateQuotationShareTokenDocument, options);
      }
export type GenerateQuotationShareTokenMutationHookResult = ReturnType<typeof useGenerateQuotationShareTokenMutation>;
export type GenerateQuotationShareTokenMutationResult = Apollo.MutationResult<GenerateQuotationShareTokenMutation>;
export type GenerateQuotationShareTokenMutationOptions = Apollo.BaseMutationOptions<GenerateQuotationShareTokenMutation, GenerateQuotationShareTokenMutationVariables>;
export const SoftDeleteQuotationDocument = gql`
    mutation SoftDeleteQuotation($id: UUID!) {
  softDeleteQuotation(id: $id) {
    id
    deletedAt
  }
}
    `;
export type SoftDeleteQuotationMutationFn = Apollo.MutationFunction<SoftDeleteQuotationMutation, SoftDeleteQuotationMutationVariables>;

/**
 * __useSoftDeleteQuotationMutation__
 *
 * To run a mutation, you first call `useSoftDeleteQuotationMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useSoftDeleteQuotationMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [softDeleteQuotationMutation, { data, loading, error }] = useSoftDeleteQuotationMutation({
 *   variables: {
 *      id: // value for 'id'
 *   },
 * });
 */
export function useSoftDeleteQuotationMutation(baseOptions?: Apollo.MutationHookOptions<SoftDeleteQuotationMutation, SoftDeleteQuotationMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<SoftDeleteQuotationMutation, SoftDeleteQuotationMutationVariables>(SoftDeleteQuotationDocument, options);
      }
export type SoftDeleteQuotationMutationHookResult = ReturnType<typeof useSoftDeleteQuotationMutation>;
export type SoftDeleteQuotationMutationResult = Apollo.MutationResult<SoftDeleteQuotationMutation>;
export type SoftDeleteQuotationMutationOptions = Apollo.BaseMutationOptions<SoftDeleteQuotationMutation, SoftDeleteQuotationMutationVariables>;
export const WebLeadFormsDocument = gql`
    query WebLeadForms {
  webLeadForms {
    id
    name
    publicKey
    webhookSecretPreview
    fieldsSchemaJson {
      key
      label
      type
      required
      placeholder
      enabled
    }
    stylingJson {
      heading
      subheading
      buttonLabel
      accentColor
      thankYouMessage
    }
    allowedOriginsJson
    defaultSource
    routingRuleId
    autoAssign
    duplicatePolicy
    honeypotFieldName
    isActive
    createdAt
    updatedAt
  }
}
    `;

/**
 * __useWebLeadFormsQuery__
 *
 * To run a query within a React component, call `useWebLeadFormsQuery` and pass it any options that fit your needs.
 * When your component renders, `useWebLeadFormsQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useWebLeadFormsQuery({
 *   variables: {
 *   },
 * });
 */
export function useWebLeadFormsQuery(baseOptions?: Apollo.QueryHookOptions<WebLeadFormsQuery, WebLeadFormsQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<WebLeadFormsQuery, WebLeadFormsQueryVariables>(WebLeadFormsDocument, options);
      }
export function useWebLeadFormsLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<WebLeadFormsQuery, WebLeadFormsQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<WebLeadFormsQuery, WebLeadFormsQueryVariables>(WebLeadFormsDocument, options);
        }
// @ts-ignore
export function useWebLeadFormsSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<WebLeadFormsQuery, WebLeadFormsQueryVariables>): Apollo.UseSuspenseQueryResult<WebLeadFormsQuery, WebLeadFormsQueryVariables>;
export function useWebLeadFormsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<WebLeadFormsQuery, WebLeadFormsQueryVariables>): Apollo.UseSuspenseQueryResult<WebLeadFormsQuery | undefined, WebLeadFormsQueryVariables>;
export function useWebLeadFormsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<WebLeadFormsQuery, WebLeadFormsQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<WebLeadFormsQuery, WebLeadFormsQueryVariables>(WebLeadFormsDocument, options);
        }
export type WebLeadFormsQueryHookResult = ReturnType<typeof useWebLeadFormsQuery>;
export type WebLeadFormsLazyQueryHookResult = ReturnType<typeof useWebLeadFormsLazyQuery>;
export type WebLeadFormsSuspenseQueryHookResult = ReturnType<typeof useWebLeadFormsSuspenseQuery>;
export type WebLeadFormsQueryResult = Apollo.QueryResult<WebLeadFormsQuery, WebLeadFormsQueryVariables>;
export const CreateWebLeadFormDocument = gql`
    mutation CreateWebLeadForm($input: CreateWebLeadFormInput!) {
  createWebLeadForm(input: $input) {
    form {
      id
      name
      publicKey
      webhookSecretPreview
      isActive
    }
    webhookSecretOnce
  }
}
    `;
export type CreateWebLeadFormMutationFn = Apollo.MutationFunction<CreateWebLeadFormMutation, CreateWebLeadFormMutationVariables>;

/**
 * __useCreateWebLeadFormMutation__
 *
 * To run a mutation, you first call `useCreateWebLeadFormMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useCreateWebLeadFormMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [createWebLeadFormMutation, { data, loading, error }] = useCreateWebLeadFormMutation({
 *   variables: {
 *      input: // value for 'input'
 *   },
 * });
 */
export function useCreateWebLeadFormMutation(baseOptions?: Apollo.MutationHookOptions<CreateWebLeadFormMutation, CreateWebLeadFormMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<CreateWebLeadFormMutation, CreateWebLeadFormMutationVariables>(CreateWebLeadFormDocument, options);
      }
export type CreateWebLeadFormMutationHookResult = ReturnType<typeof useCreateWebLeadFormMutation>;
export type CreateWebLeadFormMutationResult = Apollo.MutationResult<CreateWebLeadFormMutation>;
export type CreateWebLeadFormMutationOptions = Apollo.BaseMutationOptions<CreateWebLeadFormMutation, CreateWebLeadFormMutationVariables>;
export const UpdateWebLeadFormDocument = gql`
    mutation UpdateWebLeadForm($id: UUID!, $input: UpdateWebLeadFormInput!) {
  updateWebLeadForm(id: $id, input: $input) {
    id
    name
    isActive
    updatedAt
  }
}
    `;
export type UpdateWebLeadFormMutationFn = Apollo.MutationFunction<UpdateWebLeadFormMutation, UpdateWebLeadFormMutationVariables>;

/**
 * __useUpdateWebLeadFormMutation__
 *
 * To run a mutation, you first call `useUpdateWebLeadFormMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useUpdateWebLeadFormMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [updateWebLeadFormMutation, { data, loading, error }] = useUpdateWebLeadFormMutation({
 *   variables: {
 *      id: // value for 'id'
 *      input: // value for 'input'
 *   },
 * });
 */
export function useUpdateWebLeadFormMutation(baseOptions?: Apollo.MutationHookOptions<UpdateWebLeadFormMutation, UpdateWebLeadFormMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<UpdateWebLeadFormMutation, UpdateWebLeadFormMutationVariables>(UpdateWebLeadFormDocument, options);
      }
export type UpdateWebLeadFormMutationHookResult = ReturnType<typeof useUpdateWebLeadFormMutation>;
export type UpdateWebLeadFormMutationResult = Apollo.MutationResult<UpdateWebLeadFormMutation>;
export type UpdateWebLeadFormMutationOptions = Apollo.BaseMutationOptions<UpdateWebLeadFormMutation, UpdateWebLeadFormMutationVariables>;
export const RotateWebLeadFormSecretDocument = gql`
    mutation RotateWebLeadFormSecret($id: UUID!) {
  rotateWebLeadFormSecret(id: $id) {
    form {
      id
      webhookSecretPreview
    }
    webhookSecretOnce
  }
}
    `;
export type RotateWebLeadFormSecretMutationFn = Apollo.MutationFunction<RotateWebLeadFormSecretMutation, RotateWebLeadFormSecretMutationVariables>;

/**
 * __useRotateWebLeadFormSecretMutation__
 *
 * To run a mutation, you first call `useRotateWebLeadFormSecretMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useRotateWebLeadFormSecretMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [rotateWebLeadFormSecretMutation, { data, loading, error }] = useRotateWebLeadFormSecretMutation({
 *   variables: {
 *      id: // value for 'id'
 *   },
 * });
 */
export function useRotateWebLeadFormSecretMutation(baseOptions?: Apollo.MutationHookOptions<RotateWebLeadFormSecretMutation, RotateWebLeadFormSecretMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<RotateWebLeadFormSecretMutation, RotateWebLeadFormSecretMutationVariables>(RotateWebLeadFormSecretDocument, options);
      }
export type RotateWebLeadFormSecretMutationHookResult = ReturnType<typeof useRotateWebLeadFormSecretMutation>;
export type RotateWebLeadFormSecretMutationResult = Apollo.MutationResult<RotateWebLeadFormSecretMutation>;
export type RotateWebLeadFormSecretMutationOptions = Apollo.BaseMutationOptions<RotateWebLeadFormSecretMutation, RotateWebLeadFormSecretMutationVariables>;
export const DeleteWebLeadFormDocument = gql`
    mutation DeleteWebLeadForm($id: UUID!) {
  deleteWebLeadForm(id: $id)
}
    `;
export type DeleteWebLeadFormMutationFn = Apollo.MutationFunction<DeleteWebLeadFormMutation, DeleteWebLeadFormMutationVariables>;

/**
 * __useDeleteWebLeadFormMutation__
 *
 * To run a mutation, you first call `useDeleteWebLeadFormMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useDeleteWebLeadFormMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [deleteWebLeadFormMutation, { data, loading, error }] = useDeleteWebLeadFormMutation({
 *   variables: {
 *      id: // value for 'id'
 *   },
 * });
 */
export function useDeleteWebLeadFormMutation(baseOptions?: Apollo.MutationHookOptions<DeleteWebLeadFormMutation, DeleteWebLeadFormMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<DeleteWebLeadFormMutation, DeleteWebLeadFormMutationVariables>(DeleteWebLeadFormDocument, options);
      }
export type DeleteWebLeadFormMutationHookResult = ReturnType<typeof useDeleteWebLeadFormMutation>;
export type DeleteWebLeadFormMutationResult = Apollo.MutationResult<DeleteWebLeadFormMutation>;
export type DeleteWebLeadFormMutationOptions = Apollo.BaseMutationOptions<DeleteWebLeadFormMutation, DeleteWebLeadFormMutationVariables>;
export const LeadScoringRulesDocument = gql`
    query LeadScoringRules {
  leadScoringRules {
    id
    organizationId
    name
    ruleType
    conditionJson
    points
    isActive
    createdAt
    updatedAt
  }
}
    `;

/**
 * __useLeadScoringRulesQuery__
 *
 * To run a query within a React component, call `useLeadScoringRulesQuery` and pass it any options that fit your needs.
 * When your component renders, `useLeadScoringRulesQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useLeadScoringRulesQuery({
 *   variables: {
 *   },
 * });
 */
export function useLeadScoringRulesQuery(baseOptions?: Apollo.QueryHookOptions<LeadScoringRulesQuery, LeadScoringRulesQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<LeadScoringRulesQuery, LeadScoringRulesQueryVariables>(LeadScoringRulesDocument, options);
      }
export function useLeadScoringRulesLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<LeadScoringRulesQuery, LeadScoringRulesQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<LeadScoringRulesQuery, LeadScoringRulesQueryVariables>(LeadScoringRulesDocument, options);
        }
// @ts-ignore
export function useLeadScoringRulesSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<LeadScoringRulesQuery, LeadScoringRulesQueryVariables>): Apollo.UseSuspenseQueryResult<LeadScoringRulesQuery, LeadScoringRulesQueryVariables>;
export function useLeadScoringRulesSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<LeadScoringRulesQuery, LeadScoringRulesQueryVariables>): Apollo.UseSuspenseQueryResult<LeadScoringRulesQuery | undefined, LeadScoringRulesQueryVariables>;
export function useLeadScoringRulesSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<LeadScoringRulesQuery, LeadScoringRulesQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<LeadScoringRulesQuery, LeadScoringRulesQueryVariables>(LeadScoringRulesDocument, options);
        }
export type LeadScoringRulesQueryHookResult = ReturnType<typeof useLeadScoringRulesQuery>;
export type LeadScoringRulesLazyQueryHookResult = ReturnType<typeof useLeadScoringRulesLazyQuery>;
export type LeadScoringRulesSuspenseQueryHookResult = ReturnType<typeof useLeadScoringRulesSuspenseQuery>;
export type LeadScoringRulesQueryResult = Apollo.QueryResult<LeadScoringRulesQuery, LeadScoringRulesQueryVariables>;
export const UpsertLeadScoringRuleDocument = gql`
    mutation UpsertLeadScoringRule($input: UpsertLeadScoringRuleInput!) {
  upsertLeadScoringRule(input: $input) {
    id
    organizationId
    name
    ruleType
    conditionJson
    points
    isActive
    createdAt
    updatedAt
  }
}
    `;
export type UpsertLeadScoringRuleMutationFn = Apollo.MutationFunction<UpsertLeadScoringRuleMutation, UpsertLeadScoringRuleMutationVariables>;

/**
 * __useUpsertLeadScoringRuleMutation__
 *
 * To run a mutation, you first call `useUpsertLeadScoringRuleMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useUpsertLeadScoringRuleMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [upsertLeadScoringRuleMutation, { data, loading, error }] = useUpsertLeadScoringRuleMutation({
 *   variables: {
 *      input: // value for 'input'
 *   },
 * });
 */
export function useUpsertLeadScoringRuleMutation(baseOptions?: Apollo.MutationHookOptions<UpsertLeadScoringRuleMutation, UpsertLeadScoringRuleMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<UpsertLeadScoringRuleMutation, UpsertLeadScoringRuleMutationVariables>(UpsertLeadScoringRuleDocument, options);
      }
export type UpsertLeadScoringRuleMutationHookResult = ReturnType<typeof useUpsertLeadScoringRuleMutation>;
export type UpsertLeadScoringRuleMutationResult = Apollo.MutationResult<UpsertLeadScoringRuleMutation>;
export type UpsertLeadScoringRuleMutationOptions = Apollo.BaseMutationOptions<UpsertLeadScoringRuleMutation, UpsertLeadScoringRuleMutationVariables>;
export const DeleteLeadScoringRuleDocument = gql`
    mutation DeleteLeadScoringRule($id: UUID!) {
  deleteLeadScoringRule(id: $id)
}
    `;
export type DeleteLeadScoringRuleMutationFn = Apollo.MutationFunction<DeleteLeadScoringRuleMutation, DeleteLeadScoringRuleMutationVariables>;

/**
 * __useDeleteLeadScoringRuleMutation__
 *
 * To run a mutation, you first call `useDeleteLeadScoringRuleMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useDeleteLeadScoringRuleMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [deleteLeadScoringRuleMutation, { data, loading, error }] = useDeleteLeadScoringRuleMutation({
 *   variables: {
 *      id: // value for 'id'
 *   },
 * });
 */
export function useDeleteLeadScoringRuleMutation(baseOptions?: Apollo.MutationHookOptions<DeleteLeadScoringRuleMutation, DeleteLeadScoringRuleMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<DeleteLeadScoringRuleMutation, DeleteLeadScoringRuleMutationVariables>(DeleteLeadScoringRuleDocument, options);
      }
export type DeleteLeadScoringRuleMutationHookResult = ReturnType<typeof useDeleteLeadScoringRuleMutation>;
export type DeleteLeadScoringRuleMutationResult = Apollo.MutationResult<DeleteLeadScoringRuleMutation>;
export type DeleteLeadScoringRuleMutationOptions = Apollo.BaseMutationOptions<DeleteLeadScoringRuleMutation, DeleteLeadScoringRuleMutationVariables>;
export const RecalculateOrganizationLeadScoresDocument = gql`
    mutation RecalculateOrganizationLeadScores {
  recalculateOrganizationLeadScores {
    processedCount
    hotCount
    warmCount
    coldCount
  }
}
    `;
export type RecalculateOrganizationLeadScoresMutationFn = Apollo.MutationFunction<RecalculateOrganizationLeadScoresMutation, RecalculateOrganizationLeadScoresMutationVariables>;

/**
 * __useRecalculateOrganizationLeadScoresMutation__
 *
 * To run a mutation, you first call `useRecalculateOrganizationLeadScoresMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useRecalculateOrganizationLeadScoresMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [recalculateOrganizationLeadScoresMutation, { data, loading, error }] = useRecalculateOrganizationLeadScoresMutation({
 *   variables: {
 *   },
 * });
 */
export function useRecalculateOrganizationLeadScoresMutation(baseOptions?: Apollo.MutationHookOptions<RecalculateOrganizationLeadScoresMutation, RecalculateOrganizationLeadScoresMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<RecalculateOrganizationLeadScoresMutation, RecalculateOrganizationLeadScoresMutationVariables>(RecalculateOrganizationLeadScoresDocument, options);
      }
export type RecalculateOrganizationLeadScoresMutationHookResult = ReturnType<typeof useRecalculateOrganizationLeadScoresMutation>;
export type RecalculateOrganizationLeadScoresMutationResult = Apollo.MutationResult<RecalculateOrganizationLeadScoresMutation>;
export type RecalculateOrganizationLeadScoresMutationOptions = Apollo.BaseMutationOptions<RecalculateOrganizationLeadScoresMutation, RecalculateOrganizationLeadScoresMutationVariables>;
export const DraftSalesEmailDocument = gql`
    mutation DraftSalesEmail($input: DraftSalesEmailInput!) {
  draftSalesEmail(input: $input) {
    subject
    bodyText
    bodyHtml
    suggestedToEmail
    provider
    model
  }
}
    `;
export type DraftSalesEmailMutationFn = Apollo.MutationFunction<DraftSalesEmailMutation, DraftSalesEmailMutationVariables>;

/**
 * __useDraftSalesEmailMutation__
 *
 * To run a mutation, you first call `useDraftSalesEmailMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useDraftSalesEmailMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [draftSalesEmailMutation, { data, loading, error }] = useDraftSalesEmailMutation({
 *   variables: {
 *      input: // value for 'input'
 *   },
 * });
 */
export function useDraftSalesEmailMutation(baseOptions?: Apollo.MutationHookOptions<DraftSalesEmailMutation, DraftSalesEmailMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<DraftSalesEmailMutation, DraftSalesEmailMutationVariables>(DraftSalesEmailDocument, options);
      }
export type DraftSalesEmailMutationHookResult = ReturnType<typeof useDraftSalesEmailMutation>;
export type DraftSalesEmailMutationResult = Apollo.MutationResult<DraftSalesEmailMutation>;
export type DraftSalesEmailMutationOptions = Apollo.BaseMutationOptions<DraftSalesEmailMutation, DraftSalesEmailMutationVariables>;
export const SendSalesEmailDocument = gql`
    mutation SendSalesEmail($input: SendSalesEmailInput!) {
  sendSalesEmail(input: $input) {
    activityId
    outboxId
    status
    emailMessageId
    trackingToken
    trackedLinksCount
    deliveryError
  }
}
    `;
export type SendSalesEmailMutationFn = Apollo.MutationFunction<SendSalesEmailMutation, SendSalesEmailMutationVariables>;

/**
 * __useSendSalesEmailMutation__
 *
 * To run a mutation, you first call `useSendSalesEmailMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useSendSalesEmailMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [sendSalesEmailMutation, { data, loading, error }] = useSendSalesEmailMutation({
 *   variables: {
 *      input: // value for 'input'
 *   },
 * });
 */
export function useSendSalesEmailMutation(baseOptions?: Apollo.MutationHookOptions<SendSalesEmailMutation, SendSalesEmailMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<SendSalesEmailMutation, SendSalesEmailMutationVariables>(SendSalesEmailDocument, options);
      }
export type SendSalesEmailMutationHookResult = ReturnType<typeof useSendSalesEmailMutation>;
export type SendSalesEmailMutationResult = Apollo.MutationResult<SendSalesEmailMutation>;
export type SendSalesEmailMutationOptions = Apollo.BaseMutationOptions<SendSalesEmailMutation, SendSalesEmailMutationVariables>;
export const SummarizeInteractionsDocument = gql`
    mutation SummarizeInteractions($entityType: AiSummaryEntityType!, $entityId: UUID!, $forceRefresh: Boolean) {
  summarizeInteractions(
    entityType: $entityType
    entityId: $entityId
    forceRefresh: $forceRefresh
  ) {
    entityType
    entityId
    cacheHit
    sourceLastActivityAt
    modelUsed
    generatedAt
    summary {
      currentStatus
      keyNeedsAndObjections
      recommendedNextActions {
        title
        description
        taskType
        priority
        suggestedDueInDays
      }
    }
  }
}
    `;
export type SummarizeInteractionsMutationFn = Apollo.MutationFunction<SummarizeInteractionsMutation, SummarizeInteractionsMutationVariables>;

/**
 * __useSummarizeInteractionsMutation__
 *
 * To run a mutation, you first call `useSummarizeInteractionsMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useSummarizeInteractionsMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [summarizeInteractionsMutation, { data, loading, error }] = useSummarizeInteractionsMutation({
 *   variables: {
 *      entityType: // value for 'entityType'
 *      entityId: // value for 'entityId'
 *      forceRefresh: // value for 'forceRefresh'
 *   },
 * });
 */
export function useSummarizeInteractionsMutation(baseOptions?: Apollo.MutationHookOptions<SummarizeInteractionsMutation, SummarizeInteractionsMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<SummarizeInteractionsMutation, SummarizeInteractionsMutationVariables>(SummarizeInteractionsDocument, options);
      }
export type SummarizeInteractionsMutationHookResult = ReturnType<typeof useSummarizeInteractionsMutation>;
export type SummarizeInteractionsMutationResult = Apollo.MutationResult<SummarizeInteractionsMutation>;
export type SummarizeInteractionsMutationOptions = Apollo.BaseMutationOptions<SummarizeInteractionsMutation, SummarizeInteractionsMutationVariables>;
export const CreateTaskFromAiActionDocument = gql`
    mutation CreateTaskFromAiAction($input: CreateTaskFromAiActionInput!) {
  createTaskFromAiAction(input: $input) {
    id
    title
    type
    priority
    status
    dueAt
    dealId
    contactId
    leadId
  }
}
    `;
export type CreateTaskFromAiActionMutationFn = Apollo.MutationFunction<CreateTaskFromAiActionMutation, CreateTaskFromAiActionMutationVariables>;

/**
 * __useCreateTaskFromAiActionMutation__
 *
 * To run a mutation, you first call `useCreateTaskFromAiActionMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useCreateTaskFromAiActionMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [createTaskFromAiActionMutation, { data, loading, error }] = useCreateTaskFromAiActionMutation({
 *   variables: {
 *      input: // value for 'input'
 *   },
 * });
 */
export function useCreateTaskFromAiActionMutation(baseOptions?: Apollo.MutationHookOptions<CreateTaskFromAiActionMutation, CreateTaskFromAiActionMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<CreateTaskFromAiActionMutation, CreateTaskFromAiActionMutationVariables>(CreateTaskFromAiActionDocument, options);
      }
export type CreateTaskFromAiActionMutationHookResult = ReturnType<typeof useCreateTaskFromAiActionMutation>;
export type CreateTaskFromAiActionMutationResult = Apollo.MutationResult<CreateTaskFromAiActionMutation>;
export type CreateTaskFromAiActionMutationOptions = Apollo.BaseMutationOptions<CreateTaskFromAiActionMutation, CreateTaskFromAiActionMutationVariables>;
export const EmailTemplatesDocument = gql`
    query EmailTemplates($category: String) {
  emailTemplates(category: $category) {
    id
    organizationId
    createdById
    name
    category
    subjectTemplate
    bodyHtmlTemplate
    isShared
    createdAt
    updatedAt
  }
}
    `;

/**
 * __useEmailTemplatesQuery__
 *
 * To run a query within a React component, call `useEmailTemplatesQuery` and pass it any options that fit your needs.
 * When your component renders, `useEmailTemplatesQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useEmailTemplatesQuery({
 *   variables: {
 *      category: // value for 'category'
 *   },
 * });
 */
export function useEmailTemplatesQuery(baseOptions?: Apollo.QueryHookOptions<EmailTemplatesQuery, EmailTemplatesQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<EmailTemplatesQuery, EmailTemplatesQueryVariables>(EmailTemplatesDocument, options);
      }
export function useEmailTemplatesLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<EmailTemplatesQuery, EmailTemplatesQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<EmailTemplatesQuery, EmailTemplatesQueryVariables>(EmailTemplatesDocument, options);
        }
// @ts-ignore
export function useEmailTemplatesSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<EmailTemplatesQuery, EmailTemplatesQueryVariables>): Apollo.UseSuspenseQueryResult<EmailTemplatesQuery, EmailTemplatesQueryVariables>;
export function useEmailTemplatesSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<EmailTemplatesQuery, EmailTemplatesQueryVariables>): Apollo.UseSuspenseQueryResult<EmailTemplatesQuery | undefined, EmailTemplatesQueryVariables>;
export function useEmailTemplatesSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<EmailTemplatesQuery, EmailTemplatesQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<EmailTemplatesQuery, EmailTemplatesQueryVariables>(EmailTemplatesDocument, options);
        }
export type EmailTemplatesQueryHookResult = ReturnType<typeof useEmailTemplatesQuery>;
export type EmailTemplatesLazyQueryHookResult = ReturnType<typeof useEmailTemplatesLazyQuery>;
export type EmailTemplatesSuspenseQueryHookResult = ReturnType<typeof useEmailTemplatesSuspenseQuery>;
export type EmailTemplatesQueryResult = Apollo.QueryResult<EmailTemplatesQuery, EmailTemplatesQueryVariables>;
export const PreviewRenderedTemplateDocument = gql`
    query PreviewRenderedTemplate($input: PreviewRenderedTemplateInput!) {
  previewRenderedTemplate(input: $input) {
    subject
    bodyHtml
    bodyText
    variablesUsed
  }
}
    `;

/**
 * __usePreviewRenderedTemplateQuery__
 *
 * To run a query within a React component, call `usePreviewRenderedTemplateQuery` and pass it any options that fit your needs.
 * When your component renders, `usePreviewRenderedTemplateQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = usePreviewRenderedTemplateQuery({
 *   variables: {
 *      input: // value for 'input'
 *   },
 * });
 */
export function usePreviewRenderedTemplateQuery(baseOptions: Apollo.QueryHookOptions<PreviewRenderedTemplateQuery, PreviewRenderedTemplateQueryVariables> & ({ variables: PreviewRenderedTemplateQueryVariables; skip?: boolean; } | { skip: boolean; }) ) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<PreviewRenderedTemplateQuery, PreviewRenderedTemplateQueryVariables>(PreviewRenderedTemplateDocument, options);
      }
export function usePreviewRenderedTemplateLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<PreviewRenderedTemplateQuery, PreviewRenderedTemplateQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<PreviewRenderedTemplateQuery, PreviewRenderedTemplateQueryVariables>(PreviewRenderedTemplateDocument, options);
        }
// @ts-ignore
export function usePreviewRenderedTemplateSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<PreviewRenderedTemplateQuery, PreviewRenderedTemplateQueryVariables>): Apollo.UseSuspenseQueryResult<PreviewRenderedTemplateQuery, PreviewRenderedTemplateQueryVariables>;
export function usePreviewRenderedTemplateSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<PreviewRenderedTemplateQuery, PreviewRenderedTemplateQueryVariables>): Apollo.UseSuspenseQueryResult<PreviewRenderedTemplateQuery | undefined, PreviewRenderedTemplateQueryVariables>;
export function usePreviewRenderedTemplateSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<PreviewRenderedTemplateQuery, PreviewRenderedTemplateQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<PreviewRenderedTemplateQuery, PreviewRenderedTemplateQueryVariables>(PreviewRenderedTemplateDocument, options);
        }
export type PreviewRenderedTemplateQueryHookResult = ReturnType<typeof usePreviewRenderedTemplateQuery>;
export type PreviewRenderedTemplateLazyQueryHookResult = ReturnType<typeof usePreviewRenderedTemplateLazyQuery>;
export type PreviewRenderedTemplateSuspenseQueryHookResult = ReturnType<typeof usePreviewRenderedTemplateSuspenseQuery>;
export type PreviewRenderedTemplateQueryResult = Apollo.QueryResult<PreviewRenderedTemplateQuery, PreviewRenderedTemplateQueryVariables>;
export const CreateEmailTemplateDocument = gql`
    mutation CreateEmailTemplate($input: CreateEmailTemplateInput!) {
  createEmailTemplate(input: $input) {
    id
    organizationId
    createdById
    name
    category
    subjectTemplate
    bodyHtmlTemplate
    isShared
    createdAt
    updatedAt
  }
}
    `;
export type CreateEmailTemplateMutationFn = Apollo.MutationFunction<CreateEmailTemplateMutation, CreateEmailTemplateMutationVariables>;

/**
 * __useCreateEmailTemplateMutation__
 *
 * To run a mutation, you first call `useCreateEmailTemplateMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useCreateEmailTemplateMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [createEmailTemplateMutation, { data, loading, error }] = useCreateEmailTemplateMutation({
 *   variables: {
 *      input: // value for 'input'
 *   },
 * });
 */
export function useCreateEmailTemplateMutation(baseOptions?: Apollo.MutationHookOptions<CreateEmailTemplateMutation, CreateEmailTemplateMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<CreateEmailTemplateMutation, CreateEmailTemplateMutationVariables>(CreateEmailTemplateDocument, options);
      }
export type CreateEmailTemplateMutationHookResult = ReturnType<typeof useCreateEmailTemplateMutation>;
export type CreateEmailTemplateMutationResult = Apollo.MutationResult<CreateEmailTemplateMutation>;
export type CreateEmailTemplateMutationOptions = Apollo.BaseMutationOptions<CreateEmailTemplateMutation, CreateEmailTemplateMutationVariables>;
export const UpdateEmailTemplateDocument = gql`
    mutation UpdateEmailTemplate($id: UUID!, $input: UpdateEmailTemplateInput!) {
  updateEmailTemplate(id: $id, input: $input) {
    id
    organizationId
    createdById
    name
    category
    subjectTemplate
    bodyHtmlTemplate
    isShared
    createdAt
    updatedAt
  }
}
    `;
export type UpdateEmailTemplateMutationFn = Apollo.MutationFunction<UpdateEmailTemplateMutation, UpdateEmailTemplateMutationVariables>;

/**
 * __useUpdateEmailTemplateMutation__
 *
 * To run a mutation, you first call `useUpdateEmailTemplateMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useUpdateEmailTemplateMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [updateEmailTemplateMutation, { data, loading, error }] = useUpdateEmailTemplateMutation({
 *   variables: {
 *      id: // value for 'id'
 *      input: // value for 'input'
 *   },
 * });
 */
export function useUpdateEmailTemplateMutation(baseOptions?: Apollo.MutationHookOptions<UpdateEmailTemplateMutation, UpdateEmailTemplateMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<UpdateEmailTemplateMutation, UpdateEmailTemplateMutationVariables>(UpdateEmailTemplateDocument, options);
      }
export type UpdateEmailTemplateMutationHookResult = ReturnType<typeof useUpdateEmailTemplateMutation>;
export type UpdateEmailTemplateMutationResult = Apollo.MutationResult<UpdateEmailTemplateMutation>;
export type UpdateEmailTemplateMutationOptions = Apollo.BaseMutationOptions<UpdateEmailTemplateMutation, UpdateEmailTemplateMutationVariables>;
export const SoftDeleteEmailTemplateDocument = gql`
    mutation SoftDeleteEmailTemplate($id: UUID!) {
  softDeleteEmailTemplate(id: $id) {
    id
    deletedAt
  }
}
    `;
export type SoftDeleteEmailTemplateMutationFn = Apollo.MutationFunction<SoftDeleteEmailTemplateMutation, SoftDeleteEmailTemplateMutationVariables>;

/**
 * __useSoftDeleteEmailTemplateMutation__
 *
 * To run a mutation, you first call `useSoftDeleteEmailTemplateMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useSoftDeleteEmailTemplateMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [softDeleteEmailTemplateMutation, { data, loading, error }] = useSoftDeleteEmailTemplateMutation({
 *   variables: {
 *      id: // value for 'id'
 *   },
 * });
 */
export function useSoftDeleteEmailTemplateMutation(baseOptions?: Apollo.MutationHookOptions<SoftDeleteEmailTemplateMutation, SoftDeleteEmailTemplateMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<SoftDeleteEmailTemplateMutation, SoftDeleteEmailTemplateMutationVariables>(SoftDeleteEmailTemplateDocument, options);
      }
export type SoftDeleteEmailTemplateMutationHookResult = ReturnType<typeof useSoftDeleteEmailTemplateMutation>;
export type SoftDeleteEmailTemplateMutationResult = Apollo.MutationResult<SoftDeleteEmailTemplateMutation>;
export type SoftDeleteEmailTemplateMutationOptions = Apollo.BaseMutationOptions<SoftDeleteEmailTemplateMutation, SoftDeleteEmailTemplateMutationVariables>;
export const EmailMessagesDocument = gql`
    query EmailMessages($entityType: AiSummaryEntityType, $entityId: UUID, $limit: Int) {
  emailMessages(entityType: $entityType, entityId: $entityId, limit: $limit) {
    id
    toEmail
    subject
    openCount
    clickCount
    firstOpenedAt
    lastOpenedAt
    firstClickedAt
    sentAt
    templateId
    quotationId
    dealId
    contactId
    leadId
  }
}
    `;

/**
 * __useEmailMessagesQuery__
 *
 * To run a query within a React component, call `useEmailMessagesQuery` and pass it any options that fit your needs.
 * When your component renders, `useEmailMessagesQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useEmailMessagesQuery({
 *   variables: {
 *      entityType: // value for 'entityType'
 *      entityId: // value for 'entityId'
 *      limit: // value for 'limit'
 *   },
 * });
 */
export function useEmailMessagesQuery(baseOptions?: Apollo.QueryHookOptions<EmailMessagesQuery, EmailMessagesQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<EmailMessagesQuery, EmailMessagesQueryVariables>(EmailMessagesDocument, options);
      }
export function useEmailMessagesLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<EmailMessagesQuery, EmailMessagesQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<EmailMessagesQuery, EmailMessagesQueryVariables>(EmailMessagesDocument, options);
        }
// @ts-ignore
export function useEmailMessagesSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<EmailMessagesQuery, EmailMessagesQueryVariables>): Apollo.UseSuspenseQueryResult<EmailMessagesQuery, EmailMessagesQueryVariables>;
export function useEmailMessagesSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<EmailMessagesQuery, EmailMessagesQueryVariables>): Apollo.UseSuspenseQueryResult<EmailMessagesQuery | undefined, EmailMessagesQueryVariables>;
export function useEmailMessagesSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<EmailMessagesQuery, EmailMessagesQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<EmailMessagesQuery, EmailMessagesQueryVariables>(EmailMessagesDocument, options);
        }
export type EmailMessagesQueryHookResult = ReturnType<typeof useEmailMessagesQuery>;
export type EmailMessagesLazyQueryHookResult = ReturnType<typeof useEmailMessagesLazyQuery>;
export type EmailMessagesSuspenseQueryHookResult = ReturnType<typeof useEmailMessagesSuspenseQuery>;
export type EmailMessagesQueryResult = Apollo.QueryResult<EmailMessagesQuery, EmailMessagesQueryVariables>;
export const UpcomingRenewalsDocument = gql`
    query UpcomingRenewals($withinDays: Int, $includeOverdue: Boolean, $limit: Int) {
  upcomingRenewals(
    withinDays: $withinDays
    includeOverdue: $includeOverdue
    limit: $limit
  ) {
    companyId
    companyName
    lifecycleStatus
    contractStartDate
    contractEndDate
    expectedRenewalAmount
    renewalAlertTierSent
    daysRemaining
    ownerId
    version
  }
}
    `;

/**
 * __useUpcomingRenewalsQuery__
 *
 * To run a query within a React component, call `useUpcomingRenewalsQuery` and pass it any options that fit your needs.
 * When your component renders, `useUpcomingRenewalsQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useUpcomingRenewalsQuery({
 *   variables: {
 *      withinDays: // value for 'withinDays'
 *      includeOverdue: // value for 'includeOverdue'
 *      limit: // value for 'limit'
 *   },
 * });
 */
export function useUpcomingRenewalsQuery(baseOptions?: Apollo.QueryHookOptions<UpcomingRenewalsQuery, UpcomingRenewalsQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<UpcomingRenewalsQuery, UpcomingRenewalsQueryVariables>(UpcomingRenewalsDocument, options);
      }
export function useUpcomingRenewalsLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<UpcomingRenewalsQuery, UpcomingRenewalsQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<UpcomingRenewalsQuery, UpcomingRenewalsQueryVariables>(UpcomingRenewalsDocument, options);
        }
// @ts-ignore
export function useUpcomingRenewalsSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<UpcomingRenewalsQuery, UpcomingRenewalsQueryVariables>): Apollo.UseSuspenseQueryResult<UpcomingRenewalsQuery, UpcomingRenewalsQueryVariables>;
export function useUpcomingRenewalsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<UpcomingRenewalsQuery, UpcomingRenewalsQueryVariables>): Apollo.UseSuspenseQueryResult<UpcomingRenewalsQuery | undefined, UpcomingRenewalsQueryVariables>;
export function useUpcomingRenewalsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<UpcomingRenewalsQuery, UpcomingRenewalsQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<UpcomingRenewalsQuery, UpcomingRenewalsQueryVariables>(UpcomingRenewalsDocument, options);
        }
export type UpcomingRenewalsQueryHookResult = ReturnType<typeof useUpcomingRenewalsQuery>;
export type UpcomingRenewalsLazyQueryHookResult = ReturnType<typeof useUpcomingRenewalsLazyQuery>;
export type UpcomingRenewalsSuspenseQueryHookResult = ReturnType<typeof useUpcomingRenewalsSuspenseQuery>;
export type UpcomingRenewalsQueryResult = Apollo.QueryResult<UpcomingRenewalsQuery, UpcomingRenewalsQueryVariables>;
export const UpdateCompanyLifecycleDocument = gql`
    mutation UpdateCompanyLifecycle($input: UpdateCompanyLifecycleInput!) {
  updateCompanyLifecycle(input: $input) {
    id
    lifecycleStatus
    contractStartDate
    contractEndDate
    expectedRenewalAmount
    renewalAlertTierSent
    version
  }
}
    `;
export type UpdateCompanyLifecycleMutationFn = Apollo.MutationFunction<UpdateCompanyLifecycleMutation, UpdateCompanyLifecycleMutationVariables>;

/**
 * __useUpdateCompanyLifecycleMutation__
 *
 * To run a mutation, you first call `useUpdateCompanyLifecycleMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useUpdateCompanyLifecycleMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [updateCompanyLifecycleMutation, { data, loading, error }] = useUpdateCompanyLifecycleMutation({
 *   variables: {
 *      input: // value for 'input'
 *   },
 * });
 */
export function useUpdateCompanyLifecycleMutation(baseOptions?: Apollo.MutationHookOptions<UpdateCompanyLifecycleMutation, UpdateCompanyLifecycleMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<UpdateCompanyLifecycleMutation, UpdateCompanyLifecycleMutationVariables>(UpdateCompanyLifecycleDocument, options);
      }
export type UpdateCompanyLifecycleMutationHookResult = ReturnType<typeof useUpdateCompanyLifecycleMutation>;
export type UpdateCompanyLifecycleMutationResult = Apollo.MutationResult<UpdateCompanyLifecycleMutation>;
export type UpdateCompanyLifecycleMutationOptions = Apollo.BaseMutationOptions<UpdateCompanyLifecycleMutation, UpdateCompanyLifecycleMutationVariables>;
export const CreateRenewalDealDocument = gql`
    mutation CreateRenewalDeal($input: CreateRenewalDealInput!) {
  createRenewalDeal(input: $input) {
    id
    title
    value
    amount
    baseAmount
    currency
    status
    stageId
    companyId
    contactId
    sourceDealId
    expectedCloseDate
  }
}
    `;
export type CreateRenewalDealMutationFn = Apollo.MutationFunction<CreateRenewalDealMutation, CreateRenewalDealMutationVariables>;

/**
 * __useCreateRenewalDealMutation__
 *
 * To run a mutation, you first call `useCreateRenewalDealMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useCreateRenewalDealMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [createRenewalDealMutation, { data, loading, error }] = useCreateRenewalDealMutation({
 *   variables: {
 *      input: // value for 'input'
 *   },
 * });
 */
export function useCreateRenewalDealMutation(baseOptions?: Apollo.MutationHookOptions<CreateRenewalDealMutation, CreateRenewalDealMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<CreateRenewalDealMutation, CreateRenewalDealMutationVariables>(CreateRenewalDealDocument, options);
      }
export type CreateRenewalDealMutationHookResult = ReturnType<typeof useCreateRenewalDealMutation>;
export type CreateRenewalDealMutationResult = Apollo.MutationResult<CreateRenewalDealMutation>;
export type CreateRenewalDealMutationOptions = Apollo.BaseMutationOptions<CreateRenewalDealMutation, CreateRenewalDealMutationVariables>;
export const SalesAnalyticsDashboardDocument = gql`
    query SalesAnalyticsDashboard($filter: SalesAnalyticsFilterInput) {
  salesAnalyticsDashboard(filter: $filter) {
    kpis {
      defaultCurrency
      timezone
      dateFrom
      dateTo
      openDealsCount
      wonDealsCount
      lostDealsCount
      excludedUnconvertedCount
      openPipelineBase
      weightedForecastBase
      wonRevenueBase
      winRatePercent
      avgDealSizeBase
    }
    weightedForecastByStage {
      stageId
      stageName
      color
      order
      winProbability
      dealCount
      nominalAmountBase
      weightedAmountBase
    }
    weightedForecastByMonth {
      monthKey
      dealCount
      nominalAmountBase
      weightedAmountBase
    }
    funnelConversions {
      stageId
      stageName
      color
      order
      enteredDealCount
      nextStageId
      nextStageName
      progressedDealCount
      conversionRatePercent
    }
    cycleVelocity {
      sampleSize
      meanDays
      medianDays
    }
    winLossBreakdown {
      reasonType
      reasonLabel
      dealCount
      totalAmountBase
      sharePercent
    }
    leadSourceRoi {
      source
      leadsCount
      convertedLeadsCount
      wonDealsCount
      conversionRatePercent
      pipelineAmountBase
      wonRevenueBase
    }
  }
}
    `;

/**
 * __useSalesAnalyticsDashboardQuery__
 *
 * To run a query within a React component, call `useSalesAnalyticsDashboardQuery` and pass it any options that fit your needs.
 * When your component renders, `useSalesAnalyticsDashboardQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useSalesAnalyticsDashboardQuery({
 *   variables: {
 *      filter: // value for 'filter'
 *   },
 * });
 */
export function useSalesAnalyticsDashboardQuery(baseOptions?: Apollo.QueryHookOptions<SalesAnalyticsDashboardQuery, SalesAnalyticsDashboardQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<SalesAnalyticsDashboardQuery, SalesAnalyticsDashboardQueryVariables>(SalesAnalyticsDashboardDocument, options);
      }
export function useSalesAnalyticsDashboardLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<SalesAnalyticsDashboardQuery, SalesAnalyticsDashboardQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<SalesAnalyticsDashboardQuery, SalesAnalyticsDashboardQueryVariables>(SalesAnalyticsDashboardDocument, options);
        }
// @ts-ignore
export function useSalesAnalyticsDashboardSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<SalesAnalyticsDashboardQuery, SalesAnalyticsDashboardQueryVariables>): Apollo.UseSuspenseQueryResult<SalesAnalyticsDashboardQuery, SalesAnalyticsDashboardQueryVariables>;
export function useSalesAnalyticsDashboardSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<SalesAnalyticsDashboardQuery, SalesAnalyticsDashboardQueryVariables>): Apollo.UseSuspenseQueryResult<SalesAnalyticsDashboardQuery | undefined, SalesAnalyticsDashboardQueryVariables>;
export function useSalesAnalyticsDashboardSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<SalesAnalyticsDashboardQuery, SalesAnalyticsDashboardQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<SalesAnalyticsDashboardQuery, SalesAnalyticsDashboardQueryVariables>(SalesAnalyticsDashboardDocument, options);
        }
export type SalesAnalyticsDashboardQueryHookResult = ReturnType<typeof useSalesAnalyticsDashboardQuery>;
export type SalesAnalyticsDashboardLazyQueryHookResult = ReturnType<typeof useSalesAnalyticsDashboardLazyQuery>;
export type SalesAnalyticsDashboardSuspenseQueryHookResult = ReturnType<typeof useSalesAnalyticsDashboardSuspenseQuery>;
export type SalesAnalyticsDashboardQueryResult = Apollo.QueryResult<SalesAnalyticsDashboardQuery, SalesAnalyticsDashboardQueryVariables>;
export const PipelineStagesDocument = gql`
    query PipelineStages($includeInactive: Boolean = false) {
  pipelineStages(includeInactive: $includeInactive) {
    id
    organizationId
    name
    slug
    order
    winProbability
    color
    isInitialQualified
    isClosed
    isWon
    staleDaysOverride
    isActive
    createdAt
    updatedAt
  }
}
    `;

/**
 * __usePipelineStagesQuery__
 *
 * To run a query within a React component, call `usePipelineStagesQuery` and pass it any options that fit your needs.
 * When your component renders, `usePipelineStagesQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = usePipelineStagesQuery({
 *   variables: {
 *      includeInactive: // value for 'includeInactive'
 *   },
 * });
 */
export function usePipelineStagesQuery(baseOptions?: Apollo.QueryHookOptions<PipelineStagesQuery, PipelineStagesQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<PipelineStagesQuery, PipelineStagesQueryVariables>(PipelineStagesDocument, options);
      }
export function usePipelineStagesLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<PipelineStagesQuery, PipelineStagesQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<PipelineStagesQuery, PipelineStagesQueryVariables>(PipelineStagesDocument, options);
        }
// @ts-ignore
export function usePipelineStagesSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<PipelineStagesQuery, PipelineStagesQueryVariables>): Apollo.UseSuspenseQueryResult<PipelineStagesQuery, PipelineStagesQueryVariables>;
export function usePipelineStagesSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<PipelineStagesQuery, PipelineStagesQueryVariables>): Apollo.UseSuspenseQueryResult<PipelineStagesQuery | undefined, PipelineStagesQueryVariables>;
export function usePipelineStagesSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<PipelineStagesQuery, PipelineStagesQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<PipelineStagesQuery, PipelineStagesQueryVariables>(PipelineStagesDocument, options);
        }
export type PipelineStagesQueryHookResult = ReturnType<typeof usePipelineStagesQuery>;
export type PipelineStagesLazyQueryHookResult = ReturnType<typeof usePipelineStagesLazyQuery>;
export type PipelineStagesSuspenseQueryHookResult = ReturnType<typeof usePipelineStagesSuspenseQuery>;
export type PipelineStagesQueryResult = Apollo.QueryResult<PipelineStagesQuery, PipelineStagesQueryVariables>;
export const WinLossReasonsDocument = gql`
    query WinLossReasons($type: WinLossType, $includeInactive: Boolean = false) {
  winLossReasons(type: $type, includeInactive: $includeInactive) {
    id
    organizationId
    type
    label
    isActive
    sortOrder
    createdAt
  }
}
    `;

/**
 * __useWinLossReasonsQuery__
 *
 * To run a query within a React component, call `useWinLossReasonsQuery` and pass it any options that fit your needs.
 * When your component renders, `useWinLossReasonsQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useWinLossReasonsQuery({
 *   variables: {
 *      type: // value for 'type'
 *      includeInactive: // value for 'includeInactive'
 *   },
 * });
 */
export function useWinLossReasonsQuery(baseOptions?: Apollo.QueryHookOptions<WinLossReasonsQuery, WinLossReasonsQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<WinLossReasonsQuery, WinLossReasonsQueryVariables>(WinLossReasonsDocument, options);
      }
export function useWinLossReasonsLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<WinLossReasonsQuery, WinLossReasonsQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<WinLossReasonsQuery, WinLossReasonsQueryVariables>(WinLossReasonsDocument, options);
        }
// @ts-ignore
export function useWinLossReasonsSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<WinLossReasonsQuery, WinLossReasonsQueryVariables>): Apollo.UseSuspenseQueryResult<WinLossReasonsQuery, WinLossReasonsQueryVariables>;
export function useWinLossReasonsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<WinLossReasonsQuery, WinLossReasonsQueryVariables>): Apollo.UseSuspenseQueryResult<WinLossReasonsQuery | undefined, WinLossReasonsQueryVariables>;
export function useWinLossReasonsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<WinLossReasonsQuery, WinLossReasonsQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<WinLossReasonsQuery, WinLossReasonsQueryVariables>(WinLossReasonsDocument, options);
        }
export type WinLossReasonsQueryHookResult = ReturnType<typeof useWinLossReasonsQuery>;
export type WinLossReasonsLazyQueryHookResult = ReturnType<typeof useWinLossReasonsLazyQuery>;
export type WinLossReasonsSuspenseQueryHookResult = ReturnType<typeof useWinLossReasonsSuspenseQuery>;
export type WinLossReasonsQueryResult = Apollo.QueryResult<WinLossReasonsQuery, WinLossReasonsQueryVariables>;
export const CreatePipelineStageDocument = gql`
    mutation CreatePipelineStage($input: CreatePipelineStageInput!) {
  createPipelineStage(input: $input) {
    id
    name
    slug
    order
    winProbability
    color
    isInitialQualified
    isClosed
    isWon
    staleDaysOverride
    isActive
  }
}
    `;
export type CreatePipelineStageMutationFn = Apollo.MutationFunction<CreatePipelineStageMutation, CreatePipelineStageMutationVariables>;

/**
 * __useCreatePipelineStageMutation__
 *
 * To run a mutation, you first call `useCreatePipelineStageMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useCreatePipelineStageMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [createPipelineStageMutation, { data, loading, error }] = useCreatePipelineStageMutation({
 *   variables: {
 *      input: // value for 'input'
 *   },
 * });
 */
export function useCreatePipelineStageMutation(baseOptions?: Apollo.MutationHookOptions<CreatePipelineStageMutation, CreatePipelineStageMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<CreatePipelineStageMutation, CreatePipelineStageMutationVariables>(CreatePipelineStageDocument, options);
      }
export type CreatePipelineStageMutationHookResult = ReturnType<typeof useCreatePipelineStageMutation>;
export type CreatePipelineStageMutationResult = Apollo.MutationResult<CreatePipelineStageMutation>;
export type CreatePipelineStageMutationOptions = Apollo.BaseMutationOptions<CreatePipelineStageMutation, CreatePipelineStageMutationVariables>;
export const UpdatePipelineStageDocument = gql`
    mutation UpdatePipelineStage($id: UUID!, $input: UpdatePipelineStageInput!) {
  updatePipelineStage(id: $id, input: $input) {
    id
    name
    slug
    order
    winProbability
    color
    isInitialQualified
    isClosed
    isWon
    staleDaysOverride
    isActive
  }
}
    `;
export type UpdatePipelineStageMutationFn = Apollo.MutationFunction<UpdatePipelineStageMutation, UpdatePipelineStageMutationVariables>;

/**
 * __useUpdatePipelineStageMutation__
 *
 * To run a mutation, you first call `useUpdatePipelineStageMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useUpdatePipelineStageMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [updatePipelineStageMutation, { data, loading, error }] = useUpdatePipelineStageMutation({
 *   variables: {
 *      id: // value for 'id'
 *      input: // value for 'input'
 *   },
 * });
 */
export function useUpdatePipelineStageMutation(baseOptions?: Apollo.MutationHookOptions<UpdatePipelineStageMutation, UpdatePipelineStageMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<UpdatePipelineStageMutation, UpdatePipelineStageMutationVariables>(UpdatePipelineStageDocument, options);
      }
export type UpdatePipelineStageMutationHookResult = ReturnType<typeof useUpdatePipelineStageMutation>;
export type UpdatePipelineStageMutationResult = Apollo.MutationResult<UpdatePipelineStageMutation>;
export type UpdatePipelineStageMutationOptions = Apollo.BaseMutationOptions<UpdatePipelineStageMutation, UpdatePipelineStageMutationVariables>;
export const ReorderPipelineStagesDocument = gql`
    mutation ReorderPipelineStages($stageIds: [UUID!]!) {
  reorderPipelineStages(stageIds: $stageIds) {
    id
    order
  }
}
    `;
export type ReorderPipelineStagesMutationFn = Apollo.MutationFunction<ReorderPipelineStagesMutation, ReorderPipelineStagesMutationVariables>;

/**
 * __useReorderPipelineStagesMutation__
 *
 * To run a mutation, you first call `useReorderPipelineStagesMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useReorderPipelineStagesMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [reorderPipelineStagesMutation, { data, loading, error }] = useReorderPipelineStagesMutation({
 *   variables: {
 *      stageIds: // value for 'stageIds'
 *   },
 * });
 */
export function useReorderPipelineStagesMutation(baseOptions?: Apollo.MutationHookOptions<ReorderPipelineStagesMutation, ReorderPipelineStagesMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<ReorderPipelineStagesMutation, ReorderPipelineStagesMutationVariables>(ReorderPipelineStagesDocument, options);
      }
export type ReorderPipelineStagesMutationHookResult = ReturnType<typeof useReorderPipelineStagesMutation>;
export type ReorderPipelineStagesMutationResult = Apollo.MutationResult<ReorderPipelineStagesMutation>;
export type ReorderPipelineStagesMutationOptions = Apollo.BaseMutationOptions<ReorderPipelineStagesMutation, ReorderPipelineStagesMutationVariables>;
export const DeactivatePipelineStageDocument = gql`
    mutation DeactivatePipelineStage($stageId: UUID!, $migrateDealsToStageId: UUID) {
  deactivatePipelineStage(
    stageId: $stageId
    migrateDealsToStageId: $migrateDealsToStageId
  ) {
    stage {
      id
      isActive
    }
    migratedDealCount
  }
}
    `;
export type DeactivatePipelineStageMutationFn = Apollo.MutationFunction<DeactivatePipelineStageMutation, DeactivatePipelineStageMutationVariables>;

/**
 * __useDeactivatePipelineStageMutation__
 *
 * To run a mutation, you first call `useDeactivatePipelineStageMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useDeactivatePipelineStageMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [deactivatePipelineStageMutation, { data, loading, error }] = useDeactivatePipelineStageMutation({
 *   variables: {
 *      stageId: // value for 'stageId'
 *      migrateDealsToStageId: // value for 'migrateDealsToStageId'
 *   },
 * });
 */
export function useDeactivatePipelineStageMutation(baseOptions?: Apollo.MutationHookOptions<DeactivatePipelineStageMutation, DeactivatePipelineStageMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<DeactivatePipelineStageMutation, DeactivatePipelineStageMutationVariables>(DeactivatePipelineStageDocument, options);
      }
export type DeactivatePipelineStageMutationHookResult = ReturnType<typeof useDeactivatePipelineStageMutation>;
export type DeactivatePipelineStageMutationResult = Apollo.MutationResult<DeactivatePipelineStageMutation>;
export type DeactivatePipelineStageMutationOptions = Apollo.BaseMutationOptions<DeactivatePipelineStageMutation, DeactivatePipelineStageMutationVariables>;
export const UpsertWinLossReasonDocument = gql`
    mutation UpsertWinLossReason($input: UpsertWinLossReasonInput!) {
  upsertWinLossReason(input: $input) {
    id
    type
    label
    isActive
    sortOrder
  }
}
    `;
export type UpsertWinLossReasonMutationFn = Apollo.MutationFunction<UpsertWinLossReasonMutation, UpsertWinLossReasonMutationVariables>;

/**
 * __useUpsertWinLossReasonMutation__
 *
 * To run a mutation, you first call `useUpsertWinLossReasonMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useUpsertWinLossReasonMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [upsertWinLossReasonMutation, { data, loading, error }] = useUpsertWinLossReasonMutation({
 *   variables: {
 *      input: // value for 'input'
 *   },
 * });
 */
export function useUpsertWinLossReasonMutation(baseOptions?: Apollo.MutationHookOptions<UpsertWinLossReasonMutation, UpsertWinLossReasonMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<UpsertWinLossReasonMutation, UpsertWinLossReasonMutationVariables>(UpsertWinLossReasonDocument, options);
      }
export type UpsertWinLossReasonMutationHookResult = ReturnType<typeof useUpsertWinLossReasonMutation>;
export type UpsertWinLossReasonMutationResult = Apollo.MutationResult<UpsertWinLossReasonMutation>;
export type UpsertWinLossReasonMutationOptions = Apollo.BaseMutationOptions<UpsertWinLossReasonMutation, UpsertWinLossReasonMutationVariables>;
export const OrganizationUsersDocument = gql`
    query OrganizationUsers($filter: OrganizationUsersFilterInput, $pagination: OffsetPaginationInput) {
  organizationUsers(filter: $filter, pagination: $pagination) {
    items {
      id
      organizationId
      email
      fullName
      role
      status
      isRoutingEligible
      isAvailableForRouting
      maxActiveLeads
      lastLoginAt
      createdAt
      updatedAt
    }
    totalCount
    page
    pageSize
    totalPages
  }
}
    `;

/**
 * __useOrganizationUsersQuery__
 *
 * To run a query within a React component, call `useOrganizationUsersQuery` and pass it any options that fit your needs.
 * When your component renders, `useOrganizationUsersQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useOrganizationUsersQuery({
 *   variables: {
 *      filter: // value for 'filter'
 *      pagination: // value for 'pagination'
 *   },
 * });
 */
export function useOrganizationUsersQuery(baseOptions?: Apollo.QueryHookOptions<OrganizationUsersQuery, OrganizationUsersQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<OrganizationUsersQuery, OrganizationUsersQueryVariables>(OrganizationUsersDocument, options);
      }
export function useOrganizationUsersLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<OrganizationUsersQuery, OrganizationUsersQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<OrganizationUsersQuery, OrganizationUsersQueryVariables>(OrganizationUsersDocument, options);
        }
// @ts-ignore
export function useOrganizationUsersSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<OrganizationUsersQuery, OrganizationUsersQueryVariables>): Apollo.UseSuspenseQueryResult<OrganizationUsersQuery, OrganizationUsersQueryVariables>;
export function useOrganizationUsersSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<OrganizationUsersQuery, OrganizationUsersQueryVariables>): Apollo.UseSuspenseQueryResult<OrganizationUsersQuery | undefined, OrganizationUsersQueryVariables>;
export function useOrganizationUsersSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<OrganizationUsersQuery, OrganizationUsersQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<OrganizationUsersQuery, OrganizationUsersQueryVariables>(OrganizationUsersDocument, options);
        }
export type OrganizationUsersQueryHookResult = ReturnType<typeof useOrganizationUsersQuery>;
export type OrganizationUsersLazyQueryHookResult = ReturnType<typeof useOrganizationUsersLazyQuery>;
export type OrganizationUsersSuspenseQueryHookResult = ReturnType<typeof useOrganizationUsersSuspenseQuery>;
export type OrganizationUsersQueryResult = Apollo.QueryResult<OrganizationUsersQuery, OrganizationUsersQueryVariables>;
export const PendingInvitationsDocument = gql`
    query PendingInvitations {
  pendingInvitations {
    id
    organizationId
    email
    role
    invitedById
    invitedBy {
      id
      fullName
      email
    }
    expiresAt
    acceptedAt
    revokedAt
    createdAt
  }
}
    `;

/**
 * __usePendingInvitationsQuery__
 *
 * To run a query within a React component, call `usePendingInvitationsQuery` and pass it any options that fit your needs.
 * When your component renders, `usePendingInvitationsQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = usePendingInvitationsQuery({
 *   variables: {
 *   },
 * });
 */
export function usePendingInvitationsQuery(baseOptions?: Apollo.QueryHookOptions<PendingInvitationsQuery, PendingInvitationsQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<PendingInvitationsQuery, PendingInvitationsQueryVariables>(PendingInvitationsDocument, options);
      }
export function usePendingInvitationsLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<PendingInvitationsQuery, PendingInvitationsQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<PendingInvitationsQuery, PendingInvitationsQueryVariables>(PendingInvitationsDocument, options);
        }
// @ts-ignore
export function usePendingInvitationsSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<PendingInvitationsQuery, PendingInvitationsQueryVariables>): Apollo.UseSuspenseQueryResult<PendingInvitationsQuery, PendingInvitationsQueryVariables>;
export function usePendingInvitationsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<PendingInvitationsQuery, PendingInvitationsQueryVariables>): Apollo.UseSuspenseQueryResult<PendingInvitationsQuery | undefined, PendingInvitationsQueryVariables>;
export function usePendingInvitationsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<PendingInvitationsQuery, PendingInvitationsQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<PendingInvitationsQuery, PendingInvitationsQueryVariables>(PendingInvitationsDocument, options);
        }
export type PendingInvitationsQueryHookResult = ReturnType<typeof usePendingInvitationsQuery>;
export type PendingInvitationsLazyQueryHookResult = ReturnType<typeof usePendingInvitationsLazyQuery>;
export type PendingInvitationsSuspenseQueryHookResult = ReturnType<typeof usePendingInvitationsSuspenseQuery>;
export type PendingInvitationsQueryResult = Apollo.QueryResult<PendingInvitationsQuery, PendingInvitationsQueryVariables>;
export const InviteUserDocument = gql`
    mutation InviteUser($input: InviteUserInput!) {
  inviteUser(input: $input) {
    id
    organizationId
    email
    role
    invitedById
    expiresAt
    createdAt
    emailSent
    emailError
    inviteUrl
  }
}
    `;
export type InviteUserMutationFn = Apollo.MutationFunction<InviteUserMutation, InviteUserMutationVariables>;

/**
 * __useInviteUserMutation__
 *
 * To run a mutation, you first call `useInviteUserMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useInviteUserMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [inviteUserMutation, { data, loading, error }] = useInviteUserMutation({
 *   variables: {
 *      input: // value for 'input'
 *   },
 * });
 */
export function useInviteUserMutation(baseOptions?: Apollo.MutationHookOptions<InviteUserMutation, InviteUserMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<InviteUserMutation, InviteUserMutationVariables>(InviteUserDocument, options);
      }
export type InviteUserMutationHookResult = ReturnType<typeof useInviteUserMutation>;
export type InviteUserMutationResult = Apollo.MutationResult<InviteUserMutation>;
export type InviteUserMutationOptions = Apollo.BaseMutationOptions<InviteUserMutation, InviteUserMutationVariables>;
export const ResendInvitationDocument = gql`
    mutation ResendInvitation($invitationId: UUID!) {
  resendInvitation(invitationId: $invitationId) {
    id
    organizationId
    email
    role
    invitedById
    expiresAt
    createdAt
    emailSent
    emailError
    inviteUrl
  }
}
    `;
export type ResendInvitationMutationFn = Apollo.MutationFunction<ResendInvitationMutation, ResendInvitationMutationVariables>;

/**
 * __useResendInvitationMutation__
 *
 * To run a mutation, you first call `useResendInvitationMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useResendInvitationMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [resendInvitationMutation, { data, loading, error }] = useResendInvitationMutation({
 *   variables: {
 *      invitationId: // value for 'invitationId'
 *   },
 * });
 */
export function useResendInvitationMutation(baseOptions?: Apollo.MutationHookOptions<ResendInvitationMutation, ResendInvitationMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<ResendInvitationMutation, ResendInvitationMutationVariables>(ResendInvitationDocument, options);
      }
export type ResendInvitationMutationHookResult = ReturnType<typeof useResendInvitationMutation>;
export type ResendInvitationMutationResult = Apollo.MutationResult<ResendInvitationMutation>;
export type ResendInvitationMutationOptions = Apollo.BaseMutationOptions<ResendInvitationMutation, ResendInvitationMutationVariables>;
export const RevokeInvitationDocument = gql`
    mutation RevokeInvitation($invitationId: UUID!) {
  revokeInvitation(invitationId: $invitationId) {
    id
    revokedAt
  }
}
    `;
export type RevokeInvitationMutationFn = Apollo.MutationFunction<RevokeInvitationMutation, RevokeInvitationMutationVariables>;

/**
 * __useRevokeInvitationMutation__
 *
 * To run a mutation, you first call `useRevokeInvitationMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useRevokeInvitationMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [revokeInvitationMutation, { data, loading, error }] = useRevokeInvitationMutation({
 *   variables: {
 *      invitationId: // value for 'invitationId'
 *   },
 * });
 */
export function useRevokeInvitationMutation(baseOptions?: Apollo.MutationHookOptions<RevokeInvitationMutation, RevokeInvitationMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<RevokeInvitationMutation, RevokeInvitationMutationVariables>(RevokeInvitationDocument, options);
      }
export type RevokeInvitationMutationHookResult = ReturnType<typeof useRevokeInvitationMutation>;
export type RevokeInvitationMutationResult = Apollo.MutationResult<RevokeInvitationMutation>;
export type RevokeInvitationMutationOptions = Apollo.BaseMutationOptions<RevokeInvitationMutation, RevokeInvitationMutationVariables>;
export const UpdateUserRoleDocument = gql`
    mutation UpdateUserRole($userId: UUID!, $role: UserRole!) {
  updateUserRole(userId: $userId, role: $role) {
    id
    role
    updatedAt
  }
}
    `;
export type UpdateUserRoleMutationFn = Apollo.MutationFunction<UpdateUserRoleMutation, UpdateUserRoleMutationVariables>;

/**
 * __useUpdateUserRoleMutation__
 *
 * To run a mutation, you first call `useUpdateUserRoleMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useUpdateUserRoleMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [updateUserRoleMutation, { data, loading, error }] = useUpdateUserRoleMutation({
 *   variables: {
 *      userId: // value for 'userId'
 *      role: // value for 'role'
 *   },
 * });
 */
export function useUpdateUserRoleMutation(baseOptions?: Apollo.MutationHookOptions<UpdateUserRoleMutation, UpdateUserRoleMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<UpdateUserRoleMutation, UpdateUserRoleMutationVariables>(UpdateUserRoleDocument, options);
      }
export type UpdateUserRoleMutationHookResult = ReturnType<typeof useUpdateUserRoleMutation>;
export type UpdateUserRoleMutationResult = Apollo.MutationResult<UpdateUserRoleMutation>;
export type UpdateUserRoleMutationOptions = Apollo.BaseMutationOptions<UpdateUserRoleMutation, UpdateUserRoleMutationVariables>;
export const DeactivateUserDocument = gql`
    mutation DeactivateUser($userId: UUID!, $reassignToUserId: UUID) {
  deactivateUser(userId: $userId, reassignToUserId: $reassignToUserId) {
    user {
      id
      status
      isAvailableForRouting
      updatedAt
    }
    reassignedCount
  }
}
    `;
export type DeactivateUserMutationFn = Apollo.MutationFunction<DeactivateUserMutation, DeactivateUserMutationVariables>;

/**
 * __useDeactivateUserMutation__
 *
 * To run a mutation, you first call `useDeactivateUserMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useDeactivateUserMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [deactivateUserMutation, { data, loading, error }] = useDeactivateUserMutation({
 *   variables: {
 *      userId: // value for 'userId'
 *      reassignToUserId: // value for 'reassignToUserId'
 *   },
 * });
 */
export function useDeactivateUserMutation(baseOptions?: Apollo.MutationHookOptions<DeactivateUserMutation, DeactivateUserMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<DeactivateUserMutation, DeactivateUserMutationVariables>(DeactivateUserDocument, options);
      }
export type DeactivateUserMutationHookResult = ReturnType<typeof useDeactivateUserMutation>;
export type DeactivateUserMutationResult = Apollo.MutationResult<DeactivateUserMutation>;
export type DeactivateUserMutationOptions = Apollo.BaseMutationOptions<DeactivateUserMutation, DeactivateUserMutationVariables>;
export const UpdateMyPreferencesDocument = gql`
    mutation UpdateMyPreferences($input: UpdateMyPreferencesInput!) {
  updateMyPreferences(input: $input) {
    id
    fullName
    isAvailableForRouting
    notificationPrefsJson
    updatedAt
  }
}
    `;
export type UpdateMyPreferencesMutationFn = Apollo.MutationFunction<UpdateMyPreferencesMutation, UpdateMyPreferencesMutationVariables>;

/**
 * __useUpdateMyPreferencesMutation__
 *
 * To run a mutation, you first call `useUpdateMyPreferencesMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useUpdateMyPreferencesMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [updateMyPreferencesMutation, { data, loading, error }] = useUpdateMyPreferencesMutation({
 *   variables: {
 *      input: // value for 'input'
 *   },
 * });
 */
export function useUpdateMyPreferencesMutation(baseOptions?: Apollo.MutationHookOptions<UpdateMyPreferencesMutation, UpdateMyPreferencesMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<UpdateMyPreferencesMutation, UpdateMyPreferencesMutationVariables>(UpdateMyPreferencesDocument, options);
      }
export type UpdateMyPreferencesMutationHookResult = ReturnType<typeof useUpdateMyPreferencesMutation>;
export type UpdateMyPreferencesMutationResult = Apollo.MutationResult<UpdateMyPreferencesMutation>;
export type UpdateMyPreferencesMutationOptions = Apollo.BaseMutationOptions<UpdateMyPreferencesMutation, UpdateMyPreferencesMutationVariables>;