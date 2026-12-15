import { defineConfig } from "vitest/config";

export default defineConfig({
  envDir: "../../",
  test: {
    environment: "node",
    include: ["src/__tests__/**/*.test.ts"],
    testTimeout: 15000,
  },
});
