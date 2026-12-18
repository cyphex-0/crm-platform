import type { NextFunction, Request, Response } from "express";
import type { RequestMeta } from "../common/request-meta.js";
import {
  contactCompanyLinkSchema,
  contactDeleteSchema,
  contactIdSchema,
  createContactSchema,
  listContactsSchema,
  updateContactSchema,
} from "./contact.schema.js";
import type { ContactService } from "./contact.service.js";

function requestMeta(req: Request): RequestMeta {
  return {
    ipAddress: req.ip ?? null,
    userAgent: req.header("user-agent") ?? null,
    requestId: req.requestId,
  };
}

export function createContactController(service: ContactService) {
  return {
    async create(req: Request, res: Response, next: NextFunction) {
      try {
        res
          .status(201)
          .json(
            await service.create(req.auth!, createContactSchema.parse(req.body), requestMeta(req)),
          );
      } catch (error) {
        next(error);
      }
    },
    async getById(req: Request, res: Response, next: NextFunction) {
      try {
        const { id } = contactIdSchema.parse({ id: req.params["id"] });
        res.status(200).json(await service.getById(req.auth!, id));
      } catch (error) {
        next(error);
      }
    },
    async list(req: Request, res: Response, next: NextFunction) {
      try {
        const query = listContactsSchema.parse(req.query);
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
        const { id } = contactIdSchema.parse({ id: req.params["id"] });
        res
          .status(200)
          .json(
            await service.update(
              req.auth!,
              id,
              updateContactSchema.parse(req.body),
              requestMeta(req),
            ),
          );
      } catch (error) {
        next(error);
      }
    },
    async softDelete(req: Request, res: Response, next: NextFunction) {
      try {
        const { id } = contactIdSchema.parse({ id: req.params["id"] });
        res
          .status(200)
          .json(
            await service.softDelete(
              req.auth!,
              id,
              contactDeleteSchema.parse(req.body).version,
              requestMeta(req),
            ),
          );
      } catch (error) {
        next(error);
      }
    },
    async linkToCompany(req: Request, res: Response, next: NextFunction) {
      try {
        const { id } = contactIdSchema.parse({ id: req.params["id"] });
        res
          .status(200)
          .json(
            await service.linkToCompany(
              req.auth!,
              id,
              contactCompanyLinkSchema.parse(req.body),
              requestMeta(req),
            ),
          );
      } catch (error) {
        next(error);
      }
    },
  };
}
