// db/apply-triggers.ts
// Applies db/triggers.sql and verifies the result. Separate from db/push.ts so
// the same verification runs from the dev pipeline, the test-database pipeline
// (S2a's tests/setup/global-setup.ts), and any future migration path.
//
// Ownership: S2a owns this file after S1 merges.

import fs from "node:fs";
import path from "node:path";
import type Database from "better-sqlite3";

export const AUDIT_TRIGGER_NAMES = ["audit_events_no_update", "audit_events_no_delete"] as const;

const TRIGGERS_SQL_PATH = path.join(process.cwd(), "db", "triggers.sql");

/**
 * Apply the append-only audit triggers and assert they exist in sqlite_master.
 * Throws when the count is wrong - a database without both triggers cannot
 * satisfy contracts/CONTRACT.md criterion 5 and must not be used.
 */
export function applyAuditTriggers(sqlite: Database.Database): readonly string[] {
  sqlite.exec(fs.readFileSync(TRIGGERS_SQL_PATH, "utf8"));

  const rows = sqlite
    .prepare(
      "SELECT name FROM sqlite_master WHERE type = 'trigger' AND tbl_name = 'audit_events' ORDER BY name",
    )
    .all() as { name: string }[];
  const found = rows.map((row) => row.name);

  const missing = AUDIT_TRIGGER_NAMES.filter((name) => !found.includes(name));
  if (found.length !== AUDIT_TRIGGER_NAMES.length || missing.length > 0) {
    throw new Error(
      `[db] expected exactly ${AUDIT_TRIGGER_NAMES.length} audit_events triggers ` +
        `(${AUDIT_TRIGGER_NAMES.join(", ")}), found ${found.length} (${found.join(", ") || "none"}). ` +
        "Refusing to continue: audit_events would not be append-only.",
    );
  }

  return found;
}
