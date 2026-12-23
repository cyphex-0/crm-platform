import type { QuotaPeriodType, QuotaScope } from "@bizpilot/database";

export interface SalesQuotaDto {
  id: string;
  organizationId: string;
  userId: string | null;
  scope: QuotaScope;
  periodType: QuotaPeriodType;
  periodStart: Date;
  periodEnd: Date;
  targetAmount: string;
  currency: string;
  createdById: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface QuotaProgressDto {
  quota: SalesQuotaDto;
  achievedAmountBase: string;
  targetAmountBase: string;
  remainingGapBase: string;
  attainmentPercent: string;
  expectedPacePercent: string;
  wonDealsCount: number;
}

export interface UpsertSalesQuotaInput {
  userId?: string | null;
  scope: QuotaScope;
  periodType: QuotaPeriodType;
  periodStart: Date;
  periodEnd: Date;
  targetAmount: string;
  currency?: string;
}
