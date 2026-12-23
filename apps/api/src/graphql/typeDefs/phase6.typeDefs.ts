export const phase6TypeDefs = /* GraphQL */ `
  enum QuotationStatus {
    DRAFT
    SENT
    VIEWED
    ACCEPTED
    REJECTED
    EXPIRED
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
    catalogItems(filter: CatalogItemFilterInput, pagination: OffsetPaginationInput): CatalogItemPage!
    quotationsByDeal(dealId: UUID!): [Quotation!]!
    quotation(id: UUID!): Quotation!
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
  }
`;
