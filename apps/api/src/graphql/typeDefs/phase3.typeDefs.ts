export const phase3TypeDefs = /* GraphQL */ `
  enum ActivityEntityType {
    LEAD
    CONTACT
    COMPANY
    DEAL
  }

  enum SearchEntityType {
    LEAD
    CONTACT
    COMPANY
    DEAL
  }

  enum SavedViewEntityType {
    LEAD
    CONTACT
    COMPANY
    DEAL
    TASK
  }

  type GlobalSearchItem {
    id: UUID!
    entityType: SearchEntityType!
    title: String!
    subtitle: String
    href: String!
    score: Float!
  }

  type GlobalSearchResult {
    query: String!
    leads: [GlobalSearchItem!]!
    contacts: [GlobalSearchItem!]!
    companies: [GlobalSearchItem!]!
    deals: [GlobalSearchItem!]!
  }

  type SavedView {
    id: UUID!
    organizationId: UUID!
    createdById: UUID!
    entityType: SavedViewEntityType!
    name: String!
    filtersJson: JSONObject!
    sortJson: JSONObject!
    columnsJson: [String!]
    isShared: Boolean!
    isSystemPreset: Boolean!
    createdAt: DateTime!
    updatedAt: DateTime!
  }

  type DeleteSavedViewResult {
    id: UUID!
    deleted: Boolean!
  }

  type CursorPageInfo {
    hasNextPage: Boolean!
    endCursor: String
  }

  type Attachment {
    id: UUID!
    organizationId: UUID!
    uploadedById: UUID!
    uploadedBy: User
    storageKey: String!
    originalFilename: String!
    mimeType: String!
    sizeBytes: Int!
    leadId: UUID
    contactId: UUID
    companyId: UUID
    dealId: UUID
    activityId: UUID
    deletedAt: DateTime
    createdAt: DateTime!
  }

  type ActivityTimelinePage {
    items: [Activity!]!
    totalCount: Int!
    pageInfo: CursorPageInfo!
  }

  type Company360 {
    company: Company!
    contacts: [Contact!]!
    deals: [Deal!]!
    attachments: [Attachment!]!
    openTasksCount: Int!
    timeline: ActivityTimelinePage!
  }

  type Contact360 {
    contact: Contact!
    company: Company
    deals: [Deal!]!
    attachments: [Attachment!]!
    openTasksCount: Int!
    timeline: ActivityTimelinePage!
  }

  extend type Activity {
    outcome: String
    editedAt: DateTime
    authorId: UUID
    author: User
  }

  extend type ActivityPage {
    pageInfo: CursorPageInfo
  }

  extend type Contact {
    deals: [Deal!]!
  }

  extend type Deal {
    stage: PipelineStage
    winLossReason: WinLossReason
  }

  input LogActivityInput {
    type: ActivityType!
    subject: String!
    outcome: String
    body: String
    occurredAt: DateTime
    dueAt: DateTime
    completedAt: DateTime
    leadId: UUID
    contactId: UUID
    companyId: UUID
    dealId: UUID
  }

  input UpdateActivityNoteInput {
    subject: String
    outcome: String
    body: String
  }

  input CreateSavedViewInput {
    entityType: SavedViewEntityType!
    name: String!
    filtersJson: JSONObject!
    sortJson: JSONObject!
    columnsJson: [String!]
    isShared: Boolean
  }

  input UpdateSavedViewInput {
    name: String
    filtersJson: JSONObject
    sortJson: JSONObject
    columnsJson: [String!]
    isShared: Boolean
  }

  extend type Query {
    company360(id: UUID!): Company360
    contact360(id: UUID!): Contact360
    globalSearch(query: String!, limitPerType: Int): GlobalSearchResult!
    savedViews(entityType: SavedViewEntityType!): [SavedView!]!
  }

  extend type Mutation {
    softDeleteCompany(id: UUID!, version: Int!): SoftDeleteResult!
    softDeleteContact(id: UUID!, version: Int!): SoftDeleteResult!
    logActivity(input: LogActivityInput!): Activity!
    updateActivityNote(id: UUID!, input: UpdateActivityNoteInput!): Activity!
    softDeleteActivity(id: UUID!): SoftDeleteResult!
    softDeleteAttachment(id: UUID!): SoftDeleteResult!
    createSavedView(input: CreateSavedViewInput!): SavedView!
    updateSavedView(id: UUID!, input: UpdateSavedViewInput!): SavedView!
    deleteSavedView(id: UUID!): DeleteSavedViewResult!
  }
`;
