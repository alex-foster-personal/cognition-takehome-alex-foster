// tests/setup/global-setup.ts
// Vitest globalSetup (BUILD-PLAN.md section 5-P3 "test DB strategy"): builds
// ONE pristine, deterministically-seeded SQLite database at
// lib/config.ts's TEST_DB_PATH before any test file runs, via the SAME
// push+triggers+seed pipeline seed/reset.ts uses for the dev database -
// just pointed at a separate file (drizzle.config.test.ts) and with the
// acceptance-anchor cases switched on (seed/seed.ts's
// `includeAcceptanceAnchors` option) so the oracle tests' hard-coded case
// ids resolve.
//
// contracts/harness-resolver.ts then hands each isolated test file its own
// cheap copy of this pristine file (a plain fs.copyFileSync) rather than
// re-running this whole pipeline per file - see the comment there for why
// per-file isolation matters against a persisted SQLite file (L0011).
//
// Fail loudly: any step throwing aborts the whole test run - no silent
// fallback to a stale or partially-seeded test DB.

import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { TEST_DB_PATH } from "../../lib/config";

function removeTestDbArtifacts(): void {
  const dir = path.dirname(TEST_DB_PATH);
  if (!fs.existsSync(dir)) return;
  // basename WITHOUT the extension: the per-file copies are named
  // `kyc-test.<pid>.<uuid>.db`, which does not start with `kyc-test.db`, so
  // matching the full filename left every copy on disk after each run. The
  // dev database (`kyc.db`) still does not match this prefix and is safe.
  const prefix = path.basename(TEST_DB_PATH, ".db");
  for (const entry of fs.readdirSync(dir)) {
    if (entry.startsWith(prefix)) fs.rmSync(path.join(dir, entry), { force: true });
  }
}

export default async function globalSetup() {
  console.log(`[test-setup] building acceptance oracle DB at ${TEST_DB_PATH}`);
  removeTestDbArtifacts();
  fs.mkdirSync(path.dirname(TEST_DB_PATH), { recursive: true });

  execSync("npx drizzle-kit push --force --config drizzle.config.test.ts", { stdio: "inherit" });

  const { createDbConnection } = await import("../../lib/db");
  const { runSeed } = await import("../../seed/seed");
  const conn = createDbConnection(TEST_DB_PATH);

  const summary = await runSeed({
    db: conn.db,
    sqlite: conn.sqlite,
    includeAcceptanceAnchors: true,
  });

  if (summary.counts.kyc_cases !== 1200) {
    conn.sqlite.close();
    throw new Error(
      `[test-setup] expected 1200 kyc_cases in the acceptance oracle DB, seeded ${summary.counts.kyc_cases}. Aborting - criterion 6 cannot hold.`,
    );
  }

  // Force everything out of the WAL file and back into the main db file
  // before we start copying it (contracts/harness-resolver.ts) - a plain
  // fs.copyFileSync of just the main file would otherwise miss whatever is
  // still sitting in data/kyc-test.db-wal.
  conn.sqlite.pragma("wal_checkpoint(TRUNCATE)");
  conn.sqlite.close();

  console.log("[test-setup] acceptance oracle DB ready:", summary.counts);

  return async () => {
    console.log("[test-setup] cleaning up test DB and its per-file copies");
    removeTestDbArtifacts();
  };
}
