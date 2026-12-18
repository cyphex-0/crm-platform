import { Permission } from "@bizpilot/shared";
import type { BizPilotPrismaClient } from "@bizpilot/database";
import { Router } from "express";
import { createRequirePermission } from "../../middleware/rbac-guard.js";
import { createCompanyController } from "./company.controller.js";
import type { CompanyService } from "./company.service.js";

export interface CompanyRouteDependencies {
  prisma: BizPilotPrismaClient;
  companyService: CompanyService;
}

export function createCompanyRouter(deps: CompanyRouteDependencies): Router {
  const router = Router();
  const controller = createCompanyController(deps.companyService);
  const read = createRequirePermission(deps.prisma, Permission.COMPANIES_READ);
  const contactRead = createRequirePermission(deps.prisma, Permission.CONTACTS_READ);
  const dealRead = createRequirePermission(deps.prisma, Permission.DEALS_READ);
  const write = createRequirePermission(deps.prisma, Permission.COMPANIES_WRITE);
  const contactWrite = createRequirePermission(deps.prisma, Permission.CONTACTS_WRITE);
  const remove = createRequirePermission(deps.prisma, Permission.COMPANIES_DELETE);
  const dealWrite = createRequirePermission(deps.prisma, Permission.DEALS_WRITE);

  router.get("/", read, controller.list);
  router.get("/:id/contacts", read, contactRead, controller.listContacts);
  router.get("/:id/deals", read, dealRead, controller.listDeals);
  router.get("/:id", read, controller.getById);
  router.post("/", write, controller.create);
  router.patch("/:id", write, controller.update);
  router.put("/:id/contacts/:contactId", write, contactWrite, controller.linkContact);
  router.put("/:id/deals/:dealId", write, dealWrite, controller.linkDeal);
  router.delete("/:id", remove, controller.softDelete);
  return router;
}
