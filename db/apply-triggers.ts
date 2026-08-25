// db/apply-triggers.ts
// Applies the append-only trigger files and verifies the result. Separate from
// db/push.ts so the same verification runs from the dev pipeline, the
// test-database pipeline (S2a's tests/setup/global-setup.ts), and any future
// migration path.
//
// Ownership: S2a owns this file after S1 merges.
//
// Two tables are guarded, one per application on this scaffold:
// audit_events (KYC) and refund_audit_events (refunds). They share one
// implementation deliberately - a second hand-written copy of "apply the SQL,
// then count what landed" is how the two guarantees drift apart.

import fs from "node:fs";
import path from "node:path";
import type Database from "better-sqlite3";

export const AUDIT_TRIGGER_NAMES = [
  "audit_events_no_update",
  "audit_events_no_delete",
] as const;

export const REFUND_AUDIT_TRIGGER_NAMES = [
  "refund_audit_events_no_update",
  "refund_audit_events_no_delete",
] as const;

const TRIGGERS_SQL_PATH = path.join(process.cwd(), "db", "triggers.sql");
const REFUND_TRIGGERS_SQL_PATH = path.join(
  process.cwd(),
  "db",
  "refund-triggers.sql",
);

/**
 * Run one trigger file and assert its triggers exist in sqlite_master. Throws
 * when the count is wrong - a database without both triggers cannot satisfy
 * the append-only guarantee and must not be used.
 */
function applyAppendOnlyTriggers(
  sqlite: Database.Database,
  sqlPath: string,
  table: string,
  expected: readonly string[],
): readonly string[] {
  sqlite.exec(fs.readFileSync(sqlPath, "utf8"));

  const rows = sqlite
    .prepare(
      "SELECT name FROM sqlite_master WHERE type = 'trigger' AND tbl_name = ? ORDER BY name",
    )
    .all(table) as { name: string }[];
  const found = rows.map((row) => row.name);

  const missing = expected.filter((name) => !found.includes(name));
  if (found.length !== expected.length || missing.length > 0) {
    throw new Error(
      `[db] expected exactly ${expected.length} ${table} triggers ` +
        `(${expected.join(", ")}), found ${found.length} (${found.join(", ") || "none"}). ` +
        `Refusing to continue: ${table} would not be append-only.`,
    );
  }

  return found;
}

/** Append-only triggers for the KYC audit trail (contracts/CONTRACT.md criterion 5). */
export function applyAuditTriggers(
  sqlite: Database.Database,
): readonly string[] {
  return applyAppendOnlyTriggers(
    sqlite,
    TRIGGERS_SQL_PATH,
    "audit_events",
    AUDIT_TRIGGER_NAMES,
  );
}

/** Append-only triggers for the refunds app's audit trail (lib/refunds.ts). */
export function applyRefundAuditTriggers(
  sqlite: Database.Database,
): readonly string[] {
  return applyAppendOnlyTriggers(
    sqlite,
    REFUND_TRIGGERS_SQL_PATH,
    "refund_audit_events",
    REFUND_AUDIT_TRIGGER_NAMES,
  );
}
