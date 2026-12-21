import { makeExecutableSchema } from "@graphql-tools/schema";
import { baseResolvers } from "./resolvers/base.resolvers.js";
import { phase1Resolvers } from "./resolvers/phase1.resolvers.js";
import { phase2Resolvers } from "./resolvers/phase2.resolvers.js";
import { phase3Resolvers } from "./resolvers/phase3.resolvers.js";
import { baseTypeDefs } from "./typeDefs/base.typeDefs.js";
import { phase1TypeDefs } from "./typeDefs/phase1.typeDefs.js";
import { phase2TypeDefs } from "./typeDefs/phase2.typeDefs.js";
import { phase3TypeDefs } from "./typeDefs/phase3.typeDefs.js";

export function buildGraphQLSchema() {
  return makeExecutableSchema({
    typeDefs: [baseTypeDefs, phase1TypeDefs, phase2TypeDefs, phase3TypeDefs],
    resolvers: [baseResolvers, phase1Resolvers, phase2Resolvers, phase3Resolvers],
  });
}
