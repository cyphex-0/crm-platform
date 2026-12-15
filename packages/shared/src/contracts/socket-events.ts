import type { NotificationType } from "./enums.js";

export interface SocketEventEnvelope<TPayload> {
  eventId: string;
  organizationId: string;
  actorId: string | null;
  version: number;
  occurredAt: string;
  payload: TPayload;
}

export interface DealMovedPayload {
  dealId: string;
  fromStageId: string;
  toStageId: string;
  position: string;
  version: number;
}

export interface DealUpdatedPayload {
  dealId: string;
  stageId: string;
  version: number;
}

export interface DealRiskUpdatedPayload {
  dealId: string;
  isAtRisk: boolean;
  atRiskReason: string | null;
}

export interface DealPresenceParticipant {
  userId: string;
  fullName: string;
  avatarUrl: string | null;
}

export interface DealPresenceSyncPayload {
  dealId: string;
  viewers: DealPresenceParticipant[];
}

export interface NotificationNewPayload {
  id: string;
  type: NotificationType;
  title: string;
  body: string;
  entityType: string | null;
  entityId: string | null;
  actionUrl: string | null;
  createdAt: string;
}

export interface NotificationUnreadCountPayload {
  unreadCount: number;
}

export interface QuotaUpdatedPayload {
  organizationId: string;
  userId: string | null;
  periodStart: string;
}

export interface ServerToClientEvents {
  "deal:created": (event: SocketEventEnvelope<DealUpdatedPayload>) => void;
  "deal:moved": (event: SocketEventEnvelope<DealMovedPayload>) => void;
  "deal:updated": (event: SocketEventEnvelope<DealUpdatedPayload>) => void;
  "deal:deleted": (event: SocketEventEnvelope<{ dealId: string }>) => void;
  "deal:risk_updated": (event: SocketEventEnvelope<DealRiskUpdatedPayload>) => void;
  "deal:presence_sync": (event: SocketEventEnvelope<DealPresenceSyncPayload>) => void;
  "notification:new": (event: SocketEventEnvelope<NotificationNewPayload>) => void;
  "notification:unread_count": (event: SocketEventEnvelope<NotificationUnreadCountPayload>) => void;
  "quota:updated": (event: SocketEventEnvelope<QuotaUpdatedPayload>) => void;
}

export interface ClientToServerEvents {
  "deal:join": (payload: { dealId: string }) => void;
  "deal:leave": (payload: { dealId: string }) => void;
  "auth:refresh": (payload: { accessToken: string }) => void;
}

export function orgPipelineRoom(organizationId: string): string {
  return `org:${organizationId}:pipeline`;
}

export function orgUserRoom(organizationId: string, userId: string): string {
  return `org:${organizationId}:user:${userId}`;
}

export function orgDealRoom(organizationId: string, dealId: string): string {
  return `org:${organizationId}:deal:${dealId}`;
}
