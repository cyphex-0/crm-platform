export type DealStatus = "OPEN" | "WON" | "LOST";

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
  companyId: string | null;
  contactId: string | null;
  ownerId: string | null;
  version: number;
  deletedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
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

export interface DealListFilters {
  status?: DealStatus;
  stageId?: string;
  companyId?: string;
  contactId?: string;
  ownerId?: string;
  search?: string;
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
