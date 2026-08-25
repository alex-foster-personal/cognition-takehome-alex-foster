// tests/sync/engine.test.ts
// The saga engine's durability contract, proven against a real SQLite journal:
// - if a run succeeds, every step is journaled `done` with a checkpoint
// - if a step fails permanently, every completed step is compensated in
//   reverse order and the run ends `compensated`, never half-applied
// - if the process dies mid-run (simulated here by journal state; proven with
//   a real SIGKILL in crash-resume.test.ts), resume finishes the run without
//   re-executing completed steps
// - if compensation itself throws, the run is `failed` loudly, not swallowed

import { randomUUID } from "node:crypto";
import { asc, eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { syncRuns, syncSteps } from "@/db/schema";
import { copyPristineTestDb, createDbConnection, type DbConnection } from "@/lib/db";
import {
  resumeIncompleteRuns,
  runSaga,
  type Saga,
  type SagaContext,
} from "@/lib/sync/engine";

interface TestCtx extends SagaContext {
  log: string[];
}

function makeSaga(
  overrides: Partial<Record<string, { fail?: number | "always"; failCompensate?: boolean }>> = {},
): { saga: Saga<TestCtx>; calls: string[] } {
  const calls: string[] = [];
  const failures = new Map<string, number>();
  const step = (name: string) => ({
    name,
    async execute(ctx: TestCtx) {
      calls.push(`execute:${name}`);
      const spec = overrides[name];
      if (spec?.fail === "always") throw new Error(`${name} permanent failure`);
      if (typeof spec?.fail === "number") {
        const seen = (failures.get(name) ?? 0) + 1;
        failures.set(name, seen);
        if (seen <= spec.fail) throw new Error(`${name} transient failure ${seen}`);
      }
      ctx.log.push(name);
    },
    async compensate(ctx: TestCtx) {
      calls.push(`compensate:${name}`);
      if (overrides[name]?.failCompensate) throw new Error(`${name} compensation exploded`);
      ctx.log.push(`undo-${name}`);
    },
  });
  return {
    saga: {
      name: "test-saga",
      steps: [step("alpha"), step("beta"), step("gamma")],
      initialContext: () => ({ log: [] }),
    },
    calls,
  };
}

function stepRows(conn: DbConnection, runId: string) {
  return conn.db
    .select()
    .from(syncSteps)
    .where(eq(syncSteps.runId, runId))
    .orderBy(asc(syncSteps.stepIndex))
    .all();
}

describe("saga engine", () => {
  let conn: DbConnection;

  beforeEach(() => {
    conn = createDbConnection(copyPristineTestDb());
  });

  afterEach(() => {
    conn.sqlite.close();
  });

  it("journals every step done with a checkpoint and marks the run succeeded", async () => {
    const { saga } = makeSaga();
    const result = await runSaga(conn, saga);

    expect(result.status).toBe("succeeded");
    const run = conn.db.select().from(syncRuns).where(eq(syncRuns.id, result.runId)).get();
    expect(run?.status).toBe("succeeded");

    const rows = stepRows(conn, result.runId);
    expect(rows.map((r) => [r.stepName, r.status])).toEqual([
      ["alpha", "done"],
      ["beta", "done"],
      ["gamma", "done"],
    ]);
    const lastCheckpoint = JSON.parse(rows[2].checkpointJson as string) as TestCtx;
    expect(lastCheckpoint.log).toEqual(["alpha", "beta", "gamma"]);
  });

  it("retries a transient failure and records the attempt count", async () => {
    const { saga } = makeSaga({ beta: { fail: 2 } });
    const result = await runSaga(conn, saga, { backoffMs: 1 });

    expect(result.status).toBe("succeeded");
    const beta = stepRows(conn, result.runId).find((r) => r.stepName === "beta");
    expect(beta?.attempts).toBe(3);
  });

  it("compensates completed steps in reverse order on a permanent failure", async () => {
    const { saga, calls } = makeSaga({ gamma: { fail: "always" } });
    const result = await runSaga(conn, saga, { backoffMs: 1, maxAttempts: 2 });

    expect(result.status).toBe("compensated");
    const compensations = calls.filter((c) => c.startsWith("compensate:"));
    expect(compensations).toEqual(["compensate:beta", "compensate:alpha"]);

    const rows = stepRows(conn, result.runId);
    expect(rows.map((r) => [r.stepName, r.status])).toEqual([
      ["alpha", "compensated"],
      ["beta", "compensated"],
      ["gamma", "failed"],
    ]);
    const run = conn.db.select().from(syncRuns).where(eq(syncRuns.id, result.runId)).get();
    expect(run?.status).toBe("compensated");
    expect(run?.error).toContain("gamma");
  });

  it("marks the run failed and rethrows when compensation itself throws", async () => {
    const { saga } = makeSaga({ gamma: { fail: "always" }, beta: { failCompensate: true } });
    await expect(runSaga(conn, saga, { backoffMs: 1, maxAttempts: 1 })).rejects.toThrow(
      /compensation failed/,
    );
    const run = conn.db.select().from(syncRuns).all()[0];
    expect(run.status).toBe("failed");
    expect(run.error).toContain("beta compensation exploded");
  });

  it("resumes a crashed run from the last checkpoint without re-executing done steps", async () => {
    // Simulate a process that died after journaling alpha done: a running run
    // whose journal holds one done step with a checkpoint.
    const { saga, calls } = makeSaga();
    const runId = randomUUID();
    conn.db
      .insert(syncRuns)
      .values({ id: runId, sagaName: saga.name, status: "running", startedAt: "2026-08-25T00:00:00.000Z" })
      .run();
    conn.db
      .insert(syncSteps)
      .values({
        id: randomUUID(),
        runId,
        stepIndex: 0,
        stepName: "alpha",
        status: "done",
        checkpointJson: JSON.stringify({ log: ["alpha"] }),
        startedAt: "2026-08-25T00:00:00.000Z",
        finishedAt: "2026-08-25T00:00:00.500Z",
      })
      .run();

    const results = await resumeIncompleteRuns(conn, saga);
    expect(results).toHaveLength(1);
    expect(results[0].status).toBe("succeeded");
    // alpha was NOT re-executed; beta and gamma were.
    expect(calls).toEqual(["execute:beta", "execute:gamma"]);

    const finalCheckpoint = JSON.parse(
      stepRows(conn, runId).find((r) => r.stepName === "gamma")?.checkpointJson as string,
    ) as TestCtx;
    expect(finalCheckpoint.log).toEqual(["alpha", "beta", "gamma"]);
  });

  it("re-executes a step the journal shows started but not done (died mid-step)", async () => {
    const { saga, calls } = makeSaga();
    const runId = randomUUID();
    conn.db
      .insert(syncRuns)
      .values({ id: runId, sagaName: saga.name, status: "running", startedAt: "2026-08-25T00:00:00.000Z" })
      .run();
    conn.db
      .insert(syncSteps)
      .values({
        id: randomUUID(),
        runId,
        stepIndex: 0,
        stepName: "alpha",
        status: "started",
        startedAt: "2026-08-25T00:00:00.000Z",
      })
      .run();

    const results = await resumeIncompleteRuns(conn, saga);
    expect(results[0].status).toBe("succeeded");
    expect(calls[0]).toBe("execute:alpha");
    // The orphaned attempt is journaled truthfully, not silently overwritten.
    const alphaRows = stepRows(conn, runId).filter((r) => r.stepName === "alpha");
    expect(alphaRows.map((r) => r.status).sort()).toEqual(["done", "failed"]);
  });

  it("leaves other sagas' running rows alone", async () => {
    const { saga } = makeSaga();
    conn.db
      .insert(syncRuns)
      .values({ id: randomUUID(), sagaName: "some-other-saga", status: "running", startedAt: "2026-08-25T00:00:00.000Z" })
      .run();
    const results = await resumeIncompleteRuns(conn, saga);
    expect(results).toHaveLength(0);
  });
});
