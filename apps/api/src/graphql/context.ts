import type { BizPilotPrismaClient } from "@bizpilot/database";
import type { Logger } from "pino";
import type { AppEnv } from "../config/env.js";
import type { AuthContext } from "../types/express.d.js";
import type { AppDataLoaders } from "./dataloaders.js";

export interface GraphQLContext {
  requestId: string;
  auth: AuthContext | null;
  prisma: BizPilotPrismaClient;
  loaders: AppDataLoaders;
  env: AppEnv;
  logger: Logger;
}
