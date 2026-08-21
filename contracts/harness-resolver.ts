// contracts/harness-resolver.ts
// Single point of truth for which KycBackend implementation the acceptance
// oracle runs against. tests/acceptance/*.test.ts never import an
// implementation directly - they call getBackend() from here.
//
// INTEGRATED: the oracle now runs against the real SQLite backend
// (lib/backend-sqlite.ts) via the one-file swap this file was designed for.
// The scaffold's original registration pointed at the self-contained
// in-memory reference backend (tests/reference-backend.ts); its green
// baseline was 13 passed | 1 skipped, the skip being the one acceptance
// test that exercises the optional attemptRawAuditMutation capability
// (the in-memory backend had no raw database to attack). With the
// raw-DB-capable SQLite registration below, that skip converts to a pass:
// the expected result is 14 passed, 0 skipped.
//
// ONE-FILE-CHANGE MECHANISM (preserved): nothing in contracts/harness.ts
// or tests/acceptance/*.test.ts changed for this swap - this file is the
// only edit, exactly as the scaffold documented. To point the oracle back
// at the reference backend, reverse the swap here:
//
//   import { createReferenceBackend } from "../tests/reference-backend";
//   registerBackend(createReferenceBackend());

import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";

import {
  registerBackend,
  getRegisteredBackend,
  type KycBackend,
} from "./harness";
import { createDbConnection } from "../lib/db";
import { createSqliteBackend } from "../lib/backend-sqlite";
import { TEST_DB_PATH } from "../lib/config";

// Each acceptance test FILE gets its own throwaway copy of the pristine,
// pre-seeded test DB built once by tests/setup/global-setup.ts (which
// checkpoints the WAL before the file is copied), so vitest's per-file
// module isolation stays meaningful against a persisted SQLite file.
function copyPristineTestDb(): string {
  const dir = path.dirname(TEST_DB_PATH);
  const base = path.basename(TEST_DB_PATH, ".db");
  const perFilePath = path.join(
    dir,
    `${base}.${process.pid}.${randomUUID()}.db`,
  );
  fs.copyFileSync(TEST_DB_PATH, perFilePath);
  return perFilePath;
}

registerBackend(createSqliteBackend(createDbConnection(copyPristineTestDb())));

export function getBackend(): KycBackend {
  return getRegisteredBackend();
}
