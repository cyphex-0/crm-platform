import type { NextFunction, Request, Response } from "express";
import type { RequestMeta } from "../common/request-meta.js";
import {
  activityIdSchema,
  createActivitySchema,
  listActivitiesSchema,
  updateActivitySchema,
} from "./activity.schema.js";
import type { ActivityService } from "./activity.service.js";

function requestMeta(req: Request): RequestMeta {
  return {
    ipAddress: req.ip ?? null,
    userAgent: req.header("user-agent") ?? null,
    requestId: req.requestId,
  };
}

export function createActivityController(service: ActivityService) {
  return {
    async create(req: Request, res: Response, next: NextFunction) {
      try {
        res
          .status(201)
          .json(
            await service.create(req.auth!, createActivitySchema.parse(req.body), requestMeta(req)),
          );
      } catch (error) {
        next(error);
      }
    },
    async getById(req: Request, res: Response, next: NextFunction) {
      try {
        const { id } = activityIdSchema.parse({ id: req.params["id"] });
        res.status(200).json(await service.getById(req.auth!, id));
      } catch (error) {
        next(error);
      }
    },
    async list(req: Request, res: Response, next: NextFunction) {
      try {
        const query = listActivitiesSchema.parse(req.query);
        const { page, pageSize, ...filters } = query;
        res
          .status(200)
          .json(
            await service.list(req.auth!, filters, { page: page ?? 1, pageSize: pageSize ?? 25 }),
          );
      } catch (error) {
        next(error);
      }
    },
    async update(req: Request, res: Response, next: NextFunction) {
      try {
        const { id } = activityIdSchema.parse({ id: req.params["id"] });
        res
          .status(200)
          .json(
            await service.update(
              req.auth!,
              id,
              updateActivitySchema.parse(req.body),
              requestMeta(req),
            ),
          );
      } catch (error) {
        next(error);
      }
    },
    async markComplete(req: Request, res: Response, next: NextFunction) {
      try {
        const { id } = activityIdSchema.parse({ id: req.params["id"] });
        res.status(200).json(await service.markComplete(req.auth!, id, requestMeta(req)));
      } catch (error) {
        next(error);
      }
    },
    async softDelete(req: Request, res: Response, next: NextFunction) {
      try {
        const { id } = activityIdSchema.parse({ id: req.params["id"] });
        res.status(200).json(await service.softDelete(req.auth!, id, requestMeta(req)));
      } catch (error) {
        next(error);
      }
    },
  };
}
