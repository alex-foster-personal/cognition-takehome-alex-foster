// tests/sync/crash-resume.test.ts
// The headline durability proof: a REAL process, really SIGKILLed mid-sync,
// really resumed. No simulation - the CLI child dies at an injected crash
// point, and resume completes the run from the journal.
//
// Two crash points, because they prove different halves of the contract:
// - after upsert-cases is journaled done: resume must SKIP the upsert and
//   only run the remaining step (checkpoint recovery)
// - inside upsert-cases, before its journal write: resume must RE-EXECUTE the
//   upsert, and idempotent deterministic ids must make that a no-op instead
//   of a duplicated book (idempotent re-execution)

import { spawn } from "node:child_process";
import path from "node:path";
import { count, eq, like } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { kycCases, syncRuns, syncState, syncSteps } from "@/db/schema";
import { copyPristineTestDb, createDbConnection, type DbConnection } from "@/lib/db";
import { resumeIncompleteRuns } from "@/lib/sync/engine";
import { buildEstateSyncSaga, ESTATE_CURSOR_KEY } from "@/lib/sync/estate-sync";
import { startEstateApi, type EstateApiHandle } from "@/mocks/estate-api/server";

const TSX_BIN = path.join(process.cwd(), "node_modules", ".bin", "tsx");
const CLI = path.join(process.cwd(), "lib", "sync", "cli.ts");

/**
 * Run the CLI child until the chaos hook SIGKILLs it. tsx's bin wrapper runs
 * node as an inner child, so the kill can surface either as signal SIGKILL
 * (direct) or as exit code 137 (128 + SIGKILL, forwarded by the wrapper) -
 * `killed` is true for both and false for any clean exit.
 */
function runCliUntilKilled(args: string[]): Promise<{ killed: boolean }> {
  return new Promise((resolve, reject) => {
    const child = spawn(TSX_BIN, [CLI, ...args], { cwd: process.cwd(), stdio: "ignore" });
    const timeout = setTimeout(() => {
      child.kill();
      reject(new Error("CLI child did not exit within 30s - crash hook never fired?"));
    }, 30_000);
    child.on("error", reject);
    child.on("exit", (code, signal) => {
      clearTimeout(timeout);
      resolve({ killed: signal === "SIGKILL" || code === 137 });
    });
  });
}

describe("crash and resume (real SIGKILL)", () => {
  let conn: DbConnection;
  let dbPath: string;
  let api: EstateApiHandle;

  beforeEach(async () => {
    dbPath = copyPristineTestDb();
    api = await startEstateApi();
    conn = createDbConnection(dbPath);
  });

  afterEach(async () => {
    conn.sqlite.close();
    await api.close();
  });

  function syncedCaseCount(): number {
    return conn.db.select({ n: count() }).from(kycCases).where(like(kycCases.id, "case-est-%")).get()!.n;
  }

  function cursor(): string | undefined {
    return conn.db.select().from(syncState).where(eq(syncState.key, ESTATE_CURSOR_KEY)).get()?.value;
  }

  it("killed AFTER the upsert checkpoint: resume finishes the cursor step without re-upserting", async () => {
    const { killed } = await runCliUntilKilled([
      "run", "--db", dbPath, "--api", api.url, "--limit", "25", "--crash-after", "upsert-cases",
    ]);
    expect(killed).toBe(true);

    // The corpse: rows applied, cursor NOT advanced, run still `running`.
    expect(syncedCaseCount()).toBe(25);
    expect(cursor()).toBeUndefined();
    const orphan = conn.db.select().from(syncRuns).where(eq(syncRuns.status, "running")).all();
    expect(orphan).toHaveLength(1);

    const saga = buildEstateSyncSaga({ apiUrl: api.url, limit: 25 });
    let upsertRan = false;
    const upsert = saga.steps.find((s) => s.name === "upsert-cases")!;
    const originalExecute = upsert.execute.bind(upsert);
    upsert.execute = async (ctx, c) => {
      upsertRan = true;
      return originalExecute(ctx, c);
    };

    const results = await resumeIncompleteRuns(conn, saga);
    expect(results).toHaveLength(1);
    expect(results[0].status).toBe("succeeded");
    expect(upsertRan).toBe(false);
    expect(syncedCaseCount()).toBe(25);
    expect(cursor()).toBe("25");
  });

  it("killed INSIDE the upsert step: resume re-executes it and idempotency prevents duplicates", async () => {
    const { killed } = await runCliUntilKilled([
      "run", "--db", dbPath, "--api", api.url, "--limit", "25", "--crash-in", "upsert-cases",
    ]);
    expect(killed).toBe(true);

    // The corpse: rows applied but the step never journaled done.
    expect(syncedCaseCount()).toBe(25);
    const run = conn.db.select().from(syncRuns).where(eq(syncRuns.status, "running")).all()[0];
    const upsertRow = conn.db
      .select()
      .from(syncSteps)
      .where(eq(syncSteps.runId, run.id))
      .all()
      .find((r) => r.stepName === "upsert-cases");
    expect(upsertRow?.status).toBe("started");

    const saga = buildEstateSyncSaga({ apiUrl: api.url, limit: 25 });
    const results = await resumeIncompleteRuns(conn, saga);
    expect(results[0].status).toBe("succeeded");
    // Re-executed, not duplicated: still exactly 25 synced cases.
    expect(syncedCaseCount()).toBe(25);
    expect(cursor()).toBe("25");
  });
});
