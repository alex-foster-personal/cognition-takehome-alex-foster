// db/push.ts
// `npm run db:push`: create the database directory, push db/schema.ts with
// drizzle-kit, then apply and verify the append-only audit triggers. Writes no
// seed data - seed/** belongs to S2a.
//
// Ownership: S2a owns this file after S1 merges.

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import Database from "better-sqlite3";
import { applyAuditTriggers } from "@/db/apply-triggers";
import { DATA_DIR, DB_PATH } from "@/lib/config";

function main(): void {
  // drizzle-kit does not create the parent directory itself; better-sqlite3
  // throws SQLITE_CANTOPEN on a missing directory.
  fs.mkdirSync(DATA_DIR, { recursive: true });

  execFileSync("npx", ["drizzle-kit", "push", "--force", "--config", "drizzle.config.ts"], {
    stdio: "inherit",
  });

  const sqlite = new Database(DB_PATH);
  try {
    const triggers = applyAuditTriggers(sqlite);
    console.log(`[db] ${DB_PATH} ready; audit_events triggers: ${triggers.join(", ")}`);
  } finally {
    sqlite.close();
  }
}

main();
