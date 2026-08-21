// vitest.config.mts
// The `.mts` extension is load-bearing. Node 20 loads a plain `vitest.config.ts`
// through CommonJS, and vitest's own ESM-only dependency graph then fails on
// `require()` of an ES module. `.mts` forces the ESM loader.
//
// FROZEN after S1 except for the globalSetup line below, which S2a owns.

import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    // Mirrors the `@/*` -> `./*` alias in tsconfig.json. The acceptance suite
    // imports `@/contracts/harness-resolver`.
    alias: { "@": path.resolve(__dirname, ".") },
  },
  test: {
    include: ["tests/**/*.test.ts"],
    environment: "node",

    // Builds the pristine, deterministically-seeded 1,200-case SQLite
    // database once per run (seed/seed.ts + drizzle.config.test.ts).
    globalSetup: ["./tests/setup/global-setup.ts"],
  },
});
