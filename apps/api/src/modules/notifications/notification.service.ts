import { NotFoundError, clampPageSize, orgUserRoom } from "@bizpilot/shared";
import { Prisma, type BizPilotPrismaClient, type Notification } from "@bizpilot/database";
import type { RealtimeEventBus } from "../../realtime/event-bus.js";
import type { AuthContext } from "../../types/express.d.js";
import type { DbExecutor } from "../common/request-meta.js";
import type {
  CreateNotificationInput,
  ListNotificationsOptions,
  NotificationCursorPage,
  NotificationDto,
} from "./notification.interface.js";

function toDto(record: Notification): NotificationDto {
  return {
    id: record.id,
    organizationId: record.organizationId,
    recipientId: record.recipientId,
    actorId: record.actorId,
    type: record.type,
    title: record.title,
    body: record.body,
    entityType: record.entityType,
    entityId: record.entityId,
    actionUrl: record.actionUrl,
    isRead: record.isRead,
    readAt: record.readAt,
    metadataJson:
      record.metadataJson &&
      typeof record.metadataJson === "object" &&
      !Array.isArray(record.metadataJson)
        ? (record.metadataJson as Record<string, unknown>)
        : null,
    createdAt: record.createdAt,
  };
}

function encodeCursor(record: Pick<Notification, "createdAt" | "id">): string {
  return `${record.createdAt.toISOString()}|${record.id}`;
}

function decodeCursor(cursor: string): { createdAt: Date; id: string } | null {
  const parts = cursor.split("|");
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    return null;
  }
  const createdAt = new Date(parts[0]);
  if (Number.isNaN(createdAt.getTime())) {
    return null;
  }
  return { createdAt, id: parts[1] };
}

export class NotificationService {
  constructor(
    private readonly prisma: BizPilotPrismaClient,
    private readonly eventBus: RealtimeEventBus,
    private readonly maxPageSize: number,
  ) {}

  async create(tx: DbExecutor, input: CreateNotificationInput): Promise<NotificationDto> {
    const created = await tx.notification.create({
      data: {
        organizationId: input.organizationId,
        recipientId: input.recipientId,
        actorId: input.actorId ?? null,
        type: input.type,
        title: input.title,
        body: input.body,
        entityType: input.entityType ?? null,
        entityId: input.entityId ?? null,
        actionUrl: input.actionUrl ?? null,
        ...(input.metadataJson !== undefined
          ? {
              metadataJson:
                input.metadataJson === null
                  ? Prisma.DbNull
                  : (input.metadataJson as Prisma.InputJsonValue),
            }
          : {}),
      },
    });
    return toDto(created);
  }

  async emitPostCommit(notifications: NotificationDto[]): Promise<void> {
    if (notifications.length === 0) {
      return;
    }

    const recipients = new Map<string, { organizationId: string; recipientId: string }>();
    for (const item of notifications) {
      const room = orgUserRoom(item.organizationId, item.recipientId);
      recipients.set(room, { organizationId: item.organizationId, recipientId: item.recipientId });

      this.eventBus.emitToRoom(room, "notification:new", {
        organizationId: item.organizationId,
        actorId: item.actorId,
        version: 1,
        payload: {
          id: item.id,
          type: item.type,
          title: item.title,
          body: item.body,
          entityType: item.entityType,
          entityId: item.entityId,
          actionUrl: item.actionUrl,
          createdAt: item.createdAt.toISOString(),
        },
      });
    }

    await Promise.all(
      Array.from(recipients.entries()).map(async ([room, target]) => {
        const unreadCount = await this.prisma.notification.count({
          where: {
            organizationId: target.organizationId,
            recipientId: target.recipientId,
            isRead: false,
          },
        });
        this.eventBus.emitToRoom(room, "notification:unread_count", {
          organizationId: target.organizationId,
          actorId: null,
          version: 1,
          payload: { unreadCount },
        });
      }),
    );
  }

  async list(
    actor: AuthContext,
    options: ListNotificationsOptions = {},
  ): Promise<NotificationCursorPage> {
    const limit = clampPageSize(options.limit ?? 20, this.maxPageSize);
    const baseWhere: Prisma.NotificationWhereInput = {
      organizationId: actor.organizationId,
      recipientId: actor.userId,
      ...(options.unreadOnly ? { isRead: false } : {}),
    };

    const decoded = options.cursor ? decodeCursor(options.cursor) : null;
    const cursorWhere: Prisma.NotificationWhereInput = decoded
      ? {
          OR: [
            { createdAt: { lt: decoded.createdAt } },
            { createdAt: decoded.createdAt, id: { lt: decoded.id } },
          ],
        }
      : {};

    const [totalCount, rows] = await Promise.all([
      this.prisma.notification.count({ where: baseWhere }),
      this.prisma.notification.findMany({
        where: { ...baseWhere, ...cursorWhere },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take: limit + 1,
      }),
    ]);

    const hasNextPage = rows.length > limit;
    const pageRows = hasNextPage ? rows.slice(0, limit) : rows;
    const last = pageRows.at(-1);

    return {
      items: pageRows.map(toDto),
      totalCount,
      hasNextPage,
      endCursor: hasNextPage && last ? encodeCursor(last) : null,
    };
  }

  async unreadCount(actor: AuthContext): Promise<number> {
    return this.prisma.notification.count({
      where: {
        organizationId: actor.organizationId,
        recipientId: actor.userId,
        isRead: false,
      },
    });
  }

  async markRead(actor: AuthContext, notificationId: string): Promise<NotificationDto> {
    const existing = await this.prisma.notification.findFirst({
      where: {
        id: notificationId,
        organizationId: actor.organizationId,
        recipientId: actor.userId,
      },
    });
    if (!existing) {
      throw new NotFoundError("Notification not found", { notificationId });
    }

    const updated = existing.isRead
      ? existing
      : await this.prisma.notification.update({
          where: { id: existing.id },
          data: { isRead: true, readAt: new Date() },
        });

    const unreadCount = await this.unreadCount(actor);
    this.eventBus.emitToRoom(
      orgUserRoom(actor.organizationId, actor.userId),
      "notification:unread_count",
      {
        organizationId: actor.organizationId,
        actorId: actor.userId,
        version: 1,
        payload: { unreadCount },
      },
    );

    return toDto(updated);
  }

  async markAllRead(actor: AuthContext): Promise<number> {
    const now = new Date();
    const result = await this.prisma.notification.updateMany({
      where: {
        organizationId: actor.organizationId,
        recipientId: actor.userId,
        isRead: false,
      },
      data: {
        isRead: true,
        readAt: now,
      },
    });

    this.eventBus.emitToRoom(
      orgUserRoom(actor.organizationId, actor.userId),
      "notification:unread_count",
      {
        organizationId: actor.organizationId,
        actorId: actor.userId,
        version: 1,
        payload: { unreadCount: 0 },
      },
    );

    return result.count;
  }
}
