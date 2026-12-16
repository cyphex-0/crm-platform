import { BadRequestError, Permission } from "@bizpilot/shared";
import type { BizPilotPrismaClient } from "@bizpilot/database";
import { Router, type NextFunction, type Request, type Response } from "express";
import multer, { MulterError } from "multer";
import type { AppEnv } from "../config/env.js";
import { createRequireAuth, createRequirePermission } from "../middleware/rbac-guard.js";
import type { RequestMeta } from "../modules/common/request-meta.js";
import type { OrganizationService } from "../modules/organizations/organization.service.js";

function extractRequestMeta(req: Request): RequestMeta {
  return {
    ipAddress: req.ip ?? null,
    userAgent: req.header("user-agent") ?? null,
    requestId: req.requestId,
  };
}

export interface OrganizationRoutesDeps {
  env: Pick<AppEnv, "MAX_LOGO_BYTES">;
  prisma: BizPilotPrismaClient;
  organizationService: OrganizationService;
}

export function createOrganizationsRouter(deps: OrganizationRoutesDeps): Router {
  const router = Router();
  const requireAuthLive = createRequireAuth(deps.prisma);
  const requireSettingsManageLive = createRequirePermission(
    deps.prisma,
    Permission.ORG_SETTINGS_MANAGE,
  );

  const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
      fileSize: deps.env.MAX_LOGO_BYTES,
      files: 1,
    },
  }).fields([
    { name: "logo", maxCount: 1 },
    { name: "file", maxCount: 1 },
  ]);

  const handleUploadMiddleware = (req: Request, res: Response, next: NextFunction): void => {
    upload(req, res, (err: unknown) => {
      if (!err) {
        next();
        return;
      }
      if (err instanceof MulterError) {
        if (err.code === "LIMIT_FILE_SIZE") {
          next(
            new BadRequestError(
              `Logo file exceeds max allowed size (${deps.env.MAX_LOGO_BYTES} bytes)`,
            ),
          );
          return;
        }
        next(new BadRequestError(`Invalid logo upload: ${err.message}`));
        return;
      }
      next(err);
    });
  };

  router.post(
    "/logo",
    requireSettingsManageLive,
    handleUploadMiddleware,
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const filesMap = req.files as Record<string, Express.Multer.File[]> | undefined;
        const file = filesMap?.["logo"]?.[0] ?? filesMap?.["file"]?.[0];
        if (!file) {
          throw new BadRequestError('Multipart file field "logo" is required');
        }

        const updated = await deps.organizationService.uploadOrganizationLogo(
          req.auth!,
          file.buffer,
          extractRequestMeta(req),
        );

        res.status(200).json({
          id: updated.id,
          logoStorageKey: updated.logoStorageKey,
          hasLogo: Boolean(updated.logoStorageKey),
          updatedAt: updated.updatedAt.toISOString(),
        });
      } catch (error) {
        next(error);
      }
    },
  );

  router.get("/logo", requireAuthLive, async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { stream, contentType } = await deps.organizationService.getOrganizationLogoStream(
        req.auth!.organizationId,
      );

      res.setHeader("Content-Type", contentType);
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader("Cache-Control", "private, max-age=300");

      stream.on("error", (streamErr) => {
        if (!res.headersSent) {
          next(streamErr);
        } else {
          res.destroy(streamErr);
        }
      });

      stream.pipe(res);
    } catch (error) {
      next(error);
    }
  });

  return router;
}
