// drizzle.config.ts
// Dev / demo database. FROZEN after S1. S2a adds drizzle.config.test.ts for
// the acceptance-oracle database (tests/setup/global-setup.ts already expects
// that filename) rather than parameterising this one.

import { defineConfig } from "drizzle-kit";
import { DB_PATH } from "./lib/config";

export default defineConfig({
  dialect: "sqlite",
  schema: "./db/schema.ts",
  out: "./db/migrations",
  dbCredentials: { url: DB_PATH },
  strict: true,
  verbose: true,
});
