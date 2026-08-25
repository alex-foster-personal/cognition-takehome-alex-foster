// seed/reset.ts
// `npm run db:seed` (and therefore `npm run db:reset`) entrypoint for the dev
// database: seed, then prove the result rather than claim it.
//
// The proof at the end is deliberate. "The triggers are installed" is a claim
// a `sqlite_master` count can make cheaply and wrongly - a trigger can exist
// and still not fire. So this script actually runs an UPDATE and a DELETE
// against each append-only table and requires both to throw.
//
// Two tables are proved, one per app on this scaffold: audit_events (KYC) and
// refund_audit_events (refunds).

import type Database from "better-sqlite3";

import {
  AUDIT_TRIGGER_NAMES,
  REFUND_AUDIT_TRIGGER_NAMES,
  applyAuditTriggers,
  applyRefundAuditTriggers,
} from "@/db/apply-triggers";
import { DB_PATH } from "@/lib/config";
import { createDbConnection } from "@/lib/db";
import { runSeed } from "@/seed/seed";

function assertThrows(table: string, label: string, action: () => void): void {
  let threw = false;
  try {
    action();
  } catch (error) {
    threw = true;
    console.log(
      `[db]   ${table} ${label} rejected: ${error instanceof Error ? error.message : error}`,
    );
  }
  if (!threw) {
    throw new Error(
      `[db] ${table} accepted ${label}; the append-only trigger is not enforcing.`,
    );
  }
}

/**
 * Count the installed triggers, then attack the table for real. Returns the
 * row count so the caller can prove nothing moved under the attacks.
 */
function proveAppendOnly(
  sqlite: Database.Database,
  table: string,
  expected: readonly string[],
): number {
  const names = (
    sqlite
      .prepare(
        "SELECT name FROM sqlite_master WHERE type = 'trigger' AND tbl_name = ? ORDER BY name",
      )
      .all(table) as { name: string }[]
  ).map((row) => row.name);
  if (names.length !== expected.length) {
    throw new Error(
      `[db] expected ${expected.length} ${table} triggers, found ${names.length}: ${names.join(", ") || "none"}`,
    );
  }
  console.log(`[db] ${table} triggers: ${names.join(", ")}`);

  const victim = sqlite.prepare(`SELECT id FROM ${table} LIMIT 1`).get() as
    { id: string } | undefined;
  if (!victim) {
    throw new Error(
      `[db] no ${table} row to test the append-only triggers with.`,
    );
  }
  assertThrows(table, "UPDATE", () =>
    sqlite
      .prepare(`UPDATE ${table} SET detail = ? WHERE id = ?`)
      .run("tampered", victim.id),
  );
  assertThrows(table, "DELETE", () =>
    sqlite.prepare(`DELETE FROM ${table} WHERE id = ?`).run(victim.id),
  );

  return (
    sqlite.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get() as { n: number }
  ).n;
}

async function main(): Promise<void> {
  const conn = createDbConnection(DB_PATH);
  try {
    applyAuditTriggers(conn.sqlite);
    applyRefundAuditTriggers(conn.sqlite);

    const { counts, refundCounts } = await runSeed({
      db: conn.db,
      sqlite: conn.sqlite,
      // Dev and demo data keep their generated case ids; the fixed anchor ids
      // exist only for the acceptance oracle (tests/setup/global-setup.ts).
      includeAcceptanceAnchors: false,
    });

    console.log(`[db] seeded ${DB_PATH}`);
    for (const [table, count] of [
      ...Object.entries(counts),
      ...Object.entries(refundCounts),
    ]) {
      console.log(`[db]   ${table.padEnd(20)} ${count}`);
    }

    // Live proof: the triggers fire, not merely exist.
    const auditAfter = proveAppendOnly(
      conn.sqlite,
      "audit_events",
      AUDIT_TRIGGER_NAMES,
    );
    const refundAuditAfter = proveAppendOnly(
      conn.sqlite,
      "refund_audit_events",
      REFUND_AUDIT_TRIGGER_NAMES,
    );

    if (
      auditAfter !== counts.audit_events ||
      refundAuditAfter !== refundCounts.refund_audit_events
    ) {
      throw new Error(
        "[db] an append-only table changed under the attacks: " +
          `audit_events ${counts.audit_events} -> ${auditAfter}, ` +
          `refund_audit_events ${refundCounts.refund_audit_events} -> ${refundAuditAfter}.`,
      );
    }
    console.log(
      "[db] append-only audit_events and refund_audit_events verified (UPDATE and DELETE both rejected).",
    );
  } finally {
    conn.sqlite.pragma("wal_checkpoint(TRUNCATE)");
    conn.sqlite.close();
  }
}

// `tsx` transpiles this to CommonJS on Node 20, where top-level await is not
// available - hence the explicit main().catch().
main().catch((error: unknown) => {
  console.error(
    error instanceof Error ? (error.stack ?? error.message) : error,
  );
  process.exit(1);
});
