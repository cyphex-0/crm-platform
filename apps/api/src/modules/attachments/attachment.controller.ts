import { randomUUID } from "node:crypto";
import { rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import type { NextFunction, Request, RequestHandler, Response } from "express";
import multer, { MulterError } from "multer";
import { BadRequestError } from "@bizpilot/shared";
import type { RequestMeta } from "../common/request-meta.js";
import { attachmentIdSchema, uploadAttachmentBodySchema } from "./attachment.schema.js";
import type { AttachmentService } from "./attachment.service.js";

const MAX_MULTIPART_OVERHEAD_BYTES = 64 * 1024;
const MAX_MULTIPART_PARTS = 10;

async function drainRequestStream(req: Request): Promise<void> {
  if (req.destroyed || req.readableEnded) return;
  await new Promise<void>((resolve) => {
    const done = () => {
      req.removeListener("end", done);
      req.removeListener("close", done);
      req.removeListener("error", done);
      resolve();
    };
    req.once("end", done);
    req.once("close", done);
    req.once("error", done);
    req.resume();
  });
}

function extractRequestMeta(req: Request): RequestMeta {
  return {
    ipAddress: req.ip ?? null,
    userAgent: req.header("user-agent") ?? null,
    requestId: req.requestId,
  };
}

export interface AttachmentController {
  uploadMiddleware: RequestHandler;
  upload: RequestHandler;
  download: RequestHandler;
}

export function createAttachmentController(
  attachmentService: AttachmentService,
  maxAttachmentBytes: number,
): AttachmentController {
  const storage = multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, tmpdir()),
    filename: (_req, _file, cb) => cb(null, `bizpilot-att-${randomUUID()}.tmp`),
  });

  const multerMiddleware = multer({
    storage,
    limits: {
      fileSize: maxAttachmentBytes,
      files: 1,
      parts: MAX_MULTIPART_PARTS,
      fieldSize: MAX_MULTIPART_OVERHEAD_BYTES,
    },
  }).single("file");

  const uploadMiddleware: RequestHandler = (req: Request, res: Response, next: NextFunction) => {
    multerMiddleware(req, res, (err: unknown) => {
      if (!err) {
        next();
        return;
      }
      const cleanupAndForward = (forwardedError: unknown) => {
        const tempPath = req.file?.path;
        void Promise.all([
          drainRequestStream(req),
          tempPath ? rm(tempPath, { force: true }).catch(() => undefined) : Promise.resolve(),
        ]).finally(() => next(forwardedError));
      };

      if (err instanceof MulterError) {
        if (err.code === "LIMIT_FILE_SIZE") {
          cleanupAndForward(
            new BadRequestError(
              `Attachment exceeds max allowed size (${maxAttachmentBytes} bytes)`,
            ),
          );
          return;
        }
        cleanupAndForward(new BadRequestError(`Invalid attachment upload: ${err.message}`));
        return;
      }
      cleanupAndForward(err);
    });
  };

  const upload: RequestHandler = async (req: Request, res: Response, next: NextFunction) => {
    const tempFilePath = req.file?.path;
    try {
      if (!req.file || !tempFilePath) {
        throw new BadRequestError('Multipart file field "file" is required');
      }
      const body = uploadAttachmentBodySchema.parse(req.body);
      const attachment = await attachmentService.uploadAttachment(
        req.auth!,
        {
          tempFilePath,
          originalFilename: req.file.originalname,
          sizeBytes: req.file.size,
          claimedMimeType: req.file.mimetype,
          ...body,
        },
        extractRequestMeta(req),
      );
      res.status(201).json({
        id: attachment.id,
        organizationId: attachment.organizationId,
        uploadedById: attachment.uploadedById,
        storageKey: attachment.storageKey,
        originalFilename: attachment.originalFilename,
        mimeType: attachment.mimeType,
        sizeBytes: attachment.sizeBytes,
        leadId: attachment.leadId,
        contactId: attachment.contactId,
        companyId: attachment.companyId,
        dealId: attachment.dealId,
        activityId: attachment.activityId,
        createdAt: attachment.createdAt.toISOString(),
      });
    } catch (error) {
      await drainRequestStream(req);
      next(error);
    } finally {
      if (tempFilePath) {
        await rm(tempFilePath, { force: true }).catch(() => undefined);
      }
    }
  };

  const download: RequestHandler = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { id } = attachmentIdSchema.parse(req.params);
      const { stream, attachment } = await attachmentService.getDownloadStream(req.auth!, id);

      const safeFilename = path.basename(attachment.originalFilename).replace(/[\r\n"\\]/g, "_");
      res.setHeader("Content-Type", attachment.mimeType);
      res.setHeader("Content-Disposition", `attachment; filename="${safeFilename}"`);
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader("Cache-Control", "private, no-store");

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
  };

  return { uploadMiddleware, upload, download };
}
