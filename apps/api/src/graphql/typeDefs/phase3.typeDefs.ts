export const phase3TypeDefs = /* GraphQL */ `
  enum ActivityEntityType {
    LEAD
    CONTACT
    COMPANY
    DEAL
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

  extend type Query {
    company360(id: UUID!): Company360
    contact360(id: UUID!): Contact360
  }

  extend type Mutation {
    softDeleteCompany(id: UUID!, version: Int!): SoftDeleteResult!
    softDeleteContact(id: UUID!, version: Int!): SoftDeleteResult!
    logActivity(input: LogActivityInput!): Activity!
    updateActivityNote(id: UUID!, input: UpdateActivityNoteInput!): Activity!
    softDeleteActivity(id: UUID!): SoftDeleteResult!
    softDeleteAttachment(id: UUID!): SoftDeleteResult!
  }
`;
