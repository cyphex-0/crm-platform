import { Prisma, type BizPilotPrismaClient, type EmailOutbox } from "@bizpilot/database";
import type { Logger } from "pino";
import type { DbExecutor } from "../../modules/common/request-meta.js";
import type { EmailProviderAdapter } from "./email.interface.js";

export interface EnqueueEmailInput {
  organizationId: string;
  toEmail: string;
  subject: string;
  htmlBody: string;
  textBody: string;
  replyTo?: string | null;
  headersJson?: Record<string, string> | null;
  relatedEntityType?: string | null;
  relatedEntityId?: string | null;
  emailMessageId?: string | null;
  maxAttempts?: number;
}

export interface OutboxBatchResult {
  processed: number;
  sent: number;
  retried: number;
  deadLettered: number;
}

export interface OutboxDeliverItemResult {
  outboxId: string;
  status: "SENT" | "PENDING" | "DEAD_LETTER" | "SKIPPED";
  providerMessageId?: string;
  sentAt?: Date;
  errorMessage?: string;
}

const DEFAULT_PROCESSING_LEASE_MS = 5 * 60_000;

export class EmailOutboxService {
  constructor(
    private readonly prisma: BizPilotPrismaClient,
    private readonly emailProvider: EmailProviderAdapter,
    private readonly logger: Logger,
    private readonly fromName: string,
    private readonly fromAddress: string,
    private readonly defaultMaxAttempts = 5,
    private readonly defaultBatchSize = 25,
    private readonly processingLeaseMs = DEFAULT_PROCESSING_LEASE_MS,
  ) {}

  async enqueue(tx: DbExecutor, input: EnqueueEmailInput): Promise<EmailOutbox> {
    return tx.emailOutbox.create({
      data: {
        organizationId: input.organizationId,
        toEmail: input.toEmail,
        subject: input.subject,
        htmlBody: input.htmlBody,
        textBody: input.textBody,
        replyTo: input.replyTo ?? null,
        headersJson: input.headersJson
          ? (input.headersJson as Prisma.InputJsonValue)
          : Prisma.DbNull,
        relatedEntityType: input.relatedEntityType ?? null,
        relatedEntityId: input.relatedEntityId ?? null,
        emailMessageId: input.emailMessageId ?? null,
        status: "PENDING",
        attempts: 0,
        maxAttempts: input.maxAttempts ?? this.defaultMaxAttempts,
        nextAttemptAt: new Date(),
      },
    });
  }

  private async deliverClaimedItem(item: EmailOutbox): Promise<OutboxDeliverItemResult> {
    try {
      const headers =
        item.headersJson && typeof item.headersJson === "object" && !Array.isArray(item.headersJson)
          ? (item.headersJson as Record<string, string>)
          : undefined;

      const result = await this.emailProvider.send({
        to: item.toEmail,
        fromName: this.fromName,
        fromAddress: this.fromAddress,
        replyTo: item.replyTo ?? undefined,
        subject: item.subject,
        html: item.htmlBody,
        text: item.textBody,
        headers,
      });

      const sentAt = new Date();
      await this.prisma.emailOutbox.update({
        where: { id: item.id },
        data: {
          status: "SENT",
          sentAt,
          processingStartedAt: null,
          providerMessageId: result.providerMessageId,
          lastError: null,
        },
      });
      if (item.emailMessageId) {
        await this.prisma.emailMessage
          .updateMany({
            where: { id: item.emailMessageId, organizationId: item.organizationId },
            data: { sentAt },
          })
          .catch(() => undefined);
      }
      return {
        outboxId: item.id,
        status: "SENT",
        providerMessageId: result.providerMessageId,
        sentAt,
      };
    } catch (error) {
      const nextAttempts = item.attempts + 1;
      const message = error instanceof Error ? error.message : String(error);
      const exhausted = nextAttempts >= item.maxAttempts;
      const backoffSeconds = Math.pow(2, nextAttempts) * 60;
      const nextAttemptAt = new Date(Date.now() + backoffSeconds * 1000);

      await this.prisma.emailOutbox.update({
        where: { id: item.id },
        data: {
          status: exhausted ? "DEAD_LETTER" : "PENDING",
          attempts: nextAttempts,
          nextAttemptAt,
          processingStartedAt: null,
          lastError: message.slice(0, 2000),
        },
      });

      if (exhausted) {
        this.logger.error(
          { outboxId: item.id, attempts: nextAttempts, err: message },
          "EmailOutbox item moved to DEAD_LETTER",
        );
      } else {
        this.logger.warn(
          { outboxId: item.id, attempts: nextAttempts, nextAttemptAt, err: message },
          "EmailOutbox delivery failed; scheduled retry",
        );
      }

      return {
        outboxId: item.id,
        status: exhausted ? "DEAD_LETTER" : "PENDING",
        errorMessage: message.slice(0, 500),
      };
    }
  }

  /**
   * Atomically claims and dispatches a single pending outbox item immediately after commit.
   * Safe against concurrent cron sweeps via `FOR UPDATE SKIP LOCKED`.
   */
  async deliverById(outboxId: string): Promise<OutboxDeliverItemResult> {
    const claimed = await this.prisma.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<EmailOutbox[]>`
        SELECT *
        FROM "EmailOutbox"
        WHERE "id" = ${outboxId}::uuid
          AND "status" = 'PENDING'::"EmailOutboxStatus"
        FOR UPDATE SKIP LOCKED
      `;
      const row = rows[0];
      if (!row) {
        return null;
      }
      await tx.emailOutbox.update({
        where: { id: row.id },
        data: { status: "PROCESSING", processingStartedAt: new Date() },
      });
      return row;
    });

    if (!claimed) {
      return { outboxId, status: "SKIPPED" };
    }

    return this.deliverClaimedItem(claimed);
  }

  async processBatch(batchSize = this.defaultBatchSize): Promise<OutboxBatchResult> {
    const leaseCutoff = new Date(Date.now() - this.processingLeaseMs);
    const claimed = await this.prisma.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<EmailOutbox[]>`
        SELECT *
        FROM "EmailOutbox"
        WHERE (
          ("status" = 'PENDING'::"EmailOutboxStatus" AND "nextAttemptAt" <= NOW())
          OR (
            "status" = 'PROCESSING'::"EmailOutboxStatus"
            AND ("processingStartedAt" IS NULL OR "processingStartedAt" <= ${leaseCutoff})
          )
        )
        ORDER BY "nextAttemptAt" ASC, "createdAt" ASC
        LIMIT ${batchSize}
        FOR UPDATE SKIP LOCKED
      `;

      if (rows.length > 0) {
        await tx.emailOutbox.updateMany({
          where: { id: { in: rows.map((r) => r.id) } },
          data: { status: "PROCESSING", processingStartedAt: new Date() },
        });
      }

      return rows;
    });

    const summary: OutboxBatchResult = {
      processed: claimed.length,
      sent: 0,
      retried: 0,
      deadLettered: 0,
    };

    for (const item of claimed) {
      const outcome = await this.deliverClaimedItem(item);
      if (outcome.status === "SENT") {
        summary.sent += 1;
      } else if (outcome.status === "DEAD_LETTER") {
        summary.deadLettered += 1;
      } else if (outcome.status === "PENDING") {
        summary.retried += 1;
      }
    }

    return summary;
  }
}
