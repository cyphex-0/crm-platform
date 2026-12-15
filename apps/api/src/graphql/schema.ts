import { makeExecutableSchema } from "@graphql-tools/schema";
import { baseResolvers } from "./resolvers/base.resolvers.js";
import { baseTypeDefs } from "./typeDefs/base.typeDefs.js";

export function buildGraphQLSchema() {
  return makeExecutableSchema({
    typeDefs: [baseTypeDefs],
    resolvers: [baseResolvers],
  });
}
