// vitest.config.mts
// The `.mts` extension is load-bearing. Node 20 loads a plain `vitest.config.ts`
// through CommonJS, and vitest's own ESM-only dependency graph then fails on
// `require()` of an ES module. `.mts` forces the ESM loader.
//
// FROZEN after S1 except for the marked TODO S2a block below, which S2a owns.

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

    // ---- TODO S2a: activate the seeded acceptance-oracle database ----------
    // tests/setup/global-setup.ts builds the pristine 1,200-case SQLite
    // database, but it imports `seed/seed.ts`, which does not exist until S2a
    // lands. It stays commented out until then: with the in-memory reference
    // backend registered in contracts/harness-resolver.ts the oracle needs no
    // database at all, and wiring a setup file that throws on a missing import
    // would break the clean-main baseline for every other lane.
    //
    // S2a: uncomment the line below in the same PR that adds seed/seed.ts,
    // seed/reset.ts, and drizzle.config.test.ts. Nothing else in this file
    // changes.
    //
    // globalSetup: ["./tests/setup/global-setup.ts"],
    // ---- end TODO S2a ------------------------------------------------------
  },
});
