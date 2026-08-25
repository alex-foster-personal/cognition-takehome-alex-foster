// lib/sync/engine.ts
// A journaled saga engine: durable execution on the app's own SQLite.
//
// The property this file exists to provide: a sync run killed at ANY point -
// mid-step, between a step and its journal write, between steps - loses
// nothing. On restart, resumeIncompleteRuns() picks the run up from its
// journal (db/schema.ts: sync_runs / sync_steps) and either finishes it or
// rewinds it. tests/sync/crash-resume.test.ts proves this by SIGKILLing a
// real child process at injected crash points.
//
// Semantics (deliberately Temporal-shaped, without the Temporal dependency):
// - Steps run strictly in order. Each journals `started` before executing and
//   `done` (with a JSON context checkpoint) after.
// - Transient step failures retry up to maxAttempts with linear backoff.
// - A step that fails permanently triggers compensation of every completed
//   step in REVERSE order; the run ends `compensated`, never half-applied.
// - A crash between execute and the `done` journal write means the step may
//   re-execute on resume. Every step MUST therefore be idempotent; this is
//   the same contract Temporal activities carry, and tests/sync/ exercises it.
// - A compensation that itself throws marks the run `failed` and rethrows:
//   that state needs a human, and pretending otherwise would hide it.
//
// Chaos hooks: crashInStep / crashAfterStep SIGKILL the process at the two
// interesting points. They exist only for the chaos tests and the CLI's
// --crash-* flags; production callers simply never pass them.

import { randomUUID } from "node:crypto";
import { and, asc, eq } from "drizzle-orm";
import { syncRuns, syncSteps } from "@/db/schema";
import type { DbConnection } from "@/lib/db";

export type SagaContext = Record<string, unknown>;

export interface SagaStep<Ctx extends SagaContext> {
  name: string;
  execute(ctx: Ctx, conn: DbConnection): Promise<void>;
  compensate(ctx: Ctx, conn: DbConnection): Promise<void>;
}

export interface Saga<Ctx extends SagaContext> {
  name: string;
  steps: SagaStep<Ctx>[];
  initialContext(): Ctx;
}

export interface SagaOptions {
  maxAttempts?: number;
  backoffMs?: number;
  /** Chaos hook: SIGKILL after this step executes but BEFORE its `done` journal write. */
  crashInStep?: string;
  /** Chaos hook: SIGKILL immediately AFTER this step's `done` journal write. */
  crashAfterStep?: string;
}

export interface SagaRunResult {
  runId: string;
  status: "succeeded" | "compensated";
  /** The permanent step failure that triggered compensation, when compensated. */
  error?: string;
}

const DEFAULTS = { maxAttempts: 3, backoffMs: 50 };

//----- journal helpers -----------------------------------------------------

function now(): string {
  return new Date().toISOString();
}

function journalStepStart(
  conn: DbConnection,
  runId: string,
  stepIndex: number,
  stepName: string,
): string {
  const id = randomUUID();
  conn.db
    .insert(syncSteps)
    .values({ id, runId, stepIndex, stepName, status: "started", startedAt: now() })
    .run();
  return id;
}

function journalStepDone(conn: DbConnection, stepRowId: string, attempts: number, ctx: SagaContext): void {
  conn.db
    .update(syncSteps)
    .set({ status: "done", attempts, checkpointJson: JSON.stringify(ctx), finishedAt: now() })
    .where(eq(syncSteps.id, stepRowId))
    .run();
}

function journalStepFailed(conn: DbConnection, stepRowId: string, attempts: number, error: string): void {
  conn.db
    .update(syncSteps)
    .set({ status: "failed", attempts, error, finishedAt: now() })
    .where(eq(syncSteps.id, stepRowId))
    .run();
}

function finishRun(
  conn: DbConnection,
  runId: string,
  status: "succeeded" | "compensated" | "failed",
  error?: string,
): void {
  conn.db
    .update(syncRuns)
    .set({ status, error: error ?? null, finishedAt: now() })
    .where(eq(syncRuns.id, runId))
    .run();
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function chaosKill(): never {
  process.kill(process.pid, "SIGKILL");
  // Unreachable, but SIGKILL is asynchronous from the JS engine's view.
  throw new Error("lib/sync/engine.ts: chaos SIGKILL did not terminate the process");
}

//----- execution -----------------------------------------------------------

async function executeWithRetry<Ctx extends SagaContext>(
  conn: DbConnection,
  step: SagaStep<Ctx>,
  ctx: Ctx,
  opts: Required<Pick<SagaOptions, "maxAttempts" | "backoffMs">>,
): Promise<{ ok: true; attempts: number } | { ok: false; attempts: number; error: string }> {
  let lastError = "";
  for (let attempt = 1; attempt <= opts.maxAttempts; attempt++) {
    try {
      await step.execute(ctx, conn);
      return { ok: true, attempts: attempt };
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err);
      if (attempt < opts.maxAttempts) await sleep(opts.backoffMs * attempt);
    }
  }
  return { ok: false, attempts: opts.maxAttempts, error: lastError };
}

