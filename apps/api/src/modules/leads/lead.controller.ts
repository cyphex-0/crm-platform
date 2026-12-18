import type { NextFunction, Request, Response } from "express";
import type { RequestMeta } from "../common/request-meta.js";
import {
  checkLeadDuplicateSchema,
  createLeadSchema,
  convertLeadSchema,
  deleteLeadSchema,
  getLeadByIdSchema,
  listLeadsSchema,
  updateLeadSchema,
} from "./lead.schema.js";
import type { LeadService } from "./lead.service.js";

function extractRequestMeta(req: Request): RequestMeta {
  return {
    ipAddress: req.ip ?? null,
    userAgent: req.header("user-agent") ?? null,
    requestId: req.requestId,
  };
}

export function createLeadController(service: LeadService) {
  return {
    async checkDedup(req: Request, res: Response, next: NextFunction): Promise<void> {
      try {
        const input = checkLeadDuplicateSchema.parse(req.body);
        const match = await service.checkLeadDuplicate(req.auth!, input);
        res.status(200).json({ match });
      } catch (error) {
        next(error);
      }
    },

    async create(req: Request, res: Response, next: NextFunction): Promise<void> {
      try {
        const input = createLeadSchema.parse(req.body);
        const result = await service.createLead(req.auth!, input, extractRequestMeta(req));
        res.status(201).json(result);
      } catch (error) {
        next(error);
      }
    },

    async getById(req: Request, res: Response, next: NextFunction): Promise<void> {
      try {
        const { id } = getLeadByIdSchema.parse({ id: req.params["id"] });
        const lead = await service.getLeadById(req.auth!, id);
        res.status(200).json(lead);
      } catch (error) {
        next(error);
      }
    },

    async convert(req: Request, res: Response, next: NextFunction): Promise<void> {
      try {
        const { id } = getLeadByIdSchema.parse({ id: req.params["id"] });
        const input = convertLeadSchema.parse(req.body);
        const result = await service.convertLeadToDeal(
          req.auth!,
          id,
          input,
          extractRequestMeta(req),
        );
        res.status(201).json(result);
      } catch (error) {
        next(error);
      }
    },

    async list(req: Request, res: Response, next: NextFunction): Promise<void> {
      try {
        const query = listLeadsSchema.parse(req.query);
        const { page, pageSize, sortBy, sortDirection, ...filters } = query;
        const result = await service.listLeads(
          req.auth!,
          { ...filters, sortBy, sortDirection },
          { page: page ?? 1, pageSize: pageSize ?? 25 },
        );
        res.status(200).json(result);
      } catch (error) {
        next(error);
      }
    },

    async update(req: Request, res: Response, next: NextFunction): Promise<void> {
      try {
        const { id } = getLeadByIdSchema.parse({ id: req.params["id"] });
        const input = updateLeadSchema.parse(req.body);
        const result = await service.updateLead(req.auth!, id, input, extractRequestMeta(req));
        res.status(200).json(result);
      } catch (error) {
        next(error);
      }
    },

    async softDelete(req: Request, res: Response, next: NextFunction): Promise<void> {
      try {
        const { id } = getLeadByIdSchema.parse({ id: req.params["id"] });
        const { version } = deleteLeadSchema.parse(req.body);
        const result = await service.softDeleteLead(
          req.auth!,
          id,
          version,
          extractRequestMeta(req),
        );
        res.status(200).json(result);
      } catch (error) {
        next(error);
      }
    },
  };
}
