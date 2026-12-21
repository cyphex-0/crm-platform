import { timingSafeEqual } from "node:crypto";
import { UnauthorizedError } from "@bizpilot/shared";
import { Router, type Request, type Response } from "express";
import type { AppEnv } from "../config/env.js";
import type { AppMetrics } from "../infrastructure/metrics.js";
import { checkRedisReadiness, type RedisClient } from "../infrastructure/redis.js";

export interface HealthRoutesDeps {
  env: Pick<AppEnv, "REDIS_REQUIRED" | "REDIS_URL" | "METRICS_BEARER_TOKEN">;
  checkPostgres: () => Promise<void>;
  redis: RedisClient | null;
  metrics: AppMetrics;
}

function constantTimeTokenMatch(provided: string, expected: string): boolean {
  const providedBuf = Buffer.from(provided, "utf8");
  const expectedBuf = Buffer.from(expected, "utf8");
  if (providedBuf.length !== expectedBuf.length) {
    return false;
  }
  return timingSafeEqual(providedBuf, expectedBuf);
}

export function createHealthRouter(deps: HealthRoutesDeps): Router {
  const router = Router();

  router
    .route("/health/live")
    .get((_req: Request, res: Response) => {
      res.setHeader("Cache-Control", "no-store");
      res.status(200).json({
        status: "ok",
        service: "bizpilot-api",
        uptimeSeconds: Math.floor(process.uptime()),
        timestamp: new Date().toISOString(),
      });
    })
    .head((_req: Request, res: Response) => {
      res.setHeader("Cache-Control", "no-store");
      res.status(200).end();
    });

  router.get("/health/ready", async (_req: Request, res: Response) => {
    res.setHeader("Cache-Control", "no-store");
    let postgresStatus: "healthy" | "unhealthy" = "healthy";
    try {
      await deps.checkPostgres();
    } catch {
      postgresStatus = "unhealthy";
    }

    const redisResult = await checkRedisReadiness(deps.redis, deps.env);
    const redisLabel = redisResult.status === "disabled" ? redisResult.detail : redisResult.status;

    const isReady =
      postgresStatus === "healthy" &&
      (redisResult.status === "healthy" || redisResult.status === "disabled");

    res.status(isReady ? 200 : 503).json({
      status: isReady ? "ready" : "not_ready",
      checks: {
        postgres: postgresStatus,
        redis: redisLabel,
      },
      timestamp: new Date().toISOString(),
    });
  });

  router.get("/metrics", async (req: Request, res: Response, next) => {
    const authHeader = req.header("authorization");
    const token =
      authHeader && authHeader.startsWith("Bearer ")
        ? authHeader.slice("Bearer ".length).trim()
        : "";

    if (!token || !constantTimeTokenMatch(token, deps.env.METRICS_BEARER_TOKEN)) {
      next(new UnauthorizedError("Valid metrics bearer token is required"));
      return;
    }

    res.setHeader("Content-Type", deps.metrics.registry.contentType);
    res.status(200).send(await deps.metrics.registry.metrics());
  });

  return router;
}
