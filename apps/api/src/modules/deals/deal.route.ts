import { Permission } from "@bizpilot/shared";
import type { BizPilotPrismaClient } from "@bizpilot/database";
import { Router } from "express";
import { createRequirePermission } from "../../middleware/rbac-guard.js";
import { createDealController } from "./deal.controller.js";
import type { DealService } from "./deal.service.js";

export interface DealRouteDependencies {
  prisma: BizPilotPrismaClient;
  dealService: DealService;
}

export function createDealRouter(deps: DealRouteDependencies): Router {
  const router = Router();
  const controller = createDealController(deps.dealService);
  const read = createRequirePermission(deps.prisma, Permission.DEALS_READ);
  const write = createRequirePermission(deps.prisma, Permission.DEALS_WRITE);
  const remove = createRequirePermission(deps.prisma, Permission.DEALS_DELETE);

  router.get("/", read, controller.list);
  router.get("/:id", read, controller.getById);
  router.post("/", write, controller.create);
  router.patch("/:id", write, controller.update);
  router.delete("/:id", remove, controller.softDelete);
  return router;
}
