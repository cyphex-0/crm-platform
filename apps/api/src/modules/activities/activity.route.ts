import { Permission } from "@bizpilot/shared";
import type { BizPilotPrismaClient } from "@bizpilot/database";
import { Router } from "express";
import { createRequirePermission } from "../../middleware/rbac-guard.js";
import { createActivityController } from "./activity.controller.js";
import type { ActivityService } from "./activity.service.js";

export interface ActivityRouteDependencies {
  prisma: BizPilotPrismaClient;
  activityService: ActivityService;
}

export function createActivityRouter(deps: ActivityRouteDependencies): Router {
  const router = Router();
  const controller = createActivityController(deps.activityService);
  const write = createRequirePermission(deps.prisma, Permission.ACTIVITIES_WRITE);
  const remove = createRequirePermission(deps.prisma, Permission.ACTIVITIES_DELETE);

  router.get("/", write, controller.list);
  router.get("/:id", write, controller.getById);
  router.post("/", write, controller.create);
  router.patch("/:id", write, controller.update);
  router.patch("/:id/complete", write, controller.markComplete);
  router.delete("/:id", remove, controller.softDelete);
  return router;
}
