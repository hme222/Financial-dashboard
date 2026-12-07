import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { alias: { "@": path.resolve(import.meta.dirname, "src") } },
  test: {
    include: ["src/**/*.test.ts"],
    testTimeout: 20_000,
    // Each database suite boots its own in-memory Postgres (about 6s alone, 20s+ when three start together on a laptop).
    hookTimeout: 60_000,
  },
});
