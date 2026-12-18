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

export type Invitation = {
  __typename?: 'Invitation';
  acceptedAt?: Maybe<Scalars['DateTime']['output']>;
  createdAt: Scalars['DateTime']['output'];
  email: Scalars['String']['output'];
  expiresAt: Scalars['DateTime']['output'];
  id: Scalars['UUID']['output'];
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

export type Mutation = {
  __typename?: 'Mutation';
  createPipelineStage: PipelineStage;
  deactivatePipelineStage: DeactivateStageResult;
  deactivateUser: DeactivateUserResult;
  inviteUser: Invitation;
  purgeSoftDeletedRecord: RecycleBinActionResult;
  reorderPipelineStages: Array<PipelineStage>;
  restoreSoftDeletedRecord: RecycleBinActionResult;
  revokeInvitation: Invitation;
  updateMyPreferences: User;
  updateOrganizationProfile: Organization;
  updateOrganizationSettings: OrganizationSettings;
  updatePipelineStage: PipelineStage;
  updateUserRole: User;
  upsertCurrencyRate: OrganizationCurrencyRate;
  upsertWinLossReason: WinLossReason;
};


export type MutationCreatePipelineStageArgs = {
  input: CreatePipelineStageInput;
};


export type MutationDeactivatePipelineStageArgs = {
  migrateDealsToStageId?: InputMaybe<Scalars['UUID']['input']>;
  stageId: Scalars['UUID']['input'];
};


export type MutationDeactivateUserArgs = {
  reassignToUserId?: InputMaybe<Scalars['UUID']['input']>;
  userId: Scalars['UUID']['input'];
};


export type MutationInviteUserArgs = {
  input: InviteUserInput;
};


export type MutationPurgeSoftDeletedRecordArgs = {
  entityType: RecycleBinEntityType;
  id: Scalars['UUID']['input'];
};


export type MutationReorderPipelineStagesArgs = {
  stageIds: Array<Scalars['UUID']['input']>;
};


export type MutationRestoreSoftDeletedRecordArgs = {
  entityType: RecycleBinEntityType;
  id: Scalars['UUID']['input'];
};


export type MutationRevokeInvitationArgs = {
  invitationId: Scalars['UUID']['input'];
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


export type MutationUpdateUserRoleArgs = {
  role: UserRole;
  userId: Scalars['UUID']['input'];
};


export type MutationUpsertCurrencyRateArgs = {
  input: UpsertCurrencyRateInput;
};


export type MutationUpsertWinLossReasonArgs = {
  input: UpsertWinLossReasonInput;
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

export type Query = {
  __typename?: 'Query';
  auditLogs: AuditLogPage;
  health: Scalars['String']['output'];
  me: User;
  organizationProfile: Organization;
  organizationSettings: OrganizationSettings;
  organizationUsers: OrganizationUserPage;
  pendingInvitations: Array<Invitation>;
  pipelineStages: Array<PipelineStage>;
  recycleBinItems: RecycleBinPage;
  serverTime: Scalars['DateTime']['output'];
  winLossReasons: Array<WinLossReason>;
};


export type QueryAuditLogsArgs = {
  filter?: InputMaybe<AuditLogsFilterInput>;
  pagination?: InputMaybe<OffsetPaginationInput>;
};


export type QueryOrganizationUsersArgs = {
  filter?: InputMaybe<OrganizationUsersFilterInput>;
  pagination?: InputMaybe<OffsetPaginationInput>;
};


export type QueryPipelineStagesArgs = {
  includeInactive?: InputMaybe<Scalars['Boolean']['input']>;
};


export type QueryRecycleBinItemsArgs = {
  entityType: RecycleBinEntityType;
  pagination?: InputMaybe<OffsetPaginationInput>;
};


export type QueryWinLossReasonsArgs = {
  includeInactive?: InputMaybe<Scalars['Boolean']['input']>;
  type?: InputMaybe<WinLossType>;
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

export enum RepVisibilityScope {
  OwnAssigned = 'OWN_ASSIGNED',
  TeamAll = 'TEAM_ALL'
}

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

export type UpsertCurrencyRateInput = {
  currencyCode: Scalars['String']['input'];
  rateToBase: Scalars['Decimal']['input'];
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


export type InviteUserMutation = { __typename?: 'Mutation', inviteUser: { __typename?: 'Invitation', id: string, organizationId: string, email: string, role: UserRole, invitedById: string, expiresAt: string, createdAt: string } };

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