async function compensateCompleted<Ctx extends SagaContext>(
  conn: DbConnection,
  saga: Saga<Ctx>,
  runId: string,
  ctx: Ctx,
  completedIndexes: number[],
): Promise<void> {
  for (const stepIndex of [...completedIndexes].sort((a, b) => b - a)) {
    const step = saga.steps[stepIndex];
    await step.compensate(ctx, conn);
    conn.db
      .update(syncSteps)
      .set({ status: "compensated", finishedAt: now() })
      .where(and(eq(syncSteps.runId, runId), eq(syncSteps.stepIndex, stepIndex)))
      .run();
  }
}

async function executeFrom<Ctx extends SagaContext>(
  conn: DbConnection,
  saga: Saga<Ctx>,
  runId: string,
  startIndex: number,
  ctx: Ctx,
  options: SagaOptions,
): Promise<SagaRunResult> {
  const opts = { ...DEFAULTS, ...options };
  for (let i = startIndex; i < saga.steps.length; i++) {
    const step = saga.steps[i];
    const stepRowId = journalStepStart(conn, runId, i, step.name);
    const result = await executeWithRetry(conn, step, ctx, opts);
    if (!result.ok) {
      journalStepFailed(conn, stepRowId, result.attempts, result.error);
      const completed = Array.from({ length: i }, (_, k) => k);
      try {
        await compensateCompleted(conn, saga, runId, ctx, completed);
      } catch (compErr) {
        const message =
          `compensation failed while rewinding "${saga.name}" after step "${step.name}" failed: ` +
          (compErr instanceof Error ? compErr.message : String(compErr));
        finishRun(conn, runId, "failed", message);
        throw new Error(message);
      }
      finishRun(conn, runId, "compensated", `step "${step.name}" failed permanently: ${result.error}`);
      return { runId, status: "compensated", error: result.error };
    }
    if (options.crashInStep === step.name) chaosKill();
    journalStepDone(conn, stepRowId, result.attempts, ctx);
    if (options.crashAfterStep === step.name) chaosKill();
  }
  finishRun(conn, runId, "succeeded");
  return { runId, status: "succeeded" };
}

//----- public API ----------------------------------------------------------

/** Start a fresh journaled run of the saga. */
export async function runSaga<Ctx extends SagaContext>(
  conn: DbConnection,
  saga: Saga<Ctx>,
  options: SagaOptions = {},
): Promise<SagaRunResult> {
  const runId = randomUUID();
  conn.db
    .insert(syncRuns)
    .values({ id: runId, sagaName: saga.name, status: "running", startedAt: now() })
    .run();
  return executeFrom(conn, saga, runId, 0, saga.initialContext(), options);
}

/**
 * Recover every run the journal shows as still `running` - i.e. runs whose
 * process died. Forward recovery: rebuild the context from the last `done`
 * step's checkpoint and continue from the first step without a `done` row.
 * A step the journal shows `started` but not `done` crashed mid-execute and
 * is re-executed - the idempotency contract in the header makes that safe.
 */
export async function resumeIncompleteRuns<Ctx extends SagaContext>(
  conn: DbConnection,
  saga: Saga<Ctx>,
  options: SagaOptions = {},
): Promise<SagaRunResult[]> {
  const incomplete = conn.db
    .select()
    .from(syncRuns)
    .where(and(eq(syncRuns.status, "running"), eq(syncRuns.sagaName, saga.name)))
    .all();

  const results: SagaRunResult[] = [];
  for (const run of incomplete) {
    const rows = conn.db
      .select()
      .from(syncSteps)
      .where(eq(syncSteps.runId, run.id))
      .orderBy(asc(syncSteps.stepIndex))
      .all();
    const doneRows = rows.filter((r) => r.status === "done");
    const lastDone = doneRows[doneRows.length - 1];
    if (lastDone && lastDone.checkpointJson === null) {
      throw new Error(
        `lib/sync/engine.ts: run ${run.id} has a done step with no checkpoint - journal is corrupt, refusing to resume`,
      );
    }
    const ctx = lastDone
      ? (JSON.parse(lastDone.checkpointJson as string) as Ctx)
      : saga.initialContext();
    const resumeIndex = lastDone ? lastDone.stepIndex + 1 : 0;
    // Any orphaned `started` row at resumeIndex belongs to the crashed
    // attempt; mark it failed so the journal reads truthfully, then re-run.
    for (const orphan of rows.filter((r) => r.status === "started")) {
      journalStepFailed(conn, orphan.id, orphan.attempts, "process died mid-step (recovered by resume)");
    }
    results.push(await executeFrom(conn, saga, run.id, resumeIndex, ctx, options));
  }
  return results;
}
