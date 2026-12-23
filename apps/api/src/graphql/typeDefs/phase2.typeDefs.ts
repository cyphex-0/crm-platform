export const phase2TypeDefs = /* GraphQL */ `
  enum LeadStatus {
    NEW
    CONTACTED
    QUALIFIED
    UNQUALIFIED
    CONVERTED
  }

  enum LeadSource {
    WEBSITE
    FACEBOOK
    REFERRAL
    COLD_CALL
    EVENT
    OTHER
  }

  enum LeadScoreTier {
    HOT
    WARM
    COLD
  }

  enum LeadDedupPolicy {
    SKIP
    MERGE
    ERROR
  }

  enum LeadDedupAction {
    CREATED
    SKIPPED
    MERGED
  }

  enum LeadDuplicateMatchType {
    EMAIL
    PHONE
    EMAIL_AND_PHONE
  }

  enum CsvImportJobStatus {
    UPLOADED
    PARSING
    READY
    COMMITTING
    COMPLETED
    FAILED
  }

  enum CsvImportRowStatus {
    PENDING
    READY
    INVALID
    INSERTED
    SKIPPED
    MERGED
    FAILED
  }

  enum CsvImportMatchType {
    NONE
    EMAIL
    PHONE
    EMAIL_AND_PHONE
  }

  enum CsvImportResolution {
    INSERT
    SKIP
    MERGE
  }

  enum BulkTagMode {
    ADD
    REMOVE
  }

  enum LeadAssignmentMode {
    MANUAL
    ROUND_ROBIN
    WORKLOAD_BALANCE
    REASSIGN_ON_DEACTIVATE
    IMPORT
  }

  enum DealStatus {
    OPEN
    WON
    LOST
  }

  enum ActivityType {
    CALL
    MEETING
    EMAIL
    NOTE
    TASK_COMPLETED
    STAGE_CHANGE
    QUOTATION_EVENT
    EMAIL_ENGAGEMENT
    SYSTEM
  }

  type Lead {
    id: UUID!
    organizationId: UUID!
    firstName: String!
    lastName: String!
    fullName: String
    jobTitle: String
    companyName: String
    customSourceLabel: String
    email: String
    normalizedEmail: String
    phone: String
    normalizedPhone: String
    status: LeadStatus!
    source: LeadSource!
    score: Int!
    scoreTier: LeadScoreTier!
    estimatedValue: Decimal
    notes: String
    notesSummary: String
    tags: [String!]!
    ownerId: UUID
    owner: User
    ownershipHistory: [LeadOwnershipHistory!]!
    convertedAt: DateTime
    convertedContactId: UUID
    convertedContact: Contact
    convertedCompanyId: UUID
    convertedCompany: Company
    convertedDealId: UUID
    convertedDeal: Deal
    version: Int!
    deletedAt: DateTime
    createdAt: DateTime!
    updatedAt: DateTime!
  }

  type LeadOwnershipHistory {
    id: UUID!
    leadId: UUID!
    previousOwnerId: UUID
    previousOwner: User
    newOwnerId: UUID
    newOwner: User
    changedById: UUID
    changedBy: User
    assignmentMode: LeadAssignmentMode!
    reason: String
    changedAt: DateTime!
  }

  type Company {
    id: UUID!
    organizationId: UUID!
    name: String!
    website: String
    industry: String
    phone: String
    normalizedPhone: String
    address: String
    notes: String
    ownerId: UUID
    owner: User
    version: Int!
    deletedAt: DateTime
    createdAt: DateTime!
    updatedAt: DateTime!
    contacts: [Contact!]!
    deals: [Deal!]!
  }

  type Contact {
    id: UUID!
    organizationId: UUID!
    firstName: String!
    lastName: String!
    email: String
    normalizedEmail: String
    phone: String
    normalizedPhone: String
    jobTitle: String
    companyId: UUID
    company: Company
    ownerId: UUID
    owner: User
    version: Int!
    deletedAt: DateTime
    createdAt: DateTime!
    updatedAt: DateTime!
  }

  type Deal {
    id: UUID!
    organizationId: UUID!
    title: String!
    value: Decimal!
    amount: Decimal
    currency: String!
    exchangeRateToBase: Decimal
    baseAmount: Decimal
    status: DealStatus!
    expectedCloseDate: DateTime
    stageId: UUID!
    position: Decimal
    stageEnteredAt: DateTime
    companyId: UUID
    company: Company
    contactId: UUID
    contact: Contact
    ownerId: UUID
    owner: User
    version: Int!
    deletedAt: DateTime
    createdAt: DateTime!
    updatedAt: DateTime!
  }

  type Activity {
    id: UUID!
    organizationId: UUID!
    type: ActivityType!
    subject: String!
    body: String
    occurredAt: DateTime!
    dueAt: DateTime
    completedAt: DateTime
    actorId: UUID!
    actor: User
    leadId: UUID
    lead: Lead
    contactId: UUID
    contact: Contact
    companyId: UUID
    company: Company
    dealId: UUID
    deal: Deal
    deletedAt: DateTime
    createdAt: DateTime!
    updatedAt: DateTime!
  }

  type LeadDuplicateMatch {
    leadId: UUID!
    matchType: LeadDuplicateMatchType!
    matchedNormalizedEmail: String
    matchedNormalizedPhone: String
  }

  type CrossEntityLeadDuplicateMatch {
    entityType: String!
    entityId: UUID!
    matchType: LeadDuplicateMatchType!
    matchedNormalizedEmail: String
    matchedNormalizedPhone: String
    createdAt: DateTime!
  }

  type CsvImportRow {
    id: UUID!
    rowNumber: Int!
    status: CsvImportRowStatus!
    matchType: CsvImportMatchType!
    resolution: CsvImportResolution
    matchedLeadId: UUID
    matchedContactId: UUID
    errorMessage: String
  }

  type CsvImportJob {
    id: UUID!
    organizationId: UUID!
    createdById: UUID
    originalFilename: String!
    status: CsvImportJobStatus!
    totalRows: Int!
    processedRows: Int!
    createdRows: Int!
    skippedRows: Int!
    mergedRows: Int!
    failedRows: Int!
    errorMessage: String
    errorReportStorageKey: String
    rows: [CsvImportRow!]!
    totalRowCount: Int!
    page: Int!
    pageSize: Int!
    totalPages: Int!
  }

  type BulkLeadItemResult {
    leadId: UUID!
    success: Boolean!
    error: String
  }

  type BulkLeadOperationResult {
    total: Int!
    succeeded: Int!
    failed: Int!
    items: [BulkLeadItemResult!]!
  }

  type LeadCreateResult {
    lead: Lead!
    dedupAction: LeadDedupAction!
    matchedLeadId: UUID
    duplicateMatch: LeadDuplicateMatch
  }

  type LeadConversionResult {
    lead: Lead!
    companyId: UUID
    contactId: UUID
    deal: Deal!
  }

  type OffsetPageInfo {
    totalCount: Int!
    page: Int!
    pageSize: Int!
    totalPages: Int!
  }

  type LeadPage {
    items: [Lead!]!
    totalCount: Int!
    page: Int!
    pageSize: Int!
    totalPages: Int!
  }

  type CompanyPage {
    items: [Company!]!
    totalCount: Int!
    page: Int!
    pageSize: Int!
    totalPages: Int!
  }

  type ContactPage {
    items: [Contact!]!
    totalCount: Int!
    page: Int!
    pageSize: Int!
    totalPages: Int!
  }

  type DealPage {
    items: [Deal!]!
    totalCount: Int!
    page: Int!
    pageSize: Int!
    totalPages: Int!
  }

  type ActivityPage {
    items: [Activity!]!
    totalCount: Int!
    page: Int!
    pageSize: Int!
    totalPages: Int!
  }

  type SoftDeleteResult {
    id: UUID!
    deletedAt: DateTime!
    version: Int
  }

  input LeadFilterInput {
    status: LeadStatus
    source: LeadSource
    ownerId: UUID
    search: String
    createdAfter: DateTime
    createdBefore: DateTime
    updatedAfter: DateTime
    updatedBefore: DateTime
    minScore: Int
    maxScore: Int
    sortBy: String
    sortDirection: String
  }

  input CreateLeadInput {
    firstName: String!
    lastName: String!
    jobTitle: String
    companyName: String
    customSourceLabel: String
    email: String
    phone: String
    status: LeadStatus!
    source: LeadSource!
    score: Int
    estimatedValue: Decimal
    notes: String
    notesSummary: String
    tags: [String!]
    ownerId: UUID
    dedupPolicy: LeadDedupPolicy
    autoAssign: Boolean
    routingRuleId: UUID
  }

  input UpdateLeadInput {
    version: Int!
    firstName: String
    lastName: String
    jobTitle: String
    companyName: String
    customSourceLabel: String
    email: String
    phone: String
    status: LeadStatus
    source: LeadSource
    score: Int
    estimatedValue: Decimal
    notes: String
    notesSummary: String
    tags: [String!]
    ownerId: UUID
  }

  input ConvertLeadToDealInput {
    stageId: UUID
    version: Int
    title: String
    value: Decimal
    currency: String
    expectedCloseDate: DateTime
    ownerId: UUID
    existingCompanyId: UUID
    existingContactId: UUID
  }

  input CompanyFilterInput {
    search: String
    ownerId: UUID
  }

  input CreateCompanyInput {
    name: String!
    website: String
    industry: String
    phone: String
    address: String
    notes: String
    ownerId: UUID
  }

  input UpdateCompanyInput {
    version: Int!
    name: String
    website: String
    industry: String
    phone: String
    address: String
    notes: String
    ownerId: UUID
  }

  input ContactFilterInput {
    search: String
    companyId: UUID
    ownerId: UUID
  }

  input CreateContactInput {
    firstName: String!
    lastName: String!
    email: String
    phone: String
    jobTitle: String
    companyId: UUID
    ownerId: UUID
  }

  input UpdateContactInput {
    version: Int!
    firstName: String
    lastName: String
    email: String
    phone: String
    jobTitle: String
    companyId: UUID
    ownerId: UUID
  }

  input ContactCompanyLinkInput {
    companyId: UUID
    version: Int!
  }

  input DealFilterInput {
    status: DealStatus
    stageId: UUID
    companyId: UUID
    contactId: UUID
    ownerId: UUID
    search: String
  }

  input CreateDealInput {
    title: String!
    value: Decimal!
    currency: String
    status: DealStatus
    expectedCloseDate: DateTime
    stageId: UUID!
    companyId: UUID
    contactId: UUID
    ownerId: UUID
  }

  input UpdateDealInput {
    version: Int!
    title: String
    value: Decimal
    currency: String
    status: DealStatus
    expectedCloseDate: DateTime
    stageId: UUID
    companyId: UUID
    contactId: UUID
    ownerId: UUID
  }

  input ActivityFilterInput {
    type: ActivityType
    leadId: UUID
    contactId: UUID
    companyId: UUID
    dealId: UUID
    actorId: UUID
  }

  input BulkAssignLeadsInput {
    leadIds: [UUID!]!
    ownerId: UUID!
  }

  input BulkTagLeadsInput {
    leadIds: [UUID!]!
    tags: [String!]!
    mode: BulkTagMode = ADD
  }

  input BulkSoftDeleteLeadsInput {
    leadIds: [UUID!]!
  }

  input CreateActivityInput {
    type: ActivityType!
    subject: String!
    body: String
    occurredAt: DateTime
    dueAt: DateTime
    completedAt: DateTime
    leadId: UUID
    contactId: UUID
    companyId: UUID
    dealId: UUID
  }

  input UpdateActivityInput {
    type: ActivityType
    subject: String
    body: String
    occurredAt: DateTime
    dueAt: DateTime
    completedAt: DateTime
    leadId: UUID
    contactId: UUID
    companyId: UUID
    dealId: UUID
  }

  extend type Query {
    lead(id: UUID!): Lead
    leads(filter: LeadFilterInput, pagination: OffsetPaginationInput): LeadPage!
    findLeadDuplicates(email: String, phone: String): [CrossEntityLeadDuplicateMatch!]!
    csvImportJob(
      jobId: UUID!
      statusFilter: CsvImportRowStatus
      page: Int
      pageSize: Int
    ): CsvImportJob!
    company(id: UUID!): Company
    companies(filter: CompanyFilterInput, pagination: OffsetPaginationInput): CompanyPage!
    contact(id: UUID!): Contact
    contacts(filter: ContactFilterInput, pagination: OffsetPaginationInput): ContactPage!
    deal(id: UUID!): Deal
    deals(filter: DealFilterInput, pagination: OffsetPaginationInput): DealPage!
    activity(id: UUID!): Activity
    activities(
      filter: ActivityFilterInput
      pagination: OffsetPaginationInput
      entityType: ActivityEntityType
      entityId: UUID
      types: [ActivityType!]
      cursor: String
      limit: Int
    ): ActivityPage!
  }

  extend type Mutation {
    createLead(input: CreateLeadInput!): LeadCreateResult!
    updateLead(id: UUID!, input: UpdateLeadInput!): Lead!
    deleteLead(id: UUID!, version: Int!): SoftDeleteResult!
    checkLeadDuplicate(email: String, phone: String): LeadDuplicateMatch
    convertLeadToDeal(id: UUID!, input: ConvertLeadToDealInput!): LeadConversionResult!
    bulkAssignLeads(input: BulkAssignLeadsInput!): BulkLeadOperationResult!
    bulkTagLeads(input: BulkTagLeadsInput!): BulkLeadOperationResult!
    bulkSoftDeleteLeads(input: BulkSoftDeleteLeadsInput!): BulkLeadOperationResult!

    createCompany(input: CreateCompanyInput!): Company!
    updateCompany(id: UUID!, input: UpdateCompanyInput!): Company!
    deleteCompany(id: UUID!, version: Int!): SoftDeleteResult!
    linkContactToCompany(companyId: UUID!, contactId: UUID!, version: Int!): Boolean!
    linkDealToCompany(companyId: UUID!, dealId: UUID!, version: Int!): Boolean!

    createContact(input: CreateContactInput!): Contact!
    updateContact(id: UUID!, input: UpdateContactInput!): Contact!
    deleteContact(id: UUID!, version: Int!): SoftDeleteResult!
    linkContactCompany(id: UUID!, input: ContactCompanyLinkInput!): Contact!

    createDeal(input: CreateDealInput!): Deal!
    updateDeal(id: UUID!, input: UpdateDealInput!): Deal!
    deleteDeal(id: UUID!, version: Int!): SoftDeleteResult!

    createActivity(input: CreateActivityInput!): Activity!
    updateActivity(id: UUID!, input: UpdateActivityInput!): Activity!
    markActivityComplete(id: UUID!): Activity!
    deleteActivity(id: UUID!): SoftDeleteResult!
  }
`;
