import { baseScalarResolvers } from "../scalars.js";

export const baseResolvers = {
  ...baseScalarResolvers,
  Query: {
    health: (): string => "ok",
    serverTime: (): Date => new Date(),
  },
};
