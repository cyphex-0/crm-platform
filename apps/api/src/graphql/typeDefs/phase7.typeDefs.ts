export const phase7TypeDefs = /* GraphQL */ `
  enum LeadScoringRuleType {
    FIELD_PRESENT
    SOURCE_EQUALS
    ACTIVITY_COUNT_GTE
    EMAIL_ENGAGED
    INACTIVITY_PENALTY
  }

  extend type Lead {
    scoreBreakdownJson: JSONObject
  }

  type LeadScoringRule {
    id: UUID!
    organizationId: UUID!
    name: String!
    ruleType: LeadScoringRuleType!
    conditionJson: JSONObject!
    points: Int!
    isActive: Boolean!
    createdAt: DateTime!
    updatedAt: DateTime!
  }

  input UpsertLeadScoringRuleInput {
    id: UUID
    name: String!
    ruleType: LeadScoringRuleType!
    conditionJson: JSONObject!
    points: Int!
    isActive: Boolean
  }

  type RecalculateLeadScoresResult {
    processedCount: Int!
    hotCount: Int!
    warmCount: Int!
    coldCount: Int!
  }

  enum AiSummaryEntityType {
    LEAD
    CONTACT
    DEAL
  }

  enum EmailDraftIntent {
    FOLLOW_UP
    PROPOSAL_COVER
    MEETING_RECAP
    RE_ENGAGEMENT
    CUSTOM
  }

  enum EmailDraftTone {
    PROFESSIONAL
    FRIENDLY
    CONCISE
  }

  input DraftSalesEmailInput {
    entityType: AiSummaryEntityType!
    entityId: UUID!
    intent: EmailDraftIntent!
    customIntent: String
    tone: EmailDraftTone
    additionalNotes: String
  }

  type DraftSalesEmailResult {
    subject: String!
    bodyText: String!
    bodyHtml: String!
    suggestedToEmail: String
    provider: String!
    model: String!
  }

  input SendSalesEmailInput {
    entityType: AiSummaryEntityType!
    entityId: UUID!
    toEmail: String!
    subject: String!
    bodyText: String!
    bodyHtml: String
  }

  type SendSalesEmailResult {
    activityId: UUID!
    outboxId: UUID!
    status: String!
  }

  type AiRecommendedAction {
    title: String!
    description: String!
    taskType: TaskType!
    priority: TaskPriority!
    suggestedDueInDays: Int!
  }

  type AiInteractionSummary {
    currentStatus: String!
    keyNeedsAndObjections: [String!]!
    recommendedNextActions: [AiRecommendedAction!]!
  }

  type SummarizeInteractionsResult {
    entityType: AiSummaryEntityType!
    entityId: UUID!
    cacheHit: Boolean!
    sourceLastActivityAt: DateTime!
    modelUsed: String!
    generatedAt: DateTime!
    summary: AiInteractionSummary!
  }

  input CreateTaskFromAiActionInput {
    entityType: AiSummaryEntityType!
    entityId: UUID!
    title: String!
    description: String
    type: TaskType
    priority: TaskPriority
    dueAt: DateTime
    suggestedDueInDays: Int
  }

  extend type Query {
    leadScoringRules: [LeadScoringRule!]!
  }

  extend type Mutation {
    upsertLeadScoringRule(input: UpsertLeadScoringRuleInput!): LeadScoringRule!
    deleteLeadScoringRule(id: UUID!): Boolean!
    recalculateOrganizationLeadScores: RecalculateLeadScoresResult!
    draftSalesEmail(input: DraftSalesEmailInput!): DraftSalesEmailResult!
    sendSalesEmail(input: SendSalesEmailInput!): SendSalesEmailResult!
    summarizeInteractions(
      entityType: AiSummaryEntityType!
      entityId: UUID!
      forceRefresh: Boolean
    ): SummarizeInteractionsResult!
    createTaskFromAiAction(input: CreateTaskFromAiActionInput!): Task!
  }
`;
