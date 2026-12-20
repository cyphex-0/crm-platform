import type { BizPilotPrismaClient } from "@bizpilot/database";
import { Router } from "express";
import { createRequireAuth } from "../../middleware/rbac-guard.js";
import { createAttachmentController } from "./attachment.controller.js";
import type { AttachmentService } from "./attachment.service.js";

export interface AttachmentRouterDeps {
  prisma: BizPilotPrismaClient;
  attachmentService: AttachmentService;
  maxAttachmentBytes: number;
}

export function createAttachmentRouter(deps: AttachmentRouterDeps): Router {
  const router = Router();
  const requireAuthLive = createRequireAuth(deps.prisma);
  const controller = createAttachmentController(deps.attachmentService, deps.maxAttachmentBytes);

  router.post("/", requireAuthLive, controller.uploadMiddleware, controller.upload);
  router.get("/:id/download", requireAuthLive, controller.download);

  return router;
}
