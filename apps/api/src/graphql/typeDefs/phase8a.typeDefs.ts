export const phase8aTypeDefs = /* GraphQL */ `
  type EmailTemplate {
    id: UUID!
    organizationId: UUID!
    createdById: UUID!
    name: String!
    category: String!
    subjectTemplate: String!
    bodyHtmlTemplate: String!
    isShared: Boolean!
    deletedAt: DateTime
    deletedById: UUID
    createdAt: DateTime!
    updatedAt: DateTime!
  }

  input CreateEmailTemplateInput {
    name: String!
    category: String
    subjectTemplate: String!
    bodyHtmlTemplate: String!
    isShared: Boolean
  }

  input UpdateEmailTemplateInput {
    name: String
    category: String
    subjectTemplate: String
    bodyHtmlTemplate: String
    isShared: Boolean
  }

  input PreviewRenderedTemplateInput {
    templateId: UUID
    subjectTemplate: String
    bodyHtmlTemplate: String
    entityType: AiSummaryEntityType
    entityId: UUID
    quotationId: UUID
    sampleVariables: JSONObject
  }

  type RenderedTemplatePreview {
    subject: String!
    bodyHtml: String!
    bodyText: String!
    variablesUsed: JSONObject!
  }

  input TrackedLinkInput {
    url: String!
    label: String
  }

  type EmailMessageSummary {
    id: UUID!
    toEmail: String!
    subject: String!
    openCount: Int!
    clickCount: Int!
    firstOpenedAt: DateTime
    lastOpenedAt: DateTime
    firstClickedAt: DateTime
    sentAt: DateTime!
    templateId: UUID
    quotationId: UUID
    dealId: UUID
    contactId: UUID
    leadId: UUID
  }

  extend input SendSalesEmailInput {
    templateId: UUID
    quotationId: UUID
    includeQuotationLink: Boolean
    trackedLinks: [TrackedLinkInput!]
    trackOpens: Boolean
  }

  extend type SendSalesEmailResult {
    emailMessageId: UUID
    trackingToken: String
    trackedLinksCount: Int!
    deliveryError: String
  }

  extend type Activity {
    metadataJson: JSONObject
  }

  enum CompanyLifecycleStatus {
    PROSPECT
    ACTIVE_CUSTOMER
    CHURNED
    INACTIVE
  }

  extend type Company {
    lifecycleStatus: CompanyLifecycleStatus!
    contractStartDate: Date
    contractEndDate: Date
    expectedRenewalAmount: Decimal
    renewalAlertTierSent: String
  }

  extend type Deal {
    sourceDealId: UUID
  }

  type UpcomingRenewal {
    companyId: UUID!
    companyName: String!
    lifecycleStatus: CompanyLifecycleStatus!
    contractStartDate: Date
    contractEndDate: Date!
    expectedRenewalAmount: Decimal
    renewalAlertTierSent: String
    daysRemaining: Int!
    ownerId: UUID
    version: Int!
  }

  input UpdateCompanyLifecycleInput {
    companyId: UUID!
    version: Int!
    lifecycleStatus: CompanyLifecycleStatus!
    contractStartDate: Date
    contractEndDate: Date
    expectedRenewalAmount: Decimal
  }

  input CreateRenewalDealInput {
    companyId: UUID!
    sourceDealId: UUID
    contactId: UUID
    stageId: UUID
    title: String!
    value: Decimal!
    currency: String
    expectedCloseDate: Date
    ownerId: UUID
    notes: String
  }

  extend type Query {
    emailTemplates(category: String): [EmailTemplate!]!
    emailTemplate(id: UUID!): EmailTemplate
    previewRenderedTemplate(input: PreviewRenderedTemplateInput!): RenderedTemplatePreview!
    emailMessages(
      entityType: AiSummaryEntityType
      entityId: UUID
      limit: Int
    ): [EmailMessageSummary!]!
    upcomingRenewals(withinDays: Int, includeOverdue: Boolean, limit: Int): [UpcomingRenewal!]!
  }

  extend type Mutation {
    createEmailTemplate(input: CreateEmailTemplateInput!): EmailTemplate!
    updateEmailTemplate(id: UUID!, input: UpdateEmailTemplateInput!): EmailTemplate!
    softDeleteEmailTemplate(id: UUID!): SoftDeleteResult!
    updateCompanyLifecycle(input: UpdateCompanyLifecycleInput!): Company!
    createRenewalDeal(input: CreateRenewalDealInput!): Deal!
  }
`;
