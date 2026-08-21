// contracts/harness-resolver.ts
// Single point of truth for which KycBackend implementation the acceptance
// oracle runs against. tests/acceptance/*.test.ts never import an
// implementation directly - they call getBackend() from here.
//
// AS SHIPPED in this bundle, the oracle is registered against the
// self-contained in-memory reference backend (tests/reference-backend.ts).
// Once the scaffold session has installed the toolchain, `npm test` must be
// green against this registration before any product code exists - that
// green run is the baseline that proves the oracle itself works in this
// repo. While this registration is active, the one acceptance test that
// exercises the optional attemptRawAuditMutation capability skips itself
// (the in-memory backend has no raw database to attack). That skip is
// expected, and it disappears when a raw-DB-capable backend is registered.
//
// ONE-FILE-CHANGE INSTRUCTION: to point the oracle at a real
// implementation, replace the import and the registerBackend() call below
// with the implementation's factory. Nothing in contracts/harness.ts or
// tests/acceptance/*.test.ts changes - this file is the only edit, and the
// integration session owns making it. The SQLite-backed registration the
// integration session swaps in looks like this (kept here, commented, as
// documentation of the swap mechanism):
//
//   import fs from "node:fs";
//   import path from "node:path";
//   import { randomUUID } from "node:crypto";
//   import { createDbConnection } from "../lib/db";
//   import { createSqliteBackend } from "../lib/backend-sqlite";
//   import { TEST_DB_PATH } from "../lib/config";
//
//   // Each acceptance test FILE gets its own throwaway copy of the
//   // pristine, pre-seeded test DB built once by
//   // tests/setup/global-setup.ts (which checkpoints the WAL before the
//   // file is copied), so vitest's per-file module isolation stays
//   // meaningful against a persisted SQLite file.
//   function copyPristineTestDb(): string {
//     const dir = path.dirname(TEST_DB_PATH);
//     const base = path.basename(TEST_DB_PATH, ".db");
//     const perFilePath = path.join(dir, `${base}.${process.pid}.${randomUUID()}.db`);
//     fs.copyFileSync(TEST_DB_PATH, perFilePath);
//     return perFilePath;
//   }
//
//   registerBackend(createSqliteBackend(createDbConnection(copyPristineTestDb())));

import {
  registerBackend,
  getRegisteredBackend,
  type KycBackend,
} from "./harness";
import { createReferenceBackend } from "../tests/reference-backend";

registerBackend(createReferenceBackend());

export function getBackend(): KycBackend {
  return getRegisteredBackend();
}
