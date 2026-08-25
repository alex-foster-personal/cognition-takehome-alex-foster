// lib/sync/cli.ts
// Agent-native entrypoint for the durable sync. Everything the sync can do is
// reachable from here - no UI-only path.
//
//   npm run sync                     resume any interrupted run, then sync one page
//   npx tsx lib/sync/cli.ts resume   resume interrupted runs only
//   npm run sync:status              print the run journal
//
// Flags: --db <path> --api <url> --limit <n>
// Chaos flags (tests/sync/crash-resume.test.ts only): --crash-in <step>,
// --crash-after <step> - SIGKILL the process at the two interesting points.

import { desc } from "drizzle-orm";
import { syncRuns } from "@/db/schema";
import { DB_PATH } from "@/lib/config";
import { createDbConnection } from "@/lib/db";
import { resumeIncompleteRuns, runSaga, type SagaRunResult } from "@/lib/sync/engine";
import { buildEstateSyncSaga } from "@/lib/sync/estate-sync";

const DEFAULT_API_URL = "http://127.0.0.1:3702";
const DEFAULT_PAGE_LIMIT = 50;

function readFlag(name: string): string | undefined {
  const index = process.argv.indexOf(`--${name}`);
  if (index === -1) return undefined;
  const value = process.argv[index + 1];
  if (value === undefined || value.startsWith("--")) {
    throw new Error(`--${name} requires a value`);
  }
  return value;
}

function report(kind: string, result: SagaRunResult): void {
  const suffix = result.error ? ` (${result.error})` : "";
  console.log(`[sync] ${kind} run ${result.runId}: ${result.status}${suffix}`);
}

async function main(): Promise<void> {
  const command = process.argv[2];
  if (!["run", "resume", "status"].includes(command)) {
    throw new Error(`usage: cli.ts <run|resume|status> [--db path] [--api url] [--limit n]`);
  }

  const conn = createDbConnection(readFlag("db") ?? DB_PATH);
  const saga = buildEstateSyncSaga({
    apiUrl: readFlag("api") ?? DEFAULT_API_URL,
    limit: Number(readFlag("limit") ?? DEFAULT_PAGE_LIMIT),
  });
  const chaos = { crashInStep: readFlag("crash-in"), crashAfterStep: readFlag("crash-after") };

  try {
    if (command === "status") {
      const runs = conn.db.select().from(syncRuns).orderBy(desc(syncRuns.startedAt)).limit(20).all();
      if (runs.length === 0) {
        console.log("[sync] journal is empty - no runs yet");
        return;
      }
      for (const run of runs) {
        console.log(
          `[sync] ${run.startedAt}  ${run.status.padEnd(11)} ${run.id}` +
            (run.error ? `  ${run.error}` : ""),
        );
      }
      return;
    }

    const resumed = await resumeIncompleteRuns(conn, saga, chaos);
    for (const result of resumed) report("resumed", result);

    let failed = resumed.some((r) => r.status !== "succeeded");
    if (command === "run") {
      const result = await runSaga(conn, saga, chaos);
      report("new", result);
      failed = failed || result.status !== "succeeded";
    }
    if (failed) process.exitCode = 1;
  } finally {
    conn.sqlite.close();
  }
}

main().catch((err) => {
  console.error(`[sync] fatal: ${err instanceof Error ? err.message : String(err)}`);
  process.exit(1);
});
