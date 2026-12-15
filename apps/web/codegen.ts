import type { CodegenConfig } from "@graphql-codegen/cli";

const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

const config: CodegenConfig = {
  schema: `${apiUrl}/graphql`,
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
