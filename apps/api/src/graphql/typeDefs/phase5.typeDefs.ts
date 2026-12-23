export const phase5TypeDefs = /* GraphQL */ `
  enum RoutingStrategy {
    ROUND_ROBIN
    LEAST_ACTIVE_LOAD
  }

  enum TaskType {
    CALL
    MEETING
    DEMO
    EMAIL
    FOLLOW_UP
  }

  enum TaskPriority {
    LOW
    MEDIUM
    HIGH
    URGENT
  }

  enum TaskStatus {
    PENDING
    IN_PROGRESS
    COMPLETED
    CANCELLED
  }

  enum TaskBucket {
    OVERDUE
    DUE_TODAY
    UPCOMING
    COMPLETED
  }

  enum TaskLinkedEntityType {
    LEAD
    CONTACT
    COMPANY
    DEAL
  }

  enum QuotaScope {
    INDIVIDUAL
    TEAM
  }

  enum QuotaPeriodType {
    MONTHLY
    QUARTERLY
  }

  type RoutingMatchConditions {
    sources: [LeadSource!]
  }

  type RoutingRule {
    id: UUID!
    organizationId: UUID!
    name: String!
    isActive: Boolean!
    priority: Int!
    strategy: RoutingStrategy!
    matchConditionsJson: RoutingMatchConditions
    eligibleUserIdsJson: [UUID!]!
    lastAssignedIndex: Int!
    lastAssignedUserId: UUID
    lastAssignedUser: User
    respectMaxActiveLeads: Boolean!
    fallbackManagerId: UUID
    fallbackManager: User
    createdAt: DateTime!
    updatedAt: DateTime!
  }

  input RoutingMatchConditionsInput {
    sources: [LeadSource!]
  }

  input UpsertRoutingRuleInput {
    id: UUID
    name: String!
    isActive: Boolean
    priority: Int
    strategy: RoutingStrategy!
    matchConditionsJson: RoutingMatchConditionsInput
    eligibleUserIdsJson: [UUID!]!
    respectMaxActiveLeads: Boolean
    fallbackManagerId: UUID
  }

  type Task {
    id: UUID!
    organizationId: UUID!
    title: String!
    description: String
    type: TaskType!
    priority: TaskPriority!
    status: TaskStatus!
    dueAt: DateTime!
    reminderMinutesBefore: Int
    reminderSentAt: DateTime
    overdueAlertSentAt: DateTime
    assigneeId: UUID!
    assignee: User
    createdById: UUID!
    createdBy: User
    leadId: UUID
    lead: Lead
    contactId: UUID
    contact: Contact
    companyId: UUID
    company: Company
    dealId: UUID
    deal: Deal
    completedAt: DateTime
    version: Int!
    deletedAt: DateTime
    createdAt: DateTime!
    updatedAt: DateTime!
  }

  type TaskPage {
    items: [Task!]!
    totalCount: Int!
    page: Int!
    pageSize: Int!
    totalPages: Int!
  }

  input TaskFilterInput {
    bucket: TaskBucket
    assigneeId: UUID
    entityType: TaskLinkedEntityType
    entityId: UUID
    search: String
  }

  input CreateTaskInput {
    title: String!
    description: String
    type: TaskType!
    priority: TaskPriority
    dueAt: DateTime!
    reminderMinutesBefore: Int
    assigneeId: UUID
    leadId: UUID
    contactId: UUID
    companyId: UUID
    dealId: UUID
  }

  input UpdateTaskInput {
    title: String
    description: String
    type: TaskType
    priority: TaskPriority
    status: TaskStatus
    dueAt: DateTime
    reminderMinutesBefore: Int
    assigneeId: UUID
    leadId: UUID
    contactId: UUID
    companyId: UUID
    dealId: UUID
    version: Int!
  }

  type SalesQuota {
    id: UUID!
    organizationId: UUID!
    userId: UUID
    user: User
    scope: QuotaScope!
    periodType: QuotaPeriodType!
    periodStart: Date!
    periodEnd: Date!
    targetAmount: Decimal!
    currency: String!
    createdById: UUID!
    createdAt: DateTime!
    updatedAt: DateTime!
  }

  type QuotaProgress {
    quota: SalesQuota!
    achievedAmountBase: Decimal!
    targetAmountBase: Decimal!
    remainingGapBase: Decimal!
    attainmentPercent: Decimal!
    expectedPacePercent: Decimal!
    wonDealsCount: Int!
  }

  input SalesQuotaFilterInput {
    periodType: QuotaPeriodType
    scope: QuotaScope
    userId: UUID
  }

  input UpsertSalesQuotaInput {
    userId: UUID
    scope: QuotaScope!
    periodType: QuotaPeriodType!
    periodStart: Date!
    periodEnd: Date!
    targetAmount: Decimal!
    currency: String
  }

  extend type Query {
    routingRules: [RoutingRule!]!
    task(id: UUID!): Task!
    tasks(filter: TaskFilterInput, pagination: OffsetPaginationInput): TaskPage!
    salesQuotas(filter: SalesQuotaFilterInput): [SalesQuota!]!
    myQuotaProgress(periodType: QuotaPeriodType): [QuotaProgress!]!
    quotaLeaderboard(periodType: QuotaPeriodType, periodStart: Date): [QuotaProgress!]!
  }

  extend type Mutation {
    upsertRoutingRule(input: UpsertRoutingRuleInput!): RoutingRule!
    toggleMyRoutingAvailability(isAvailable: Boolean!): User!
    reassignLeadOwner(leadId: UUID!, newOwnerId: UUID!, reason: String): Lead!

    createTask(input: CreateTaskInput!): Task!
    updateTask(id: UUID!, input: UpdateTaskInput!): Task!
    completeTask(id: UUID!, completionNote: String): Task!
    softDeleteTask(id: UUID!, version: Int!): SoftDeleteResult!

    upsertSalesQuota(input: UpsertSalesQuotaInput!): SalesQuota!
    deleteSalesQuota(id: UUID!): Boolean!
  }
`;
