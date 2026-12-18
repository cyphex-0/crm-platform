import { Permission } from "@bizpilot/shared";
import type { BizPilotPrismaClient } from "@bizpilot/database";
import { Router } from "express";
import { createRequirePermission } from "../../middleware/rbac-guard.js";
import { createContactController } from "./contact.controller.js";
import type { ContactService } from "./contact.service.js";

export interface ContactRouteDependencies {
  prisma: BizPilotPrismaClient;
  contactService: ContactService;
}

export function createContactRouter(deps: ContactRouteDependencies): Router {
  const router = Router();
  const controller = createContactController(deps.contactService);
  const read = createRequirePermission(deps.prisma, Permission.CONTACTS_READ);
  const write = createRequirePermission(deps.prisma, Permission.CONTACTS_WRITE);
  const remove = createRequirePermission(deps.prisma, Permission.CONTACTS_DELETE);

  router.get("/", read, controller.list);
  router.get("/:id", read, controller.getById);
  router.post("/", write, controller.create);
  router.patch("/:id", write, controller.update);
  router.put("/:id/company", write, controller.linkToCompany);
  router.delete("/:id", remove, controller.softDelete);
  return router;
}
