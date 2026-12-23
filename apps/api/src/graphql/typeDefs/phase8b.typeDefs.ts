export const phase8bTypeDefs = /* GraphQL */ `
  input SalesAnalyticsFilterInput {
    dateFrom: String
    dateTo: String
    ownerId: UUID
    stageId: UUID
    source: LeadSource
  }

  type AnalyticsKpis {
    defaultCurrency: String!
    timezone: String!
    dateFrom: String!
    dateTo: String!
    openDealsCount: Int!
    wonDealsCount: Int!
    lostDealsCount: Int!
    excludedUnconvertedCount: Int!
    openPipelineBase: Decimal!
    weightedForecastBase: Decimal!
    wonRevenueBase: Decimal!
    winRatePercent: Decimal!
    avgDealSizeBase: Decimal!
  }

  type WeightedForecastByStage {
    stageId: UUID!
    stageName: String!
    color: String!
    order: Int!
    winProbability: Decimal!
    dealCount: Int!
    nominalAmountBase: Decimal!
    weightedAmountBase: Decimal!
  }

  type WeightedForecastByMonth {
    monthKey: String!
    dealCount: Int!
    nominalAmountBase: Decimal!
    weightedAmountBase: Decimal!
  }

  type FunnelConversion {
    stageId: UUID!
    stageName: String!
    color: String!
    order: Int!
    enteredDealCount: Int!
    nextStageId: UUID
    nextStageName: String
    progressedDealCount: Int!
    conversionRatePercent: Decimal!
  }

  type CycleVelocity {
    sampleSize: Int!
    meanDays: Decimal!
    medianDays: Decimal!
  }

  type WinLossBreakdown {
    reasonType: String!
    reasonLabel: String!
    dealCount: Int!
    totalAmountBase: Decimal!
    sharePercent: Decimal!
  }

  type LeadSourceRoi {
    source: String!
    leadsCount: Int!
    convertedLeadsCount: Int!
    wonDealsCount: Int!
    conversionRatePercent: Decimal!
    pipelineAmountBase: Decimal!
    wonRevenueBase: Decimal!
  }

  type SalesAnalyticsDashboard {
    kpis: AnalyticsKpis!
    weightedForecastByStage: [WeightedForecastByStage!]!
    weightedForecastByMonth: [WeightedForecastByMonth!]!
    funnelConversions: [FunnelConversion!]!
    cycleVelocity: CycleVelocity!
    winLossBreakdown: [WinLossBreakdown!]!
    leadSourceRoi: [LeadSourceRoi!]!
  }

  extend type Query {
    salesAnalyticsDashboard(filter: SalesAnalyticsFilterInput): SalesAnalyticsDashboard!
  }
`;
