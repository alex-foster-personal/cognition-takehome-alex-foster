// contracts/harness-resolver.ts
// Single point of truth for which KycBackend implementation the acceptance
// oracle runs against. tests/acceptance/*.test.ts never import an
// implementation directly - they call getBackend() from here.
//
// SWAPPED AT INTEGRATION. The oracle now runs against the real SQLite
// implementation (lib/backend-sqlite.ts) rather than the in-memory reference
// backend the bundle shipped with. This is the one-file change BUILD-PLAN.md
// section 5-P2b reserved for the integration session: contracts/harness.ts and
// tests/acceptance/*.test.ts are untouched, and the same suite that was green
// against the reference backend is now the proof that the product code holds.
//
// ONE-FILE-CHANGE MECHANISM (preserved): nothing in contracts/harness.ts or
// tests/acceptance/*.test.ts changed for this swap. To point the oracle back
// at the reference backend, reverse the swap here and nowhere else:
//
//   import { createReferenceBackend } from "../tests/reference-backend";
//   registerBackend(createReferenceBackend());
//
// tests/reference-backend.ts is deliberately left in the tree: it is what the
// oracle was calibrated against, and re-registering it is the way to tell an
// oracle bug apart from an implementation bug.
//
// Registering a raw-DB-capable backend also un-skips the one acceptance test
// that exercises the optional attemptRawAuditMutation capability, so the
// baseline moves from 13 passed / 1 skipped to 14 passed / 0 skipped. The
// append-only trigger (db/triggers.sql) is now actually attacked rather than
// assumed.

import { registerBackend, getRegisteredBackend, type KycBackend } from "./harness";
import { copyPristineTestDb, createDbConnection } from "../lib/db";
import { createSqliteBackend } from "../lib/backend-sqlite";

// Each acceptance test FILE gets its own throwaway copy of the pristine,
// pre-seeded test DB built once by tests/setup/global-setup.ts (which
// checkpoints the WAL before the file is copied), so vitest's per-file module
// isolation stays meaningful against a persisted SQLite file. The copy helper
// lives in lib/db.ts because the application data seam needs exactly the same
// isolation when a lane suite reaches it directly.
registerBackend(createSqliteBackend(createDbConnection(copyPristineTestDb())));

export function getBackend(): KycBackend {
  return getRegisteredBackend();
}
