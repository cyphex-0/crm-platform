export interface CompanyDto {
  id: string;
  organizationId: string;
  name: string;
  website: string | null;
  industry: string | null;
  phone: string | null;
  normalizedPhone: string | null;
  address: string | null;
  notes: string | null;
  lifecycleStatus: "PROSPECT" | "ACTIVE_CUSTOMER" | "CHURNED" | "INACTIVE";
  contractStartDate: Date | null;
  contractEndDate: Date | null;
  expectedRenewalAmount: string | null;
  renewalAlertTierSent: string | null;
  ownerId: string | null;
  version: number;
  deletedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateCompanyInput {
  name: string;
  website?: string | null;
  industry?: string | null;
  phone?: string | null;
  address?: string | null;
  notes?: string | null;
  ownerId?: string | null;
}

export interface UpdateCompanyInput extends Partial<CreateCompanyInput> {
  version: number;
}

export interface CompanyListFilters {
  search?: string;
  ownerId?: string;
}

export interface CompanyPagination {
  page: number;
  pageSize: number;
}

export interface CompanyListResult {
  items: CompanyDto[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface CompanyDeleteResult {
  id: string;
  deletedAt: Date;
  version: number;
}

export interface CompanyLinkInput {
  version: number;
}

export interface CompanyRelatedDeal {
  id: string;
  title: string;
  value: string;
  currency: string;
  status: string;
  stageId: string;
  version: number;
}
