export const phase4TypeDefs = /* GraphQL */ `
  enum NotificationType {
    LEAD_ASSIGNED
    TASK_REMINDER
    TASK_OVERDUE
    DEAL_AT_RISK
    DEAL_WON
    MENTION
    EMAIL_OPENED
    EMAIL_CLICKED
    CONTRACT_RENEWAL
    ROUTING_ATTENTION
    SYSTEM
  }

  type DealStageHistory {
    id: UUID!
    organizationId: UUID!
    dealId: UUID!
    fromStageId: UUID
    fromStage: PipelineStage
    toStageId: UUID!
    toStage: PipelineStage
    movedById: UUID
    movedBy: User
    durationInPreviousStageSeconds: Int
    note: String
    movedAt: DateTime!
  }

  extend type Deal {
    closedAt: DateTime
    winLossReasonId: UUID
    winLossNote: String
    lastActivityAt: DateTime
    isAtRisk: Boolean!
    atRiskReason: String
    stageHistory: [DealStageHistory!]!
    attachments: [Attachment!]!
    timeline: ActivityTimelinePage!
  }

  type StageDealsPage {
    items: [Deal!]!
    totalCount: Int!
    pageInfo: CursorPageInfo!
  }

  type PipelineBoardStage {
    stage: PipelineStage!
    dealCount: Int!
    totalAmountBase: Decimal!
    weightedAmountBase: Decimal!
    deals: StageDealsPage!
  }

  type PipelineBoard {
    defaultCurrency: String!
    stages: [PipelineBoardStage!]!
  }

  input PipelineBoardFilterInput {
    ownerId: UUID
    search: String
    isAtRisk: Boolean
    status: DealStatus
    limitPerStage: Int
  }

  input MoveDealStageInput {
    dealId: UUID!
    toStageId: UUID!
    beforeDealId: UUID
    afterDealId: UUID
    expectedVersion: Int!
    winLossReasonId: UUID
    winLossNote: String
  }

  type MoveDealStagePayload {
    deal: Deal!
    stageHistory: DealStageHistory
  }

  type Notification {
    id: UUID!
    organizationId: UUID!
    recipientId: UUID!
    actorId: UUID
    actor: User
    type: NotificationType!
    title: String!
    body: String!
    entityType: String
    entityId: UUID
    actionUrl: String
    isRead: Boolean!
    readAt: DateTime
    metadataJson: JSONObject
    createdAt: DateTime!
  }

  type NotificationPage {
    items: [Notification!]!
    totalCount: Int!
    pageInfo: CursorPageInfo!
  }

  extend type Query {
    pipelineBoard(filters: PipelineBoardFilterInput): PipelineBoard!
    stageDeals(
      stageId: UUID!
      filters: PipelineBoardFilterInput
      cursor: String
      limit: Int
    ): StageDealsPage!
    notifications(unreadOnly: Boolean, cursor: String, limit: Int): NotificationPage!
    unreadNotificationCount: Int!
  }

  extend type Mutation {
    moveDealStage(input: MoveDealStageInput!): MoveDealStagePayload!
    softDeleteDeal(id: UUID!, version: Int!): SoftDeleteResult!
    markNotificationRead(id: UUID!): Notification!
    markAllNotificationsRead: Int!
  }
`;
