// drizzle.config.test.ts
// The acceptance-oracle database. tests/setup/global-setup.ts pushes the
// schema with this config so the oracle's pristine file (TEST_DB_PATH) is
// built by the same pipeline as the dev database (drizzle.config.ts) without
// ever touching it.

import { defineConfig } from "drizzle-kit";
import { TEST_DB_PATH } from "./lib/config";

export default defineConfig({
  dialect: "sqlite",
  schema: "./db/schema.ts",
  out: "./db/migrations",
  dbCredentials: { url: TEST_DB_PATH },
  strict: true,
  verbose: true,
});
