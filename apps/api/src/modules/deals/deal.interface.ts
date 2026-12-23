export type DealStatus = "OPEN" | "WON" | "LOST";

export interface PipelineStageSummaryDto {
  id: string;
  organizationId: string;
  name: string;
  slug: string;
  order: number;
  winProbability: string;
  color: string;
  isInitialQualified: boolean;
  isClosed: boolean;
  isWon: boolean;
  staleDaysOverride: number | null;
  isActive: boolean;
}

export interface DealDto {
  id: string;
  organizationId: string;
  title: string;
  value: string;
  amount: string | null;
  currency: string;
  exchangeRateToBase: string | null;
  baseAmount: string | null;
  status: DealStatus;
  expectedCloseDate: Date | null;
  stageId: string;
  position: string | null;
  stageEnteredAt: Date | null;
  closedAt?: Date | null;
  winLossReasonId?: string | null;
  winLossNote?: string | null;
  lastActivityAt?: Date | null;
  isAtRisk?: boolean;
  atRiskReason?: string | null;
  companyId: string | null;
  contactId: string | null;
  ownerId: string | null;
  version: number;
  deletedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface DealStageHistoryDto {
  id: string;
  organizationId: string;
  dealId: string;
  fromStageId: string | null;
  toStageId: string;
  movedById: string | null;
  durationInPreviousStageSeconds: number | null;
  note: string | null;
  movedAt: Date;
}

export interface CreateDealInput {
  title: string;
  value: string;
  currency?: string;
  status?: DealStatus;
  expectedCloseDate?: Date | null;
  stageId: string;
  companyId?: string | null;
  contactId?: string | null;
  ownerId?: string | null;
}

export interface UpdateDealInput extends Partial<Omit<CreateDealInput, "value">> {
  value?: string;
  version: number;
}

export interface MoveDealStageInput {
  dealId: string;
  toStageId: string;
  beforeDealId?: string | null;
  afterDealId?: string | null;
  expectedVersion: number;
  winLossReasonId?: string | null;
  winLossNote?: string | null;
}

export interface MoveDealStageResult {
  deal: DealDto;
  stageHistory: DealStageHistoryDto | null;
}

export interface DealListFilters {
  status?: DealStatus;
  stageId?: string;
  companyId?: string;
  contactId?: string;
  ownerId?: string;
  isAtRisk?: boolean;
  search?: string;
}

export interface PipelineBoardFilters {
  ownerId?: string | null;
  search?: string | null;
  isAtRisk?: boolean | null;
  status?: DealStatus | null;
  limitPerStage?: number | null;
}

export interface StageDealsPage {
  items: DealDto[];
  totalCount: number;
  hasNextPage: boolean;
  endCursor: string | null;
}

export interface PipelineBoardStageDto {
  stage: PipelineStageSummaryDto;
  dealCount: number;
  totalAmountBase: string;
  weightedAmountBase: string;
  deals: StageDealsPage;
}

export interface PipelineBoardResult {
  defaultCurrency: string;
  stages: PipelineBoardStageDto[];
}

export interface DealPagination {
  page: number;
  pageSize: number;
}

export interface DealListResult {
  items: DealDto[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface DealDeleteResult {
  id: string;
  deletedAt: Date;
  version: number;
}
