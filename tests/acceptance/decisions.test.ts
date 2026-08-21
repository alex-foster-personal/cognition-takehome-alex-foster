// tests/acceptance/decisions.test.ts
// Oracle tests for CONTRACT.md criteria 1, 2, 3, and the general form of 7,
// plus decideCase's own "unknown id fails loudly" requirement. Imports ONLY
// from contracts/harness-resolver.ts and contracts/types.ts - never from app
// internals (BUILD-PLAN.md section 2, GATE A).

import { describe, expect, it } from "vitest";
import { getBackend } from "@/contracts/harness-resolver";

const backend = getBackend();

describe("criterion 1: decideCase requires a non-empty reason", () => {
  it.each(["", "   "])("rejects reason %j loudly and writes no rows", async (reason) => {
    const before = await backend.listAuditEvents({ caseId: "case-fresh-open" });
    await expect(
      backend.decideCase({
        caseId: "case-fresh-open",
        action: "approve",
        reason,
        actingUserId: "analyst-1",
        actingRole: "analyst",
      }),
    ).rejects.toThrow();
    const after = await backend.listAuditEvents({ caseId: "case-fresh-open" });
    expect(after).toHaveLength(before.length);
  });
});

describe("criterion 2: analyst cannot override a supervisor decision", () => {
  it("rejects server-side and writes no new Decision row (visible as no new audit row)", async () => {
    const before = await backend.listAuditEvents({ caseId: "case-supervisor-decided" });
    await expect(
      backend.decideCase({
        caseId: "case-supervisor-decided",
        action: "approve",
        reason: "analyst trying to override",
        actingUserId: "analyst-1",
        actingRole: "analyst",
      }),
    ).rejects.toThrow();
    const after = await backend.listAuditEvents({ caseId: "case-supervisor-decided" });
    expect(after).toHaveLength(before.length);
  });
});

describe("criterion 3: supervisor override succeeds and supersedes an analyst decision", () => {
  it("accepts the call and preserves the prior decision in the audit history", async () => {
    const before = await backend.listAuditEvents({ caseId: "case-analyst-decided" });
    const decision = await backend.decideCase({
      caseId: "case-analyst-decided",
      action: "approve",
      reason: "supervisor reviewed and approved",
      actingUserId: "supervisor-1",
      actingRole: "supervisor",
    });
    expect(decision.decidedByRole).toBe("supervisor");

    const after = await backend.listAuditEvents({ caseId: "case-analyst-decided" });
    expect(after).toHaveLength(before.length + 1);
    // Prior analyst decision is still present, not overwritten.
    expect(after.some((e) => e.actorRole === "analyst")).toBe(true);
    expect(after.some((e) => e.actorRole === "supervisor")).toBe(true);

    const kycCase = await backend.getCase("case-analyst-decided");
    expect(kycCase?.status).toBe("approved");
  });
});

describe("criterion 7 (general form): role rank enforcement is not limited to the analyst/supervisor pair", () => {
  it("rejects a supervisor attempting to override an admin decision", async () => {
    const before = await backend.listAuditEvents({ caseId: "case-admin-decided" });
    await expect(
      backend.decideCase({
        caseId: "case-admin-decided",
        action: "reject",
        reason: "supervisor trying to override admin",
        actingUserId: "supervisor-1",
        actingRole: "supervisor",
      }),
    ).rejects.toThrow();
    const after = await backend.listAuditEvents({ caseId: "case-admin-decided" });
    expect(after).toHaveLength(before.length);
  });
});

describe("decideCase on an unknown case id fails loudly", () => {
  it("throws rather than silently succeeding or returning null", async () => {
    await expect(
      backend.decideCase({
        caseId: "case-does-not-exist",
        action: "approve",
        reason: "should never apply",
        actingUserId: "analyst-1",
        actingRole: "analyst",
      }),
    ).rejects.toThrow();
  });
});
