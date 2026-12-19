import { Permission } from "@bizpilot/shared";
import type { BizPilotPrismaClient } from "@bizpilot/database";
import { Router } from "express";
import { createRequirePermission } from "../../middleware/rbac-guard.js";
import type { StorageProvider } from "../../infrastructure/storage/storage.interface.js";
import type { AuditLogService } from "../audit-recycle/audit-log.service.js";
import { createLeadCsvController } from "./lead-csv.controller.js";
import { createLeadController } from "./lead.controller.js";
import type { LeadService } from "./lead.service.js";

export interface LeadRouteDependencies {
  prisma: BizPilotPrismaClient;
  leadService: LeadService;
  storageProvider: StorageProvider;
  auditLogService: AuditLogService;
  maxCsvImportBytes: number;
  maxCsvImportRows: number;
}

export function createLeadRouter(deps: LeadRouteDependencies): Router {
  const router = Router();
  const controller = createLeadController(deps.leadService);
  const csvController = createLeadCsvController(
    deps.prisma,
    deps.leadService,
    deps.storageProvider,
    deps.auditLogService,
    {
      maxBytes: deps.maxCsvImportBytes,
      maxRows: deps.maxCsvImportRows,
    },
  );

  const requireRead = createRequirePermission(deps.prisma, Permission.LEADS_READ);
  const requireWrite = createRequirePermission(deps.prisma, Permission.LEADS_WRITE);
  const requireImport = createRequirePermission(deps.prisma, Permission.LEADS_IMPORT);
  const requireExport = createRequirePermission(deps.prisma, Permission.LEADS_EXPORT);
  const requireDelete = createRequirePermission(deps.prisma, Permission.LEADS_DELETE);
  const requireConvert = createRequirePermission(deps.prisma, Permission.LEADS_CONVERT);
  const requireDealWrite = createRequirePermission(deps.prisma, Permission.DEALS_WRITE);

  router.get("/import/config", requireImport, csvController.importConfig);
  router.post(
    "/import/inspect",
    requireImport,
    requireWrite,
    csvController.uploadMiddleware,
    csvController.inspectCsv,
  );
  router.post("/import/parse", requireImport, requireWrite, csvController.parseStoredCsv);
  router.post("/import/:jobId/commit", requireImport, requireWrite, csvController.commitCsv);
  router.get("/import/:jobId/errors", requireImport, requireRead, csvController.importErrors);
  router.post(
    "/import",
    requireImport,
    requireWrite,
    csvController.uploadMiddleware,
    csvController.importCsv,
  );
  router.get("/export", requireExport, csvController.exportCsv);

  router.get("/", requireRead, controller.list);
  router.get("/:id", requireRead, controller.getById);
  router.post("/dedup-check", requireRead, controller.checkDedup);
  router.post("/", requireWrite, controller.create);
  router.post("/:id/convert", requireConvert, requireDealWrite, controller.convert);
  router.patch("/:id", requireWrite, controller.update);
  router.delete("/:id", requireDelete, controller.softDelete);

  return router;
}
