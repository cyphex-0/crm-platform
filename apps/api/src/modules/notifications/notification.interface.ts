import type { NotificationType } from "@bizpilot/database";

export interface NotificationDto {
  id: string;
  organizationId: string;
  recipientId: string;
  actorId: string | null;
  type: NotificationType;
  title: string;
  body: string;
  entityType: string | null;
  entityId: string | null;
  actionUrl: string | null;
  isRead: boolean;
  readAt: Date | null;
  metadataJson: Record<string, unknown> | null;
  createdAt: Date;
}

export interface CreateNotificationInput {
  organizationId: string;
  recipientId: string;
  actorId?: string | null;
  type: NotificationType;
  title: string;
  body: string;
  entityType?: string | null;
  entityId?: string | null;
  actionUrl?: string | null;
  metadataJson?: Record<string, unknown> | null;
}

export interface NotificationCursorPage {
  items: NotificationDto[];
  totalCount: number;
  hasNextPage: boolean;
  endCursor: string | null;
}

export interface ListNotificationsOptions {
  unreadOnly?: boolean;
  cursor?: string | null;
  limit?: number;
}
