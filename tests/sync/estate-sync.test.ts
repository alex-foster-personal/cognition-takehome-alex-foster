// tests/sync/estate-sync.test.ts
// The estate sync saga against a LIVE mock estate API with fault injection.
// These are the durability evals the sync lane exists for:
// - transient outages are retried through, not surfaced
// - a broken transfer (socket cut mid-body) is survived the same way
// - a permanent failure AFTER the upsert (4 of 5 steps done) rewinds the
//   upsert and the cursor completely - pre-existing rows restored byte for
//   byte, fresh rows deleted, cursor untouched
// - re-running a page is a no-op, not a duplicate book

import { count, eq, like } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { applicants, kycCases, syncState } from "@/db/schema";
import { copyPristineTestDb, createDbConnection, type DbConnection } from "@/lib/db";
import { runSaga } from "@/lib/sync/engine";
import {
  buildEstateSyncSaga,
  ESTATE_CURSOR_KEY,
  localIdsFor,
} from "@/lib/sync/estate-sync";
import { startEstateApi, type EstateApiHandle } from "@/mocks/estate-api/server";

async function armChaos(apiUrl: string, config: Record<string, unknown>): Promise<void> {
  const response = await fetch(`${apiUrl}/chaos`, { method: "POST", body: JSON.stringify(config) });
  if (!response.ok) throw new Error(`failed to arm chaos: ${response.status}`);
}

function syncedCaseCount(conn: DbConnection): number {
  return conn.db.select({ n: count() }).from(kycCases).where(like(kycCases.id, "case-est-%")).get()!.n;
}

function cursorValue(conn: DbConnection): string | undefined {
  return conn.db.select().from(syncState).where(eq(syncState.key, ESTATE_CURSOR_KEY)).get()?.value;
}

describe("estate sync saga (live mock API)", () => {
  let conn: DbConnection;
  let api: EstateApiHandle;

  beforeEach(async () => {
    conn = createDbConnection(copyPristineTestDb());
    api = await startEstateApi();
  });

  afterEach(async () => {
    conn.sqlite.close();
    await api.close();
  });

  it("syncs a page, transforms wire shapes, and advances the durable cursor", async () => {
    const saga = buildEstateSyncSaga({ apiUrl: api.url, limit: 50 });
    const result = await runSaga(conn, saga);

    expect(result.status).toBe("succeeded");
    expect(syncedCaseCount(conn)).toBe(50);
    expect(cursorValue(conn)).toBe("50");

    const { applicantId, caseId } = localIdsFor("est-0001");
    const applicant = conn.db.select().from(applicants).where(eq(applicants.id, applicantId)).get();
    const kycCase = conn.db.select().from(kycCases).where(eq(kycCases.id, caseId)).get();
    expect(applicant?.fullName).toMatch(/^\S+ \S+$/);
    expect(["low", "medium", "high"]).toContain(kycCase?.riskLevel);
    expect(kycCase?.applicantId).toBe(applicantId);
  });

  it("continues from the durable cursor on the next run instead of re-reading page one", async () => {
    const saga = buildEstateSyncSaga({ apiUrl: api.url, limit: 50 });
    await runSaga(conn, saga);
    await runSaga(conn, saga);
    expect(syncedCaseCount(conn)).toBe(100);
    expect(cursorValue(conn)).toBe("100");
  });

  it("retries through a transient outage without surfacing it", async () => {
    await armChaos(api.url, { mode: "fail_next", count: 2 });
    const saga = buildEstateSyncSaga({ apiUrl: api.url, limit: 25 });
    const result = await runSaga(conn, saga, { backoffMs: 1 });
    expect(result.status).toBe("succeeded");
    expect(syncedCaseCount(conn)).toBe(25);
  });

  it("survives the socket being cut mid-response body", async () => {
    await armChaos(api.url, { mode: "drop" });
    const saga = buildEstateSyncSaga({ apiUrl: api.url, limit: 25 });
    // Heal the API after the first broken transfer so the retry can land.
    const original = saga.steps[0].execute.bind(saga.steps[0]);
    let attempts = 0;
    saga.steps[0].execute = async (ctx, c) => {
      attempts += 1;
      if (attempts === 2) await armChaos(ctx.apiUrl, { mode: "none" });
      return original(ctx, c);
    };
    const result = await runSaga(conn, saga, { backoffMs: 1 });
    expect(result.status).toBe("succeeded");
    expect(attempts).toBeGreaterThan(1);
    expect(syncedCaseCount(conn)).toBe(25);
  });

  it("compensates nothing when the API is down outright - and applies nothing", async () => {
    await armChaos(api.url, { mode: "fail_next", count: 99 });
    const saga = buildEstateSyncSaga({ apiUrl: api.url, limit: 25 });
    const result = await runSaga(conn, saga, { backoffMs: 1, maxAttempts: 2 });
    expect(result.status).toBe("compensated");
    expect(syncedCaseCount(conn)).toBe(0);
    expect(cursorValue(conn)).toBeUndefined();
  });

  it("rewinds the upsert and cursor when the final step fails after 4 of 5 steps", async () => {
    // Pre-existing row the sync will overwrite: compensation must restore it
    // exactly, while deleting the 24 rows the sync freshly inserted.
    const { applicantId, caseId } = localIdsFor("est-0001");
    const priorApplicant = {
      id: applicantId,
      fullName: "Pre Existing",
      dateOfBirth: "1970-01-01",
      nationality: "GB",
      email: "pre.existing@example.net",
    };
    const priorCase = {
      id: caseId,
      applicantId,
      status: "open" as const,
      riskLevel: "low" as const,
      assignedTo: null,
      documentCount: 1,
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
      slaDueAt: "2026-01-15T00:00:00.000Z",
    };
    conn.db.insert(applicants).values(priorApplicant).run();
    conn.db.insert(kycCases).values(priorCase).run();

    const saga = buildEstateSyncSaga({ apiUrl: api.url, limit: 25 });
    const finalStep = saga.steps[saga.steps.length - 1];
    expect(finalStep.name).toBe("advance-cursor");
    finalStep.execute = async () => {
      throw new Error("injected permanent failure in advance-cursor");
    };

    const result = await runSaga(conn, saga, { backoffMs: 1, maxAttempts: 2 });
    expect(result.status).toBe("compensated");

    // Fresh rows are gone; the pre-existing pair is restored byte for byte.
    expect(syncedCaseCount(conn)).toBe(1);
    expect(
      conn.db.select().from(applicants).where(eq(applicants.id, applicantId)).get(),
    ).toEqual(priorApplicant);
    expect(conn.db.select().from(kycCases).where(eq(kycCases.id, caseId)).get()).toEqual(
      priorCase,
    );
    expect(cursorValue(conn)).toBeUndefined();
  });
});
