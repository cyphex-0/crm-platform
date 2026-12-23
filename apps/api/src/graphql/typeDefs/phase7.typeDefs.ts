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

  extend type Query {
    leadScoringRules: [LeadScoringRule!]!
  }

  extend type Mutation {
    upsertLeadScoringRule(input: UpsertLeadScoringRuleInput!): LeadScoringRule!
    deleteLeadScoringRule(id: UUID!): Boolean!
    recalculateOrganizationLeadScores: RecalculateLeadScoresResult!
  }
`;
