import { orgUserRoom } from "@bizpilot/shared";
import type { BizPilotPrismaClient } from "@bizpilot/database";
import type { Logger } from "pino";
import type { EmailOutboxService } from "../infrastructure/email/outbox.service.js";
import type { NotificationDto } from "../modules/notifications/notification.interface.js";
import type { NotificationService } from "../modules/notifications/notification.service.js";

function escapeHtml(raw: string): string {
  return raw
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export interface TaskReminderSweepResult {
  remindersSent: number;
  overdueAlertsSent: number;
}

export async function runTaskReminderSweep(deps: {
  prisma: BizPilotPrismaClient;
  notificationService: NotificationService;
  outboxService: EmailOutboxService;
  webPublicUrl: string;
  logger: Logger;
}): Promise<TaskReminderSweepResult> {
  const startedAt = new Date();
  let remindersSent = 0;
  let overdueAlertsSent = 0;

  try {
    const now = new Date();
    const pendingTasks = await deps.prisma.task.findMany({
      where: {
        deletedAt: null,
        status: { in: ["PENDING", "IN_PROGRESS"] },
        OR: [{ reminderSentAt: null }, { overdueAlertSentAt: null }],
      },
      include: {
        assignee: {
          select: { id: true, email: true, fullName: true, status: true },
        },
        organization: {
          select: {
            id: true,
            name: true,
            settings: { select: { taskReminderLeadMinutes: true } },
          },
        },
      },
      take: 250,
    });

    const notificationsToEmit: NotificationDto[] = [];

    for (const task of pendingTasks) {
      if (task.assignee.status !== "ACTIVE") {
        continue;
      }

      const leadMinutes =
        task.reminderMinutesBefore ?? task.organization.settings?.taskReminderLeadMinutes ?? 15;
      const reminderThreshold = new Date(task.dueAt.getTime() - leadMinutes * 60_000);
      const isOverdue = task.dueAt.getTime() < now.getTime();
      const isWithinReminderWindow = !isOverdue && now.getTime() >= reminderThreshold.getTime();

      if (isWithinReminderWindow && task.reminderSentAt === null) {
        const notif = await deps.prisma.$transaction(async (tx) => {
          const stamped = await tx.task.updateMany({
            where: {
              id: task.id,
              deletedAt: null,
              reminderSentAt: null,
              status: { in: ["PENDING", "IN_PROGRESS"] },
            },
            data: { reminderSentAt: now },
          });
          if (stamped.count !== 1) return null;

          const createdNotif = await deps.notificationService.create(tx, {
            organizationId: task.organizationId,
            recipientId: task.assigneeId,
            actorId: null,
            type: "TASK_REMINDER",
            title: `Upcoming task: ${task.title}`,
            body: `Due at ${task.dueAt.toISOString()}`,
            entityType: "TASK",
            entityId: task.id,
            actionUrl: "/tasks",
          });

          const safeTitle = escapeHtml(task.title);
          const taskUrl = `${deps.webPublicUrl}/tasks`;
          await deps.outboxService.enqueue(tx, {
            organizationId: task.organizationId,
            toEmail: task.assignee.email,
            subject: `Task Reminder: ${task.title}`,
            htmlBody: `<p>Hi ${escapeHtml(task.assignee.fullName)},</p><p>Your task <strong>${safeTitle}</strong> is due soon (${task.dueAt.toISOString()}).</p><p><a href="${escapeHtml(taskUrl)}">Open Tasks</a></p>`,
            textBody: `Hi ${task.assignee.fullName},\n\nYour task "${task.title}" is due soon (${task.dueAt.toISOString()}).\nOpen Tasks: ${taskUrl}`,
            relatedEntityType: "TASK",
            relatedEntityId: task.id,
          });

          return createdNotif;
        });

        if (notif) {
          notificationsToEmit.push(notif);
          remindersSent += 1;
        }
      }

      if (isOverdue && task.overdueAlertSentAt === null) {
        const notif = await deps.prisma.$transaction(async (tx) => {
          const stamped = await tx.task.updateMany({
            where: {
              id: task.id,
              deletedAt: null,
              overdueAlertSentAt: null,
              status: { in: ["PENDING", "IN_PROGRESS"] },
            },
            data: { overdueAlertSentAt: now },
          });
          if (stamped.count !== 1) return null;

          const createdNotif = await deps.notificationService.create(tx, {
            organizationId: task.organizationId,
            recipientId: task.assigneeId,
            actorId: null,
            type: "TASK_OVERDUE",
            title: `Overdue task: ${task.title}`,
            body: `Was due at ${task.dueAt.toISOString()}`,
            entityType: "TASK",
            entityId: task.id,
            actionUrl: "/tasks",
          });

          const safeTitle = escapeHtml(task.title);
          const taskUrl = `${deps.webPublicUrl}/tasks`;
          await deps.outboxService.enqueue(tx, {
            organizationId: task.organizationId,
            toEmail: task.assignee.email,
            subject: `Overdue Task: ${task.title}`,
            htmlBody: `<p>Hi ${escapeHtml(task.assignee.fullName)},</p><p>Your task <strong>${safeTitle}</strong> is overdue (due ${task.dueAt.toISOString()}).</p><p><a href="${escapeHtml(taskUrl)}">Open Tasks</a></p>`,
            textBody: `Hi ${task.assignee.fullName},\n\nYour task "${task.title}" is overdue (due ${task.dueAt.toISOString()}).\nOpen Tasks: ${taskUrl}`,
            relatedEntityType: "TASK",
            relatedEntityId: task.id,
          });

          return createdNotif;
        });

        if (notif) {
          notificationsToEmit.push(notif);
          overdueAlertsSent += 1;
        }
      }
    }

    if (notificationsToEmit.length > 0) {
      await deps.notificationService.emitPostCommit(notificationsToEmit);
      void orgUserRoom;
    }

    const finishedAt = new Date();
    await deps.prisma.jobExecutionLog.create({
      data: {
        jobName: "task-reminders",
        status: "SUCCEEDED",
        startedAt,
        finishedAt,
        durationMs: finishedAt.getTime() - startedAt.getTime(),
        processedCount: remindersSent + overdueAlertsSent,
        metadataJson: { remindersSent, overdueAlertsSent },
      },
    });

    return { remindersSent, overdueAlertsSent };
  } catch (error) {
    const finishedAt = new Date();
    const message = error instanceof Error ? error.message : String(error);
    deps.logger.error({ err: error }, "Task reminder sweep failed");
    await deps.prisma.jobExecutionLog
      .create({
        data: {
          jobName: "task-reminders",
          status: "FAILED",
          startedAt,
          finishedAt,
          durationMs: finishedAt.getTime() - startedAt.getTime(),
          processedCount: remindersSent + overdueAlertsSent,
          errorMessage: message.slice(0, 2000),
        },
      })
      .catch(() => undefined);
    throw error;
  }
}
