export const phase1TypeDefs = /* GraphQL */ `
  enum UserRole {
    ADMIN
    MANAGER
    REP
  }

  enum UserStatus {
    INVITED
    ACTIVE
    DEACTIVATED
  }

  enum OrganizationStatus {
    ACTIVE
    SUSPENDED
  }

  enum RepVisibilityScope {
    OWN_ASSIGNED
    TEAM_ALL
  }

  enum WinLossType {
    WON
    LOST
  }

  enum RecycleBinEntityType {
    LEAD
    CONTACT
    COMPANY
    DEAL
    TASK
    QUOTATION
    CATALOG_ITEM
    EMAIL_TEMPLATE
  }

  type Organization {
    id: UUID!
    name: String!
    slug: String!
    logoStorageKey: String
    hasLogo: Boolean!
    status: OrganizationStatus!
    createdAt: DateTime!
    updatedAt: DateTime!
  }

  type RolePolicies {
    repMaxDiscountPercent: Decimal!
    managerMaxDiscountPercent: Decimal!
    repCanReopenClosedDeals: Boolean!
  }

  type OrganizationCurrencyRate {
    id: UUID!
    organizationId: UUID!
    currencyCode: String!
    rateToBase: Decimal!
    updatedAt: DateTime!
  }

  type OrganizationSettings {
    id: UUID!
    organizationId: UUID!
    defaultCurrency: String!
    defaultTaxRate: Decimal!
    timezone: String!
    defaultPhoneCountry: String!
    fiscalYearStartMonth: Int!
    staleDealInactivityDays: Int!
    staleDealStageDays: Int!
    taskReminderLeadMinutes: Int!
    renewalAlertLeadDaysJson: [Int!]!
    repVisibilityScope: RepVisibilityScope!
    leadScoreHotThreshold: Int!
    leadScoreWarmThreshold: Int!
    activityOutcomeTagsJson: [String!]!
    rolePoliciesJson: RolePolicies!
    currencyRates: [OrganizationCurrencyRate!]!
    updatedAt: DateTime!
  }

  type User {
    id: UUID!
    organizationId: UUID!
    email: String!
    fullName: String!
    avatarStorageKey: String
    role: UserRole!
    status: UserStatus!
    isRoutingEligible: Boolean!
    isAvailableForRouting: Boolean!
    maxActiveLeads: Int
    notificationPrefsJson: JSONObject!
    lastLoginAt: DateTime
    createdAt: DateTime!
    updatedAt: DateTime!
  }

  type Invitation {
    id: UUID!
    organizationId: UUID!
    email: String!
    role: UserRole!
    invitedById: UUID!
    invitedBy: User
    expiresAt: DateTime!
    acceptedAt: DateTime
    revokedAt: DateTime
    createdAt: DateTime!
    emailSent: Boolean
    emailError: String
    inviteUrl: String
  }

  type PipelineStage {
    id: UUID!
    organizationId: UUID!
    name: String!
    slug: String!
    order: Int!
    winProbability: Decimal!
    color: String!
    isInitialQualified: Boolean!
    isClosed: Boolean!
    isWon: Boolean!
    staleDaysOverride: Int
    isActive: Boolean!
    createdAt: DateTime!
    updatedAt: DateTime!
  }

  type WinLossReason {
    id: UUID!
    organizationId: UUID!
    type: WinLossType!
    label: String!
    isActive: Boolean!
    sortOrder: Int!
    createdAt: DateTime!
  }

  type AuditLog {
    id: UUID!
    organizationId: UUID!
    actorId: UUID
    actor: User
    actorRole: UserRole
    action: String!
    entityType: String!
    entityId: String!
    beforeJson: JSONObject
    afterJson: JSONObject
    changedFieldsJson: [String!]!
    ipAddress: String
    userAgent: String
    requestId: String
    createdAt: DateTime!
  }

  type RecycleBinItem {
    id: UUID!
    entityType: RecycleBinEntityType!
    displayName: String!
    subtitle: String
    deletedAt: DateTime!
    deletedById: UUID
    deletedBy: User
    metadataJson: JSONObject
  }

  type OrganizationUserPage {
    items: [User!]!
    totalCount: Int!
    page: Int!
    pageSize: Int!
    totalPages: Int!
  }

  type AuditLogPage {
    items: [AuditLog!]!
    totalCount: Int!
    page: Int!
    pageSize: Int!
    totalPages: Int!
  }

  type RecycleBinPage {
    items: [RecycleBinItem!]!
    totalCount: Int!
    page: Int!
    pageSize: Int!
    totalPages: Int!
  }

  type DeactivateUserResult {
    user: User!
    reassignedCount: Int!
  }

  type DeactivateStageResult {
    stage: PipelineStage!
    migratedDealCount: Int!
  }

  type RecycleBinActionResult {
    id: UUID!
    entityType: RecycleBinEntityType!
    displayName: String!
    action: String!
  }

  input OffsetPaginationInput {
    page: Int = 1
    pageSize: Int = 25
  }

  input OrganizationUsersFilterInput {
    status: UserStatus
    role: UserRole
    search: String
  }

  input AuditLogsFilterInput {
    action: String
    entityType: String
    entityId: String
    actorId: UUID
    fromDate: DateTime
    toDate: DateTime
  }

  input UpdateOrganizationProfileInput {
    name: String
    slug: String
  }

  input RolePoliciesInput {
    repMaxDiscountPercent: Decimal!
    managerMaxDiscountPercent: Decimal!
    repCanReopenClosedDeals: Boolean!
  }

  input UpdateOrganizationSettingsInput {
    defaultCurrency: String
    defaultTaxRate: Decimal
    timezone: String
    defaultPhoneCountry: String
    fiscalYearStartMonth: Int
    staleDealInactivityDays: Int
    staleDealStageDays: Int
    taskReminderLeadMinutes: Int
    renewalAlertLeadDaysJson: [Int!]
    repVisibilityScope: RepVisibilityScope
    leadScoreHotThreshold: Int
    leadScoreWarmThreshold: Int
    activityOutcomeTagsJson: [String!]
    rolePoliciesJson: RolePoliciesInput
  }

  input UpsertCurrencyRateInput {
    currencyCode: String!
    rateToBase: Decimal!
  }

  input InviteUserInput {
    email: String!
    role: UserRole!
  }

  input UpdateMyPreferencesInput {
    fullName: String
    isAvailableForRouting: Boolean
    notificationPrefsJson: JSONObject
  }

  input CreatePipelineStageInput {
    name: String!
    slug: String
    winProbability: Decimal!
    color: String!
    isInitialQualified: Boolean = false
    isClosed: Boolean = false
    isWon: Boolean = false
    staleDaysOverride: Int
  }

  input UpdatePipelineStageInput {
    name: String
    slug: String
    winProbability: Decimal
    color: String
    isInitialQualified: Boolean
    isClosed: Boolean
    isWon: Boolean
    staleDaysOverride: Int
  }

  input UpsertWinLossReasonInput {
    id: UUID
    type: WinLossType!
    label: String!
    isActive: Boolean
    sortOrder: Int
  }

  extend type Query {
    me: User!
    organizationProfile: Organization!
    organizationSettings: OrganizationSettings!
    organizationUsers(
      filter: OrganizationUsersFilterInput
      pagination: OffsetPaginationInput
    ): OrganizationUserPage!
    pendingInvitations: [Invitation!]!
    pipelineStages(includeInactive: Boolean = false): [PipelineStage!]!
    winLossReasons(type: WinLossType, includeInactive: Boolean = false): [WinLossReason!]!
    auditLogs(filter: AuditLogsFilterInput, pagination: OffsetPaginationInput): AuditLogPage!
    recycleBinItems(
      entityType: RecycleBinEntityType!
      pagination: OffsetPaginationInput
    ): RecycleBinPage!
  }

  type Mutation {
    updateOrganizationProfile(input: UpdateOrganizationProfileInput!): Organization!
    updateOrganizationSettings(input: UpdateOrganizationSettingsInput!): OrganizationSettings!
    upsertCurrencyRate(input: UpsertCurrencyRateInput!): OrganizationCurrencyRate!
    inviteUser(input: InviteUserInput!): Invitation!
    resendInvitation(invitationId: UUID!): Invitation!
    revokeInvitation(invitationId: UUID!): Invitation!
    updateUserRole(userId: UUID!, role: UserRole!): User!
    deactivateUser(userId: UUID!, reassignToUserId: UUID): DeactivateUserResult!
    updateMyPreferences(input: UpdateMyPreferencesInput!): User!
    createPipelineStage(input: CreatePipelineStageInput!): PipelineStage!
    updatePipelineStage(id: UUID!, input: UpdatePipelineStageInput!): PipelineStage!
    reorderPipelineStages(stageIds: [UUID!]!): [PipelineStage!]!
    deactivatePipelineStage(stageId: UUID!, migrateDealsToStageId: UUID): DeactivateStageResult!
    upsertWinLossReason(input: UpsertWinLossReasonInput!): WinLossReason!
    restoreSoftDeletedRecord(entityType: RecycleBinEntityType!, id: UUID!): RecycleBinActionResult!
    purgeSoftDeletedRecord(entityType: RecycleBinEntityType!, id: UUID!): RecycleBinActionResult!
  }
`;
