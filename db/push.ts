// db/push.ts
// `npm run db:push`: drop any previous database file, push db/schema.ts with
// drizzle-kit, then apply and verify the append-only audit triggers. Writes no
// seed data - seed/reset.ts does that.

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import { applyAuditTriggers } from "@/db/apply-triggers";
import { DATA_DIR, DB_PATH } from "@/lib/config";

/**
 * Remove the database and its WAL/SHM siblings, but never the directory:
 * `data/` may be a mount or hold other artifacts, and re-seeding on top of an
 * existing file would leave rows the append-only audit triggers forbid
 * deleting.
 */
function removeDatabaseFiles(): void {
  if (!fs.existsSync(DATA_DIR)) return;
  const prefix = path.basename(DB_PATH);
  for (const entry of fs.readdirSync(DATA_DIR)) {
    if (entry.startsWith(prefix))
      fs.rmSync(path.join(DATA_DIR, entry), { force: true });
  }
}

function main(): void {
  // drizzle-kit does not create the parent directory itself; better-sqlite3
  // throws SQLITE_CANTOPEN on a missing directory.
  fs.mkdirSync(DATA_DIR, { recursive: true });
  removeDatabaseFiles();

  // Windows resolves `npx` via a .cmd shim; execFileSync only finds it with a
  // shell (same reason scripts/demo.mjs shells out to `npm` on Windows).
  execFileSync(
    "npx",
    ["drizzle-kit", "push", "--force", "--config", "drizzle.config.ts"],
    {
      stdio: "inherit",
      shell: process.platform === "win32",
    },
  );

  const sqlite = new Database(DB_PATH);
  try {
    const triggers = applyAuditTriggers(sqlite);
    console.log(
      `[db] ${DB_PATH} ready; audit_events triggers: ${triggers.join(", ")}`,
    );
  } finally {
    sqlite.close();
  }
}

main();
