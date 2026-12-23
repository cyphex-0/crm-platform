import type { Prisma } from "@bizpilot/database";
import type { AuthContext } from "../../types/express.d.js";
import type { NotificationDto } from "../notifications/notification.interface.js";
import type { NotificationService } from "../notifications/notification.service.js";

const MENTION_TOKEN_REGEX =
  /@\[[^\]]{1,160}\]\(([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})\)/g;

/**
 * Extracts unique lowercased user UUIDs from `@[Display Name](uuid)` mention tokens.
 */
export function extractMentionedUserIds(text: string | null | undefined): string[] {
  if (!text) {
    return [];
  }
  const found = new Set<string>();
  MENTION_TOKEN_REGEX.lastIndex = 0;
  let match: RegExpExecArray | null = MENTION_TOKEN_REGEX.exec(text);
  while (match !== null) {
    const uuid = match[1];
    if (uuid) {
      found.add(uuid.toLowerCase());
    }
    match = MENTION_TOKEN_REGEX.exec(text);
  }
  return Array.from(found);
}

/**
 * Strips raw UUIDs from mention tokens for clean human-readable notification previews.
 */
export function formatMentionPreview(text: string, maxLength = 140): string {
  const cleaned = text.replace(/@\[([^\]]{1,160})\]\([0-9a-fA-F-]{36}\)/g, "@$1").trim();
  if (cleaned.length <= maxLength) {
    return cleaned;
  }
  return `${cleaned.slice(0, maxLength - 1).trimEnd()}…`;
}

export interface SyncActivityMentionsParams {
  actor: AuthContext;
  activityId: string;
  dealId: string | null;
  subject: string;
  body: string | null;
  notificationService?: NotificationService;
}

/**
 * Validates every `@[Name](uuid)` token strictly against `ACTIVE` members of the caller's
 * organization, persists new `ActivityMention` rows (`skipDuplicates`), and creates
 * `MENTION` `Notification` rows strictly for newly added non-self mentions.
 */
export async function syncActivityMentions(
  tx: Prisma.TransactionClient,
  params: SyncActivityMentionsParams,
): Promise<NotificationDto[]> {
  const candidateIds = extractMentionedUserIds(params.body);
  if (candidateIds.length === 0) {
    return [];
  }

  const validUsers = await tx.user.findMany({
    where: {
      id: { in: candidateIds },
      organizationId: params.actor.organizationId,
      status: "ACTIVE",
    },
    select: { id: true },
  });

  if (validUsers.length === 0) {
    return [];
  }

  const validUserIds = validUsers.map((u) => u.id);
  const existingMentions = await tx.activityMention.findMany({
    where: {
      activityId: params.activityId,
      organizationId: params.actor.organizationId,
      mentionedUserId: { in: validUserIds },
    },
    select: { mentionedUserId: true },
  });
  const alreadyMentionedSet = new Set(existingMentions.map((m) => m.mentionedUserId));

  const newUserIds = validUserIds.filter((uid) => !alreadyMentionedSet.has(uid));
  if (newUserIds.length === 0) {
    return [];
  }

  await tx.activityMention.createMany({
    data: newUserIds.map((mentionedUserId) => ({
      organizationId: params.actor.organizationId,
      activityId: params.activityId,
      mentionedUserId,
    })),
    skipDuplicates: true,
  });

  if (!params.notificationService) {
    return [];
  }

  const actorRecord = await tx.user.findFirst({
    where: { id: params.actor.userId, organizationId: params.actor.organizationId },
    select: { fullName: true },
  });
  const actorName = actorRecord?.fullName ?? "A teammate";
  const preview = formatMentionPreview(params.body ?? params.subject);
  const actionUrl = params.dealId ? `/deals/${params.dealId}?activity=${params.activityId}` : null;

  const notifications: NotificationDto[] = [];
  for (const recipientId of newUserIds) {
    if (recipientId === params.actor.userId) {
      continue;
    }
    const created = await params.notificationService.create(tx, {
      organizationId: params.actor.organizationId,
      recipientId,
      actorId: params.actor.userId,
      type: "MENTION",
      title: `${actorName} mentioned you`,
      body: preview || params.subject,
      entityType: params.dealId ? "DEAL" : "ACTIVITY",
      entityId: params.dealId ?? params.activityId,
      actionUrl,
      metadataJson: {
        activityId: params.activityId,
        dealId: params.dealId,
      },
    });
    notifications.push(created);
  }

  return notifications;
}
