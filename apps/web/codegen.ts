import type { CodegenConfig } from "@graphql-codegen/cli";

const schemaTarget = process.env.GRAPHQL_SCHEMA_PATH ?? "../api/src/graphql/schema.graphql";

const config: CodegenConfig = {
  schema: schemaTarget,
  documents: ["src/graphql/**/*.graphql"],
  ignoreNoDocuments: true,
  generates: {
    "./src/graphql/generated.ts": {
      plugins: ["typescript", "typescript-operations", "typescript-react-apollo"],
      config: {
        withHooks: true,
        strictScalars: true,
        scalars: {
          UUID: "string",
          DateTime: "string",
          Date: "string",
          Decimal: "string",
          JSONObject: "Record<string, unknown>",
        },
      },
    },
  },
};

export default config;
