import { ForbiddenError } from "@bizpilot/shared";
import { Router, type RequestHandler, type Response } from "express";
import type { WebLeadIngestionService } from "./web-lead-ingestion.service.js";

export interface WebLeadRouterDeps {
  ingestionService: WebLeadIngestionService;
  publicRateLimiter: RequestHandler;
  appAllowedOrigins: string[];
}

function applyPublicCors(
  res: Response,
  origin: string | undefined,
  allowedOrigins: string[],
): boolean {
  if (!origin) return true;
  const normalized = origin.trim().replace(/\/+$/, "");
  if (allowedOrigins.includes("*") || allowedOrigins.includes(normalized)) {
    res.setHeader("Access-Control-Allow-Origin", normalized);
    res.setHeader("Vary", "Origin");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, X-BizPilot-Client");
    return true;
  }
  return false;
}

export function createWebLeadRouter(deps: WebLeadRouterDeps): Router {
  const router = Router();

  const resolveAllowedOrigins = (formAllowed: unknown): string[] => {
    const formOrigins = Array.isArray(formAllowed)
      ? formAllowed.map((entry) => String(entry).trim().replace(/\/+$/, "")).filter(Boolean)
      : [];
    return Array.from(new Set([...deps.appAllowedOrigins, ...formOrigins]));
  };

  router.options("/public/web-to-lead/:publicKey", async (req, res, next) => {
    try {
      const form = await deps.ingestionService.findActiveFormByPublicKey(
        String(req.params.publicKey ?? ""),
      );
      const allowed = applyPublicCors(
        res,
        req.header("origin"),
        resolveAllowedOrigins(form.allowedOriginsJson),
      );
      if (!allowed) {
        next(new ForbiddenError("Origin is not permitted for this form"));
        return;
      }
      res.status(204).end();
    } catch (err) {
      next(err);
    }
  });

  router.options("/public/web-to-lead/:publicKey/schema", async (req, res, next) => {
    try {
      const form = await deps.ingestionService.findActiveFormByPublicKey(
        String(req.params.publicKey ?? ""),
      );
      const allowed = applyPublicCors(
        res,
        req.header("origin"),
        resolveAllowedOrigins(form.allowedOriginsJson),
      );
      if (!allowed) {
        next(new ForbiddenError("Origin is not permitted for this form"));
        return;
      }
      res.status(204).end();
    } catch (err) {
      next(err);
    }
  });

  router.get(
    "/public/web-to-lead/:publicKey/schema",
    deps.publicRateLimiter,
    async (req, res, next) => {
      try {
        const publicKey = String(req.params.publicKey ?? "");
        const form = await deps.ingestionService.findActiveFormByPublicKey(publicKey);
        const allowed = applyPublicCors(
          res,
          req.header("origin"),
          resolveAllowedOrigins(form.allowedOriginsJson),
        );
        if (!allowed) {
          next(new ForbiddenError("Origin is not permitted for this form"));
          return;
        }
        const schema = await deps.ingestionService.getPublicFormSchema(publicKey);
        res.status(200).json(schema);
      } catch (err) {
        next(err);
      }
    },
  );

  router.post(
    "/public/web-to-lead/:publicKey",
    deps.publicRateLimiter,
    async (req, res, next) => {
      try {
        const publicKey = String(req.params.publicKey ?? "");
        const form = await deps.ingestionService.findActiveFormByPublicKey(publicKey);
        const allowed = applyPublicCors(
          res,
          req.header("origin"),
          resolveAllowedOrigins(form.allowedOriginsJson),
        );
        if (!allowed) {
          next(new ForbiddenError("Origin is not permitted for this form"));
          return;
        }
        const payload =
          req.body && typeof req.body === "object" && !Array.isArray(req.body)
            ? (req.body as Record<string, unknown>)
            : {};
        const result = await deps.ingestionService.ingestLead(form, payload, {
          ipAddress: req.ip ?? null,
          userAgent: req.header("user-agent") ?? null,
          requestId: req.requestId,
        });
        res.status(201).json(result);
      } catch (err) {
        next(err);
      }
    },
  );

  router.post(
    "/webhooks/leads/:publicKey",
    deps.publicRateLimiter,
    async (req, res, next) => {
      try {
        const publicKey = String(req.params.publicKey ?? "");
        const form = await deps.ingestionService.findActiveFormByPublicKey(publicKey);
        deps.ingestionService.verifyWebhookRequest({
          form,
          rawBody: req.rawBody,
          timestampHeader: req.header("x-bizpilot-timestamp"),
          signatureHeader: req.header("x-bizpilot-signature"),
        });
        const payload =
          req.body && typeof req.body === "object" && !Array.isArray(req.body)
            ? (req.body as Record<string, unknown>)
            : {};
        const result = await deps.ingestionService.ingestLead(form, payload, {
          ipAddress: req.ip ?? null,
          userAgent: req.header("user-agent") ?? null,
          requestId: req.requestId,
        });
        res.status(201).json(result);
      } catch (err) {
        next(err);
      }
    },
  );

  return router;
}
