// tests/authorization.test.ts
// The server actions ARE the authorisation boundary, so this suite drives them
// directly rather than the data seam beneath them.
//
// Why it exists: the acceptance oracle reaches the rank rule through
// createSqliteBackend.decideCase, which nothing under app/ imports. Before
// lib/role-policy.ts there were two hand-copied implementations of the rule and
// only the oracle's was asserted, so deleting the check in app/actions.ts left
// all 61 tests green while an analyst could supersede a supervisor through the
// UI. Delete that check today and the first two cases below fail.
//
// Identity comes from the `demo-role` cookie via next/headers, never from the
// submitted form, so the cookie is the only thing these tests forge.

import { beforeAll, describe, expect, it, vi } from "vitest";

const session = vi.hoisted(() => ({ role: "analyst" }));

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) =>
      name === "demo-role" ? { value: session.role } : undefined,
  }),
}));

// revalidatePath throws outside a request scope; the actions call it purely for
// cache invalidation and nothing here asserts on it.
vi.mock("next/cache", () => ({ revalidatePath: () => undefined }));

const { assignCaseAction, decideCaseAction } = await import("@/app/actions");
const { getLatestDecision, listAuditEvents, listCases, getCase } = await import(
  "@/lib/data"
);

/** A case whose standing decision was made by a supervisor. */
let supervisorDecided: { caseId: string; priorDecisionId: string };

function decisionForm(
  caseId: string,
  priorDecisionId: string | null,
): FormData {
  const form = new FormData();
  form.set("caseId", caseId);
  form.set("action", "approve");
  form.set("reason", "Reviewed the file end to end; nothing outstanding.");
  form.set("renderedPriorDecisionId", priorDecisionId ?? "");
  return form;
}

beforeAll(async () => {
  for (const kycCase of await listCases({})) {
    const latest = await getLatestDecision(kycCase.id);
    if (latest && latest.decidedByRole === "supervisor") {
      supervisorDecided = { caseId: kycCase.id, priorDecisionId: latest.id };
      return;
    }
  }
  throw new Error(
    "no supervisor-decided case in the seed; this suite cannot test the rank boundary",
  );
});

describe("decideCaseAction enforces role rank server-side", () => {
  it("refuses an analyst superseding a supervisor's decision", async () => {
    session.role = "analyst";
    const { caseId, priorDecisionId } = supervisorDecided;

    const before = await listAuditEvents({ caseId });
    const result = await decideCaseAction(
      { status: "idle", message: "" },
      decisionForm(caseId, priorDecisionId),
    );

    expect(result.status).toBe("error");
    expect(result.message).toMatch(/cannot supersede/i);

    // Refused BEFORE the seam: the standing decision is untouched and no audit
    // row was appended. A refusal that still wrote would be the worse bug.
    const latest = await getLatestDecision(caseId);
    expect(latest?.id).toBe(priorDecisionId);
    expect(await listAuditEvents({ caseId })).toHaveLength(before.length);
  });

  it("allows a supervisor to re-decide at equal rank", async () => {
    session.role = "supervisor";
    const { caseId, priorDecisionId } = supervisorDecided;

    const result = await decideCaseAction(
      { status: "idle", message: "" },
      decisionForm(caseId, priorDecisionId),
    );

    expect(result.status).toBe("success");
    const latest = await getLatestDecision(caseId);
    expect(latest?.id).not.toBe(priorDecisionId);
    expect(latest?.decidedByRole).toBe("supervisor");
  });

  it("ignores an actor smuggled in through the form", async () => {
    session.role = "analyst";
    const { caseId } = supervisorDecided;
    const latest = await getLatestDecision(caseId);

    const form = decisionForm(caseId, latest?.id ?? null);
    form.set("actingRole", "admin");
    form.set("actorRole", "admin");
    form.set("actingUserId", "admin-1");

    const result = await decideCaseAction({ status: "idle", message: "" }, form);
    expect(result.status).toBe("error");
  });
});

describe("assignCaseAction enforces supervisor rank server-side", () => {
  it("refuses an analyst", async () => {
    session.role = "analyst";
    const [kycCase] = await listCases({});
    const before = (await getCase(kycCase.id))?.assignedTo ?? null;

    const form = new FormData();
    form.set("caseId", kycCase.id);
    form.set("assignedTo", "analyst-2");

    const result = await assignCaseAction({ status: "idle", message: "" }, form);

    expect(result.status).toBe("error");
    expect(result.message).toMatch(/cannot assign/i);
    expect((await getCase(kycCase.id))?.assignedTo ?? null).toBe(before);
  });

  it("allows a supervisor", async () => {
    session.role = "supervisor";
    const [kycCase] = await listCases({});

    const form = new FormData();
    form.set("caseId", kycCase.id);
    form.set("assignedTo", "analyst-2");

    const result = await assignCaseAction({ status: "idle", message: "" }, form);

    expect(result.status).toBe("success");
    expect((await getCase(kycCase.id))?.assignedTo).toBe("analyst-2");
  });
});
