import type { TaskPriority, TaskStatus, TaskType } from "@bizpilot/database";

export type TaskBucket = "OVERDUE" | "DUE_TODAY" | "UPCOMING" | "COMPLETED";

export interface TaskDto {
  id: string;
  organizationId: string;
  title: string;
  description: string | null;
  type: TaskType;
  priority: TaskPriority;
  status: TaskStatus;
  dueAt: Date;
  reminderMinutesBefore: number | null;
  reminderSentAt: Date | null;
  overdueAlertSentAt: Date | null;
  assigneeId: string;
  createdById: string;
  leadId: string | null;
  contactId: string | null;
  companyId: string | null;
  dealId: string | null;
  completedAt: Date | null;
  version: number;
  deletedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateTaskInput {
  title: string;
  description?: string | null;
  type: TaskType;
  priority?: TaskPriority;
  dueAt: Date;
  reminderMinutesBefore?: number | null;
  assigneeId?: string | null;
  leadId?: string | null;
  contactId?: string | null;
  companyId?: string | null;
  dealId?: string | null;
}

export interface UpdateTaskInput {
  title?: string;
  description?: string | null;
  type?: TaskType;
  priority?: TaskPriority;
  status?: TaskStatus;
  dueAt?: Date;
  reminderMinutesBefore?: number | null;
  assigneeId?: string;
  leadId?: string | null;
  contactId?: string | null;
  companyId?: string | null;
  dealId?: string | null;
  version: number;
}

export interface TaskListFilter {
  bucket?: TaskBucket;
  assigneeId?: string;
  entityType?: "LEAD" | "CONTACT" | "COMPANY" | "DEAL";
  entityId?: string;
  search?: string;
}

export interface TaskListResult {
  items: TaskDto[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface TaskDeleteResult {
  id: string;
  deletedAt: Date;
  version: number;
}
