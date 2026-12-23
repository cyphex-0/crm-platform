import { Router, type RequestHandler } from "express";
import type { Logger } from "pino";
import { TRACKING_PIXEL_GIF, type EmailTrackingService } from "./email-tracking.service.js";

export interface EmailTrackingRouterDeps {
  trackingService: EmailTrackingService;
  rateLimiter: RequestHandler;
  logger: Logger;
}

export function createEmailTrackingRouter(deps: EmailTrackingRouterDeps): Router {
  const router = Router();

  router.use(deps.rateLimiter);

  /**
   * 1x1 transparent GIF open pixel endpoint. Always returns a valid 43-byte GIF89a with
   * strict `Cache-Control: no-store` headers and fails fast on malformed tokens.
   */
  router.get("/open/:tokenFile", async (req, res) => {
    const rawParam = String(req.params.tokenFile ?? "");
    const token = rawParam.endsWith(".gif") ? rawParam.slice(0, -4) : rawParam;

    res.setHeader("Content-Type", "image/gif");
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
    res.setHeader("Pragma", "no-cache");
    res.setHeader("Expires", "0");
    res.setHeader("X-Content-Type-Options", "nosniff");

    try {
      await deps.trackingService.recordOpen(token, {
        ipAddress: req.ip ?? null,
        userAgent: req.header("user-agent") ?? null,
      });
    } catch (error) {
      deps.logger.warn({ err: error }, "Email open tracking recording failed");
    }

    res.status(200).send(TRACKING_PIXEL_GIF);
  });

  /**
   * Click tracking endpoint. Redirects (`302`) strictly to the verified `TrackedLink.destinationUrl`
   * stored in PostgreSQL. Unknown, malformed, or tampered tokens return `404` (zero open redirects).
   */
  router.get("/click/:token", async (req, res) => {
    const token = String(req.params.token ?? "");
    try {
      const destinationUrl = await deps.trackingService.recordClick(token, {
        ipAddress: req.ip ?? null,
        userAgent: req.header("user-agent") ?? null,
      });
      if (!destinationUrl) {
        res.status(404).json({ error: "Tracked link not found" });
        return;
      }
      res.setHeader("Cache-Control", "no-store");
      res.redirect(302, destinationUrl);
    } catch (error) {
      deps.logger.warn({ err: error }, "Email click tracking failed");
      res.status(404).json({ error: "Tracked link not found" });
    }
  });

  return router;
}
