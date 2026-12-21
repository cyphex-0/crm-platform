import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

function loadRootEnv(): Record<string, string> {
  const envPath = path.resolve(fileURLToPath(new URL("../..", import.meta.url)), ".env");
  if (!existsSync(envPath)) {
    return {};
  }
  const parsed: Record<string, string> = {};
  for (const rawLine of readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) {
      continue;
    }
    const eqIndex = line.indexOf("=");
    if (eqIndex <= 0) {
      continue;
    }
    const key = line.slice(0, eqIndex).trim();
    let value = line.slice(eqIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (key !== "NODE_ENV" && process.env[key] === undefined) {
      parsed[key] = value;
    }
  }
  return parsed;
}

export default defineConfig({
  envDir: "../../",
  test: {
    environment: "node",
    env: loadRootEnv(),
    include: ["src/__tests__/**/*.test.ts"],
    testTimeout: 30000,
    hookTimeout: 30000,
  },
});
