import type { BizPilotPrismaClient } from "@bizpilot/database";
import { uuidSchema } from "@bizpilot/shared";
import { Router, type RequestHandler } from "express";
import { createRequireAuth } from "../../middleware/rbac-guard.js";
import type { QuotationService } from "./quotation.service.js";

export interface QuotationPdfRouterDeps {
  prisma: BizPilotPrismaClient;
  quotationService: QuotationService;
  publicRateLimiter: RequestHandler;
}

function sanitizeHeaderFilename(filename: string): string {
  return filename.replace(/[\r\n"\\]/g, "_").slice(0, 180) || "quotation.pdf";
}

export function createQuotationPdfRouter(deps: QuotationPdfRouterDeps): Router {
  const router = Router();
  const requireAuth = createRequireAuth(deps.prisma);

  router.get("/quotations/:id/pdf", requireAuth, async (req, res, next) => {
    try {
      const id = uuidSchema.parse(req.params.id);
      const { buffer, filename } = await deps.quotationService.generateAuthenticatedPdf(
        req.auth!,
        id,
      );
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

  router.get(
    "/public/quotations/:shareToken/pdf",
    deps.publicRateLimiter,
    async (req, res, next) => {
      try {
        const shareToken = String(req.params.shareToken ?? "").trim();
        const { buffer, filename } = await deps.quotationService.generatePublicPdf(shareToken);
        res.setHeader("Content-Type", "application/pdf");
        res.setHeader(
          "Content-Disposition",
          `inline; filename="${sanitizeHeaderFilename(filename)}"`,
        );
        res.setHeader("X-Content-Type-Options", "nosniff");
        res.setHeader("Cache-Control", "no-store");
        res.status(200).send(buffer);
      } catch (err) {
        next(err);
      }
    },
  );

  return router;
}
