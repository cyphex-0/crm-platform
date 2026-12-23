import type { BizPilotPrismaClient } from "@bizpilot/database";
import { Router } from "express";
import { createRequireAuth } from "../../middleware/rbac-guard.js";
import { reportsExportQuerySchema } from "./analytics.schema.js";
import type { AnalyticsService } from "./analytics.service.js";

export interface AnalyticsReportRouterDeps {
  prisma: BizPilotPrismaClient;
  analyticsService: AnalyticsService;
}

function sanitizeHeaderFilename(filename: string): string {
  return filename.replace(/[\r\n"\\]/g, "_").slice(0, 180) || "report.pdf";
}

export function createAnalyticsReportRouter(deps: AnalyticsReportRouterDeps): Router {
  const router = Router();
  const requireAuth = createRequireAuth(deps.prisma);

  router.get("/reports/export", requireAuth, async (req, res, next) => {
    try {
      const parsed = reportsExportQuerySchema.parse({
        format: req.query.format,
        dateFrom: req.query.dateFrom || undefined,
        dateTo: req.query.dateTo || undefined,
        ownerId: req.query.ownerId || undefined,
        stageId: req.query.stageId || undefined,
        source: req.query.source || undefined,
      });

      const filter = {
        dateFrom: parsed.dateFrom ?? null,
        dateTo: parsed.dateTo ?? null,
        ownerId: parsed.ownerId ?? null,
        stageId: parsed.stageId ?? null,
        source: parsed.source ?? null,
      };

      if (parsed.format === "csv") {
        await deps.analyticsService.exportCsvStream(req.auth!, filter, res);
        return;
      }

      const { buffer, filename } = await deps.analyticsService.exportPdfBuffer(req.auth!, filter);
      res.setHeader("Content-Type", "application/pdf");
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="${sanitizeHeaderFilename(filename)}"`,
      );
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader("Cache-Control", "private, no-store");
      res.status(200).send(buffer);
    } catch (err) {
      next(err);
    }
  });

  return router;
}
