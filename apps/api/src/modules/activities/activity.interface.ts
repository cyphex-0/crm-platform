import type { ActivityType } from "@bizpilot/shared";

export interface ActivityDto {
  id: string;
  organizationId: string;
  type: ActivityType;
  subject: string;
  body: string | null;
  occurredAt: Date;
  dueAt: Date | null;
  completedAt: Date | null;
  actorId: string;
  leadId: string | null;
  contactId: string | null;
  companyId: string | null;
  dealId: string | null;
  deletedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateActivityInput {
  type: ActivityType;
  subject: string;
  body?: string | null;
  occurredAt?: Date;
  dueAt?: Date | null;
  completedAt?: Date | null;
  leadId?: string | null;
  contactId?: string | null;
  companyId?: string | null;
  dealId?: string | null;
}

export interface UpdateActivityInput {
  type?: ActivityType;
  subject?: string;
  body?: string | null;
  occurredAt?: Date;
  dueAt?: Date | null;
  completedAt?: Date | null;
  leadId?: string | null;
  contactId?: string | null;
  companyId?: string | null;
  dealId?: string | null;
}

export interface ActivityListFilters {
  type?: ActivityType;
  leadId?: string;
  contactId?: string;
  companyId?: string;
  dealId?: string;
  actorId?: string;
}

export interface ActivityPagination {
  page: number;
  pageSize: number;
}

export interface ActivityListResult {
  items: ActivityDto[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface ActivityDeleteResult {
  id: string;
  deletedAt: Date;
}
