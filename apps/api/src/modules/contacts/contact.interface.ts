export interface ContactDto {
  id: string;
  organizationId: string;
  firstName: string;
  lastName: string;
  email: string | null;
  normalizedEmail: string | null;
  phone: string | null;
  normalizedPhone: string | null;
  jobTitle: string | null;
  companyId: string | null;
  ownerId: string | null;
  version: number;
  deletedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateContactInput {
  firstName: string;
  lastName: string;
  email?: string | null;
  phone?: string | null;
  jobTitle?: string | null;
  companyId?: string | null;
  ownerId?: string | null;
}

export interface UpdateContactInput extends Partial<CreateContactInput> {
  version: number;
}

export interface ContactListFilters {
  search?: string;
  companyId?: string;
  ownerId?: string;
}

export interface ContactPagination {
  page: number;
  pageSize: number;
}

export interface ContactListResult {
  items: ContactDto[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface ContactDeleteResult {
  id: string;
  deletedAt: Date;
  version: number;
}

export interface ContactCompanyLinkInput {
  companyId: string | null;
  version: number;
}
