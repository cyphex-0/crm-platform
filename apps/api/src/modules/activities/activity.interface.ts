import type { ActivityType } from "@bizpilot/shared";

export type TimelineEntityType = "LEAD" | "CONTACT" | "COMPANY" | "DEAL";

export interface ActivityDto {
  id: string;
  organizationId: string;
  type: ActivityType;
  subject: string;
  outcome: string | null;
  body: string | null;
  occurredAt: Date;
  editedAt: Date | null;
  dueAt: Date | null;
  completedAt: Date | null;
  actorId: string;
  authorId: string | null;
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
  outcome?: string | null;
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
  outcome?: string | null;
  body?: string | null;
  occurredAt?: Date;
  dueAt?: Date | null;
  completedAt?: Date | null;
  leadId?: string | null;
  contactId?: string | null;
  companyId?: string | null;
  dealId?: string | null;
}

export interface UpdateActivityNoteInput {
  subject?: string;
  outcome?: string | null;
  body?: string | null;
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

export interface CursorPageInfo {
  hasNextPage: boolean;
  endCursor: string | null;
}

export interface ActivityTimelineQuery {
  entityType: TimelineEntityType;
  entityId: string;
  types?: ActivityType[];
  cursor?: string | null;
  limit?: number | null;
}

export interface ActivityListResult {
  items: ActivityDto[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
  pageInfo?: CursorPageInfo;
}

export interface ActivityDeleteResult {
  id: string;
  deletedAt: Date;
}
