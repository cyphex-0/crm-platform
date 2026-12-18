import type { NextFunction, Request, Response } from "express";
import type { RequestMeta } from "../common/request-meta.js";
import {
  companyContactIdSchema,
  companyDealIdSchema,
  companyIdSchema,
  companyLinkSchema,
  createCompanySchema,
  listCompaniesSchema,
  updateCompanySchema,
} from "./company.schema.js";
import type { CompanyService } from "./company.service.js";

function requestMeta(req: Request): RequestMeta {
  return {
    ipAddress: req.ip ?? null,
    userAgent: req.header("user-agent") ?? null,
    requestId: req.requestId,
  };
}

export function createCompanyController(service: CompanyService) {
  return {
    async create(req: Request, res: Response, next: NextFunction) {
      try {
        res
          .status(201)
          .json(
            await service.create(req.auth!, createCompanySchema.parse(req.body), requestMeta(req)),
          );
      } catch (error) {
        next(error);
      }
    },
    async getById(req: Request, res: Response, next: NextFunction) {
      try {
        const { id } = companyIdSchema.parse({ id: req.params["id"] });
        res.status(200).json(await service.getById(req.auth!, id));
      } catch (error) {
        next(error);
      }
    },
    async list(req: Request, res: Response, next: NextFunction) {
      try {
        const query = listCompaniesSchema.parse(req.query);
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
        const { id } = companyIdSchema.parse({ id: req.params["id"] });
        res
          .status(200)
          .json(
            await service.update(
              req.auth!,
              id,
              updateCompanySchema.parse(req.body),
              requestMeta(req),
            ),
          );
      } catch (error) {
        next(error);
      }
    },
    async softDelete(req: Request, res: Response, next: NextFunction) {
      try {
        const { id } = companyIdSchema.parse({ id: req.params["id"] });
        res
          .status(200)
          .json(
            await service.softDelete(
              req.auth!,
              id,
              companyLinkSchema.parse(req.body).version,
              requestMeta(req),
            ),
          );
      } catch (error) {
        next(error);
      }
    },
    async listContacts(req: Request, res: Response, next: NextFunction) {
      try {
        const { id } = companyIdSchema.parse({ id: req.params["id"] });
        res.status(200).json(await service.listContacts(req.auth!, id));
      } catch (error) {
        next(error);
      }
    },
    async listDeals(req: Request, res: Response, next: NextFunction) {
      try {
        const { id } = companyIdSchema.parse({ id: req.params["id"] });
        res.status(200).json(await service.listDeals(req.auth!, id));
      } catch (error) {
        next(error);
      }
    },
    async linkContact(req: Request, res: Response, next: NextFunction) {
      try {
        const { id, contactId } = companyContactIdSchema.parse({
          id: req.params["id"],
          contactId: req.params["contactId"],
        });
        await service.linkContact(
          req.auth!,
          id,
          contactId,
          companyLinkSchema.parse(req.body),
          requestMeta(req),
        );
        res.status(204).end();
      } catch (error) {
        next(error);
      }
    },
    async linkDeal(req: Request, res: Response, next: NextFunction) {
      try {
        const { id, dealId } = companyDealIdSchema.parse({
          id: req.params["id"],
          dealId: req.params["dealId"],
        });
        await service.linkDeal(
          req.auth!,
          id,
          dealId,
          companyLinkSchema.parse(req.body),
          requestMeta(req),
        );
        res.status(204).end();
      } catch (error) {
        next(error);
      }
    },
  };
}
