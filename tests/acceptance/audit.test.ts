// tests/acceptance/audit.test.ts
// Oracle tests for CONTRACT.md criteria 4, 5, and 10 (the audit trail's
// mutation-count, append-only, and ordering guarantees). Imports ONLY from
// contracts/harness-resolver.ts and contracts/types.ts.

import { describe, expect, it } from "vitest";
import { getBackend } from "@/contracts/harness-resolver";

const backend = getBackend();
const hasRawAuditCapability = typeof backend.attemptRawAuditMutation === "function";

describe("criterion 4: every mutation writes exactly one audit event", () => {
  it("decideCase increases the case's audit event count by exactly one", async () => {
    const before = await backend.listAuditEvents({ caseId: "case-fresh-open" });
    await backend.decideCase({
      caseId: "case-fresh-open",
      action: "reject",
      reason: "insufficient documentation",
      actingUserId: "analyst-1",
      actingRole: "analyst",
    });
    const after = await backend.listAuditEvents({ caseId: "case-fresh-open" });
    expect(after.length - before.length).toBe(1);
  });
});

describe("criterion 5: audit_events is append-only", () => {
  // CAPABILITY-CONDITIONAL, as instructed by BUILD-PLAN.md section 5-P2b:
  // this in-memory reference backend has no raw DB to attack, so it never
  // implements attemptRawAuditMutation() and this test skips itself here.
  // It activates automatically the moment contracts/harness-resolver.ts
  // registers a SQLite-backed backend that exposes the capability (P2a's
  // append-only trigger, per BUILD-PLAN.md section 2).
  it.skipIf(!hasRawAuditCapability)(
    "[SQLite-only, skipped against the in-memory reference backend] a raw UPDATE/DELETE against audit_events is rejected by the DB-level trigger",
    async () => {
      await expect(backend.attemptRawAuditMutation!()).rejects.toThrow();
    },
  );

  it("the KycBackend interface itself exposes no update/delete method for audit_events", () => {
    const surface = backend as unknown as Record<string, unknown>;
    expect(surface.updateAuditEvent).toBeUndefined();
    expect(surface.deleteAuditEvent).toBeUndefined();
  });
});

describe("criterion 10: listAuditEvents(caseId) reflects every decision, ordered ascending", () => {
  it("returns at least N events for N decisions, in createdAt-ascending order", async () => {
    const caseId = "case-query-target";
    await backend.decideCase({
      caseId,
      action: "escalate",
      reason: "first pass review",
      actingUserId: "analyst-1",
      actingRole: "analyst",
    });
    await backend.decideCase({
      caseId,
      action: "approve",
      reason: "supervisor cleared it",
      actingUserId: "supervisor-1",
      actingRole: "supervisor",
    });

    const events = await backend.listAuditEvents({ caseId });
    const decisionEvents = events.filter((e) => e.eventType === "decision_made");
    expect(decisionEvents.length).toBeGreaterThanOrEqual(2);
    for (let i = 1; i < events.length; i += 1) {
      expect(events[i].createdAt >= events[i - 1].createdAt).toBe(true);
    }
  });
});
