import type { LeadSource } from "@bizpilot/shared";

export interface AnalyticsFilter {
  dateFrom?: string | null;
  dateTo?: string | null;
  ownerId?: string | null;
  stageId?: string | null;
  source?: LeadSource | null;
}

export interface AnalyticsKpisDto {
  defaultCurrency: string;
  timezone: string;
  dateFrom: string;
  dateTo: string;
  openDealsCount: number;
  wonDealsCount: number;
  lostDealsCount: number;
  excludedUnconvertedCount: number;
  openPipelineBase: string;
  weightedForecastBase: string;
  wonRevenueBase: string;
  winRatePercent: string;
  avgDealSizeBase: string;
}

export interface WeightedForecastByStageDto {
  stageId: string;
  stageName: string;
  color: string;
  order: number;
  winProbability: string;
  dealCount: number;
  nominalAmountBase: string;
  weightedAmountBase: string;
}

export interface WeightedForecastByMonthDto {
  monthKey: string;
  dealCount: number;
  nominalAmountBase: string;
  weightedAmountBase: string;
}

export interface FunnelConversionDto {
  stageId: string;
  stageName: string;
  color: string;
  order: number;
  enteredDealCount: number;
  nextStageId: string | null;
  nextStageName: string | null;
  progressedDealCount: number;
  conversionRatePercent: string;
}

export interface CycleVelocityDto {
  sampleSize: number;
  meanDays: string;
  medianDays: string;
}

export interface WinLossBreakdownDto {
  reasonType: "WON" | "LOST" | "UNSPECIFIED";
  reasonLabel: string;
  dealCount: number;
  totalAmountBase: string;
  sharePercent: string;
}

export interface LeadSourceRoiDto {
  source: string;
  leadsCount: number;
  convertedLeadsCount: number;
  wonDealsCount: number;
  conversionRatePercent: string;
  pipelineAmountBase: string;
  wonRevenueBase: string;
}

export interface SalesAnalyticsDashboardDto {
  kpis: AnalyticsKpisDto;
  weightedForecastByStage: WeightedForecastByStageDto[];
  weightedForecastByMonth: WeightedForecastByMonthDto[];
  funnelConversions: FunnelConversionDto[];
  cycleVelocity: CycleVelocityDto;
  winLossBreakdown: WinLossBreakdownDto[];
  leadSourceRoi: LeadSourceRoiDto[];
}
