import { makeExecutableSchema } from "@graphql-tools/schema";
import { baseResolvers } from "./resolvers/base.resolvers.js";
import { phase1Resolvers } from "./resolvers/phase1.resolvers.js";
import { phase2Resolvers } from "./resolvers/phase2.resolvers.js";
import { phase3Resolvers } from "./resolvers/phase3.resolvers.js";
import { phase4Resolvers } from "./resolvers/phase4.resolvers.js";
import { phase5Resolvers } from "./resolvers/phase5.resolvers.js";
import { phase6Resolvers } from "./resolvers/phase6.resolvers.js";
import { phase7Resolvers } from "./resolvers/phase7.resolvers.js";
import { phase8aResolvers } from "./resolvers/phase8a.resolvers.js";
import { phase8bResolvers } from "./resolvers/phase8b.resolvers.js";
import { baseTypeDefs } from "./typeDefs/base.typeDefs.js";
import { phase1TypeDefs } from "./typeDefs/phase1.typeDefs.js";
import { phase2TypeDefs } from "./typeDefs/phase2.typeDefs.js";
import { phase3TypeDefs } from "./typeDefs/phase3.typeDefs.js";
import { phase4TypeDefs } from "./typeDefs/phase4.typeDefs.js";
import { phase5TypeDefs } from "./typeDefs/phase5.typeDefs.js";
import { phase6TypeDefs } from "./typeDefs/phase6.typeDefs.js";
import { phase7TypeDefs } from "./typeDefs/phase7.typeDefs.js";
import { phase8aTypeDefs } from "./typeDefs/phase8a.typeDefs.js";
import { phase8bTypeDefs } from "./typeDefs/phase8b.typeDefs.js";

export function buildGraphQLSchema() {
  return makeExecutableSchema({
    typeDefs: [
      baseTypeDefs,
      phase1TypeDefs,
      phase2TypeDefs,
      phase3TypeDefs,
      phase4TypeDefs,
      phase5TypeDefs,
      phase6TypeDefs,
      phase7TypeDefs,
      phase8aTypeDefs,
      phase8bTypeDefs,
    ],
    resolvers: [
      baseResolvers,
      phase1Resolvers,
      phase2Resolvers,
      phase3Resolvers,
      phase4Resolvers,
      phase5Resolvers,
      phase6Resolvers,
      phase7Resolvers,
      phase8aResolvers,
      phase8bResolvers,
    ],
  });
}
