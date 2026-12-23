import { withAdvisoryLock, type Pool } from "@bizpilot/database";
import cron, { type ScheduledTask } from "node-cron";
import type { Logger } from "pino";
import type { AppEnv } from "../config/env.js";
import type { AppMetrics } from "../infrastructure/metrics.js";

export interface ScheduledJobDefinition {
  name: string;
  lockKey: string;
  cronExpression: string;
  handler: () => Promise<void>;
}

/**
 * Coordinates `node-cron` workers across `RUN_MODE` (`worker` | `all`) and `CRON_ENABLED`,
 * wrapping every tick inside a pinned-connection PostgreSQL advisory lock and draining
 * active executions cleanly during graceful shutdown.
 */
export class JobScheduler {
  private readonly tasks: ScheduledTask[] = [];
  private readonly activeTicks = new Set<Promise<void>>();
  private stopping = false;

  constructor(
    private readonly deps: {
      env: Pick<AppEnv, "RUN_MODE" | "CRON_ENABLED">;
      pgPool: Pool;
      logger: Logger;
      metrics?: AppMetrics;
      jobs: readonly ScheduledJobDefinition[];
    },
  ) {}

  isEnabled(): boolean {
    const modeAllowsWorkers =
      this.deps.env.RUN_MODE === "worker" || this.deps.env.RUN_MODE === "all";
    return modeAllowsWorkers && this.deps.env.CRON_ENABLED;
  }

  start(): void {
    if (!this.isEnabled()) {
      this.deps.logger.info(
        { runMode: this.deps.env.RUN_MODE, cronEnabled: this.deps.env.CRON_ENABLED },
        "JobScheduler disabled by runtime configuration",
      );
      return;
    }

    for (const job of this.deps.jobs) {
      if (!cron.validate(job.cronExpression)) {
        throw new Error(`Invalid cron expression for job "${job.name}": ${job.cronExpression}`);
      }

      const task = cron.schedule(job.cronExpression, () => {
        if (this.stopping) {
          return;
        }
        const execution = this.runLockedTick(job);
        this.activeTicks.add(execution);
        void execution.finally(() => {
          this.activeTicks.delete(execution);
        });
      });

      this.tasks.push(task);
    }

    this.deps.logger.info({ jobCount: this.tasks.length }, "JobScheduler started");
  }

  private async runLockedTick(job: ScheduledJobDefinition): Promise<void> {
    try {
      const outcome = await withAdvisoryLock(this.deps.pgPool, job.lockKey, job.handler);
      if (!outcome.acquired) {
        this.deps.metrics?.jobExecutionsTotal.labels(job.name, "LOCK_SKIPPED").inc();
        this.deps.logger.debug({ job: job.name }, "Skipped cron tick: advisory lock held");
        return;
      }
      this.deps.metrics?.jobExecutionsTotal.labels(job.name, "SUCCEEDED").inc();
    } catch (error) {
      this.deps.metrics?.jobExecutionsTotal.labels(job.name, "FAILED").inc();
      this.deps.logger.error({ err: error, job: job.name }, "Scheduled job tick failed");
    }
  }

  async stop(): Promise<void> {
    this.stopping = true;
    for (const task of this.tasks) {
      task.stop();
    }
    if (this.activeTicks.size > 0) {
      this.deps.logger.info(
        { activeCount: this.activeTicks.size },
        "Waiting for active cron ticks to release locks",
      );
      await Promise.allSettled(Array.from(this.activeTicks));
    }
  }
}
