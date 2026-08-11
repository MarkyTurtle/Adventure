import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["packages/*/src/**/*.test.ts"],
    environment: "node",
    // Isolates tests from the real dev database (see packages/server/src/persistence/db.ts).
    env: {
      DB_PATH: ":memory:",
    },
  },
});
