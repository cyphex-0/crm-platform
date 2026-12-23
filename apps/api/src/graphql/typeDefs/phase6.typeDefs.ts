export const phase6TypeDefs = /* GraphQL */ `
  enum QuotationStatus {
    DRAFT
    SENT
    VIEWED
    ACCEPTED
    REJECTED
    EXPIRED
  }

  enum DuplicatePolicy {
    ATTACH_NOTE_AND_NOTIFY
    CREATE_NEW_LEAD
  }

  enum WebFormFieldType {
    text
    email
    phone
    textarea
  }

  type WebFormFieldConfig {
    key: String!
    label: String!
    type: WebFormFieldType!
    required: Boolean!
    placeholder: String
    enabled: Boolean!
  }

  input WebFormFieldConfigInput {
    key: String!
    label: String!
    type: WebFormFieldType!
    required: Boolean
    placeholder: String
    enabled: Boolean
  }

  type WebFormStylingConfig {
    heading: String!
    subheading: String!
    buttonLabel: String!
    accentColor: String!
    thankYouMessage: String!
  }

  input WebFormStylingConfigInput {
    heading: String
    subheading: String
    buttonLabel: String
    accentColor: String
    thankYouMessage: String
  }

  type WebLeadForm {
    id: UUID!
    organizationId: UUID!
    name: String!
    publicKey: String!
    webhookSecretPreview: String!
    fieldsSchemaJson: [WebFormFieldConfig!]!
    stylingJson: WebFormStylingConfig!
    allowedOriginsJson: [String!]!
    defaultSource: LeadSource!
    routingRuleId: UUID
    autoAssign: Boolean!
    duplicatePolicy: DuplicatePolicy!
    honeypotFieldName: String!
    isActive: Boolean!
    createdById: UUID!
    createdAt: DateTime!
    updatedAt: DateTime!
  }

  type WebLeadFormWithSecret {
    form: WebLeadForm!
    webhookSecretOnce: String!
  }

  input CreateWebLeadFormInput {
    name: String!
    fieldsSchemaJson: [WebFormFieldConfigInput!]!
    stylingJson: WebFormStylingConfigInput
    allowedOriginsJson: [String!]
    defaultSource: LeadSource
    routingRuleId: UUID
    autoAssign: Boolean
    duplicatePolicy: DuplicatePolicy
    honeypotFieldName: String
    isActive: Boolean
  }

  input UpdateWebLeadFormInput {
    name: String
    fieldsSchemaJson: [WebFormFieldConfigInput!]
    stylingJson: WebFormStylingConfigInput
    allowedOriginsJson: [String!]
    defaultSource: LeadSource
    routingRuleId: UUID
    autoAssign: Boolean
    duplicatePolicy: DuplicatePolicy
    honeypotFieldName: String
    isActive: Boolean
  }

  type CatalogItem {
    id: UUID!
    organizationId: UUID!
    sku: String!
    name: String!
    description: String
    category: String
    unit: String!
    unitPrice: Decimal!
    currency: String!
    defaultTaxRate: Decimal!
    maxDiscountPercent: Decimal!
    isActive: Boolean!
    version: Int!
    deletedAt: DateTime
    createdAt: DateTime!
    updatedAt: DateTime!
  }

  type CatalogItemPage {
    items: [CatalogItem!]!
    totalCount: Int!
    page: Int!
    pageSize: Int!
    totalPages: Int!
  }

  input CatalogItemFilterInput {
    search: String
    category: String
    isActive: Boolean
  }

  input CreateCatalogItemInput {
    sku: String!
    name: String!
    description: String
    category: String
    unit: String!
    unitPrice: Decimal!
    currency: String
    defaultTaxRate: Decimal
    maxDiscountPercent: Decimal
    isActive: Boolean
  }

  input UpdateCatalogItemInput {
    sku: String
    name: String
    description: String
    category: String
    unit: String
    unitPrice: Decimal
    currency: String
    defaultTaxRate: Decimal
    maxDiscountPercent: Decimal
    isActive: Boolean
    version: Int!
  }

  type QuotationLineItem {
    id: UUID!
    quotationId: UUID!
    catalogItemId: UUID
    sortOrder: Int!
    skuSnapshot: String
    nameSnapshot: String!
    descriptionSnapshot: String
    unitSnapshot: String!
    quantity: Decimal!
    unitPrice: Decimal!
    discountPercent: Decimal!
    taxRate: Decimal!
    lineSubtotal: Decimal!
    lineDiscount: Decimal!
    lineTax: Decimal!
    lineTotal: Decimal!
  }

  type Quotation {
    id: UUID!
    organizationId: UUID!
    quoteGroupId: UUID!
    quoteNumber: String!
    version: Int!
    publicShareToken: String
    dealId: UUID!
    deal: Deal
    contactId: UUID
    contact: Contact
    companyId: UUID
    company: Company
    createdById: UUID!
    createdBy: User
    status: QuotationStatus!
    currency: String!
    exchangeRateToBase: Decimal!
    subtotal: Decimal!
    discountTotal: Decimal!
    taxTotal: Decimal!
    grandTotal: Decimal!
    grandTotalBase: Decimal!
    validUntil: Date
    paymentTerms: String
    notes: String
    syncDealAmount: Boolean!
    lineItems: [QuotationLineItem!]!
    deletedAt: DateTime
    createdAt: DateTime!
    updatedAt: DateTime!
  }

  input QuotationLineItemInput {
    catalogItemId: UUID
    sku: String
    name: String
    description: String
    unit: String
    quantity: Decimal!
    unitPrice: Decimal
    discountPercent: Decimal
    taxRate: Decimal
  }

  input CreateQuotationInput {
    dealId: UUID!
    contactId: UUID
    companyId: UUID
    currency: String
    validUntil: Date
    paymentTerms: String
    notes: String
    syncDealAmount: Boolean
    overrideReason: String
    lineItems: [QuotationLineItemInput!]!
  }

  input ReviseQuotationInput {
    sourceQuotationId: UUID!
    currency: String
    validUntil: Date
    paymentTerms: String
    notes: String
    syncDealAmount: Boolean
    overrideReason: String
    lineItems: [QuotationLineItemInput!]!
  }

  extend type Query {
    catalogItems(
      filter: CatalogItemFilterInput
      pagination: OffsetPaginationInput
    ): CatalogItemPage!
    quotationsByDeal(dealId: UUID!): [Quotation!]!
    quotation(id: UUID!): Quotation!
    webLeadForms: [WebLeadForm!]!
    webLeadForm(id: UUID!): WebLeadForm!
  }

  extend type Mutation {
    createCatalogItem(input: CreateCatalogItemInput!): CatalogItem!
    updateCatalogItem(id: UUID!, input: UpdateCatalogItemInput!): CatalogItem!
    softDeleteCatalogItem(id: UUID!, version: Int!): SoftDeleteResult!

    createQuotation(input: CreateQuotationInput!): Quotation!
    reviseQuotation(input: ReviseQuotationInput!): Quotation!
    updateQuotationStatus(id: UUID!, status: QuotationStatus!): Quotation!
    generateQuotationShareToken(id: UUID!): Quotation!
    softDeleteQuotation(id: UUID!): SoftDeleteResult!

    createWebLeadForm(input: CreateWebLeadFormInput!): WebLeadFormWithSecret!
    updateWebLeadForm(id: UUID!, input: UpdateWebLeadFormInput!): WebLeadForm!
    rotateWebLeadFormSecret(id: UUID!): WebLeadFormWithSecret!
    deleteWebLeadForm(id: UUID!): Boolean!
  }
`;
