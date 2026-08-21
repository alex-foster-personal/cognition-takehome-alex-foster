// seed/reset.ts
// `npm run db:seed` (and therefore `npm run db:reset`) entrypoint for the dev
// database: seed, then prove the result rather than claim it.
//
// The proof at the end is deliberate. "The triggers are installed" is a claim
// a `sqlite_master` count can make cheaply and wrongly - a trigger can exist
// and still not fire. So this script actually runs an UPDATE and a DELETE
// against audit_events and requires both to throw.

import { applyAuditTriggers } from "@/db/apply-triggers";
import { DB_PATH } from "@/lib/config";
import { createDbConnection } from "@/lib/db";
import { readCounts, runSeed } from "@/seed/seed";

const AUDIT_TRIGGERS = ["audit_events_no_update", "audit_events_no_delete"] as const;

function assertThrows(label: string, action: () => void): void {
  let threw = false;
  try {
    action();
  } catch (error) {
    threw = true;
    console.log(`[db]   ${label} rejected: ${error instanceof Error ? error.message : error}`);
  }
  if (!threw) {
    throw new Error(`[db] audit_events accepted ${label}; the append-only trigger is not enforcing.`);
  }
}

async function main(): Promise<void> {
  const conn = createDbConnection(DB_PATH);
  try {
    applyAuditTriggers(conn.sqlite);

    const { counts } = await runSeed({
      db: conn.db,
      sqlite: conn.sqlite,
      // Dev and demo data keep their generated case ids; the fixed anchor ids
      // exist only for the acceptance oracle (tests/setup/global-setup.ts).
      includeAcceptanceAnchors: false,
    });

    console.log(`[db] seeded ${DB_PATH}`);
    for (const [table, count] of Object.entries(counts)) {
      console.log(`[db]   ${table.padEnd(13)} ${count}`);
    }

    const installed = conn.sqlite
      .prepare(
        "SELECT name FROM sqlite_master WHERE type = 'trigger' AND tbl_name = 'audit_events' ORDER BY name",
      )
      .all() as { name: string }[];
    const names = installed.map((row) => row.name);
    if (names.length !== AUDIT_TRIGGERS.length) {
      throw new Error(
        `[db] expected ${AUDIT_TRIGGERS.length} audit_events triggers, found ${names.length}: ${names.join(", ") || "none"}`,
      );
    }
    console.log(`[db] audit_events triggers: ${names.join(", ")}`);

    // Live proof: the triggers fire, not merely exist.
    const victim = conn.sqlite.prepare("SELECT id FROM audit_events LIMIT 1").get() as
      | { id: string }
      | undefined;
    if (!victim) throw new Error("[db] no audit_events row to test the append-only triggers with.");
    assertThrows("UPDATE", () =>
      conn.sqlite.prepare("UPDATE audit_events SET detail = ? WHERE id = ?").run("tampered", victim.id),
    );
    assertThrows("DELETE", () =>
      conn.sqlite.prepare("DELETE FROM audit_events WHERE id = ?").run(victim.id),
    );

    const after = readCounts(conn.sqlite);
    if (after.audit_events !== counts.audit_events) {
      throw new Error(
        `[db] audit_events changed under the attacks: ${counts.audit_events} -> ${after.audit_events}.`,
      );
    }
    console.log("[db] append-only audit_events verified (UPDATE and DELETE both rejected).");
  } finally {
    conn.sqlite.pragma("wal_checkpoint(TRUNCATE)");
    conn.sqlite.close();
  }
}

// `tsx` transpiles this to CommonJS on Node 20, where top-level await is not
// available - hence the explicit main().catch().
main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.stack ?? error.message : error);
  process.exit(1);
});
