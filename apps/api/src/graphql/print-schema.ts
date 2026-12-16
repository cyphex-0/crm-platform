import { writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { printSchema } from "graphql";
import { buildGraphQLSchema } from "./schema.js";

const outputPath = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "schema.graphql");
const sdl = `# Codegen artifact generated from buildGraphQLSchema() — do not edit manually\n${printSchema(buildGraphQLSchema())}\n`;
writeFileSync(outputPath, sdl, "utf8");
