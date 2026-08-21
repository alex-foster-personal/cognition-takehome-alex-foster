// lib/config.ts
// Single source of truth for filesystem paths. FROZEN after S1: every other
// module derives database locations from here rather than joining its own
// path, so the dev database, the acceptance oracle database, and drizzle-kit
// can never drift onto different files.

import path from "node:path";

/** One directory definition; every database path below is derived from it. */
export const DATA_DIR = path.join(process.cwd(), "data");

/** Development / demo database written by `npm run db:push` and `db:seed`. */
export const DB_PATH = path.join(DATA_DIR, "kyc.db");

/** Pristine acceptance-oracle database built by tests/setup/global-setup.ts. */
export const TEST_DB_PATH = path.join(DATA_DIR, "kyc-test.db");
