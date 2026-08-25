// tests/refunds.test.ts
// The refunds app's controls, exercised where they are actually enforced.
//
// The dual-control and rank cases drive the SERVER ACTIONS (the same
// cookie-forging pattern as tests/authorization.test.ts) because that is the
// path a browser takes, and because a control that only holds when called
// directly is not a control. The threshold, over-refund and append-only cases
// drive lib/refunds.ts, which is where those three live.
//
// Nothing here mocks the database. The only mocks are the two the repo already
// uses: next/headers, so a role can be forged, and next/cache, because
// revalidatePath throws outside a request scope.

import { beforeAll, describe, expect, it, vi } from "vitest";

const session = vi.hoisted(() => ({ role: "analyst" }));

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) =>
      name === "demo-role" ? { value: session.role } : undefined,
  }),
}));

vi.mock("next/cache", () => ({ revalidatePath: () => undefined }));

const { decideRefundAction, issueRefundAction } =
  await import("@/app/refunds/actions");
const {
  RefundError,
  decideRefund,
  issueRefund,
  listPaymentBalances,
  listRecentRefunds,
  listRefundAuditEvents,
  listRefundsAwaitingChecker,
} = await import("@/lib/refunds");
const { REFUND_CHECKER_THRESHOLD_MINOR } = await import("@/lib/refunds-types");
const { getAppConnection } = await import("@/lib/data");

const IDLE = { status: "idle", message: "" } as const;

/** The seeded demo identity for each role (app/case/_lib/identity.ts). */
const ANALYST = "analyst-1";
const SUPERVISOR = "supervisor-1";

/** A payment with room for both an over-threshold and an under-threshold refund. */
let roomyPaymentId: string;

async function refundById(refundId: string) {
  const rows = await listRecentRefunds(500);
  return rows.find((row) => row.refund.id === refundId)?.refund ?? null;
}

function decisionForm(refundId: string, decision: "approve" | "reject") {
  const form = new FormData();
  form.set("refundId", refundId);
  form.set("decision", decision);
  return form;
}

beforeAll(async () => {
  const balances = await listPaymentBalances();
  const roomy = balances.find(
    (row) => row.refundableMinor > REFUND_CHECKER_THRESHOLD_MINOR * 4,
  );
  if (!roomy) {
    throw new Error(
      "no seeded payment has enough refundable balance for this suite",
    );
  }
  roomyPaymentId = roomy.payment.id;
});

describe("the checker threshold decides the route", () => {
  it("holds a refund above the threshold for a checker, with one audit row", async () => {
    const refund = await issueRefund({
      paymentId: roomyPaymentId,
      amountMinor: REFUND_CHECKER_THRESHOLD_MINOR + 1,
      reasonCode: "SERVICE_FAILURE",
      note: "One minor unit over the threshold, so it must be held.",
      makerUserId: ANALYST,
      makerRole: "analyst",
    });

    expect(refund.state).toBe("awaiting_checker");
    expect(refund.checkerUserId).toBeNull();
    expect(refund.decidedAt).toBeNull();

    const events = await listRefundAuditEvents(refund.id);
    expect(events).toHaveLength(1);
    expect(events[0].eventType).toBe("refund_requested");
    expect(events[0].actorUserId).toBe(ANALYST);
  });

  it("auto-approves at the threshold, with one audit row naming it", async () => {
    const refund = await issueRefund({
      paymentId: roomyPaymentId,
      amountMinor: REFUND_CHECKER_THRESHOLD_MINOR,
      reasonCode: "GOODS_RETURNED",
      note: "Exactly at the threshold, so it goes through.",
      makerUserId: ANALYST,
      makerRole: "analyst",
    });

    expect(refund.state).toBe("approved");
    // Auto-approval has no checker: the maker must not be written into the
    // checker columns, or the maker-checker record would be a lie.
    expect(refund.checkerUserId).toBeNull();
    expect(refund.decidedAt).not.toBeNull();

    const events = await listRefundAuditEvents(refund.id);
    expect(events).toHaveLength(1);
    expect(events[0].eventType).toBe("refund_auto_approved");
  });
});

describe("the refundable balance is a hard limit", () => {
  it("refuses a refund beyond what the payment has left, and writes nothing", async () => {
    const balances = await listPaymentBalances();
    const target = balances.find((row) => row.refundableMinor > 0);
    if (!target) throw new Error("no payment has a refundable balance");

    const before = await listRecentRefunds(500);
    await expect(
      issueRefund({
        paymentId: target.payment.id,
        amountMinor: target.refundableMinor + 1,
        reasonCode: "DUPLICATE_CHARGE",
        note: "One minor unit more than the payment can give back.",
        makerUserId: ANALYST,
        makerRole: "analyst",
      }),
    ).rejects.toMatchObject({ code: "over_refund" });

    expect(await listRecentRefunds(500)).toHaveLength(before.length);
  });

  it("refuses an empty note", async () => {
    await expect(
      issueRefund({
        paymentId: roomyPaymentId,
        amountMinor: 100,
        reasonCode: "CUSTOMER_REQUEST",
        note: "   ",
        makerUserId: ANALYST,
        makerRole: "analyst",
      }),
    ).rejects.toBeInstanceOf(RefundError);
  });
});

describe("segregation of duties is enforced server-side", () => {
  it("refuses the maker approving their own refund, and writes nothing", async () => {
    session.role = "supervisor";
    const raised = await issueRefund({
      paymentId: roomyPaymentId,
      amountMinor: REFUND_CHECKER_THRESHOLD_MINOR + 5_000,
      reasonCode: "SERVICE_FAILURE",
      note: "Raised by the same supervisor who is about to try to approve it.",
      makerUserId: SUPERVISOR,
      makerRole: "supervisor",
    });

    const before = await listRefundAuditEvents(raised.id);
    const result = await decideRefundAction(
      IDLE,
      decisionForm(raised.id, "approve"),
    );

    expect(result.status).toBe("error");
    expect(result.message).toMatch(/dual control/i);

    // Refused inside the transaction: the state did not move and no audit row
    // was appended. A refusal that still wrote would be the worse bug.
    expect((await refundById(raised.id))?.state).toBe("awaiting_checker");
    expect(await listRefundAuditEvents(raised.id)).toHaveLength(before.length);
  });

  it("lets a checker who is not the maker approve, writing the decision and its audit row together", async () => {
    session.role = "supervisor";
    const raised = await issueRefund({
      paymentId: roomyPaymentId,
      amountMinor: REFUND_CHECKER_THRESHOLD_MINOR + 2_000,
      reasonCode: "GOODS_NOT_RECEIVED",
      note: "Raised by an analyst so a supervisor may check it.",
      makerUserId: ANALYST,
      makerRole: "analyst",
    });

    const result = await decideRefundAction(
      IDLE,
      decisionForm(raised.id, "approve"),
    );
    expect(result.status).toBe("success");

    const after = await refundById(raised.id);
    expect(after?.state).toBe("approved");
    expect(after?.checkerUserId).toBe(SUPERVISOR);
    expect(after?.decidedAt).not.toBeNull();

    const events = await listRefundAuditEvents(raised.id);
    expect(events.map((event) => event.eventType)).toEqual([
      "refund_requested",
      "refund_approved",
    ]);
    // Same transaction: the audit row carries the decision instant, not a
    // later one written by a second statement that could have failed alone.
    expect(events[1].createdAt).toBe(after?.decidedAt);
  });

  it("refuses a second decision on a refund already decided", async () => {
    session.role = "supervisor";
    const raised = await issueRefund({
      paymentId: roomyPaymentId,
      amountMinor: REFUND_CHECKER_THRESHOLD_MINOR + 3_000,
      reasonCode: "DUPLICATE_CHARGE",
      note: "Decided once, then attacked a second time.",
      makerUserId: ANALYST,
      makerRole: "analyst",
    });
    await decideRefund({
      refundId: raised.id,
      decision: "reject",
      checkerUserId: SUPERVISOR,
      checkerRole: "supervisor",
    });

    await expect(
      decideRefund({
        refundId: raised.id,
        decision: "approve",
        checkerUserId: "supervisor-2",
        checkerRole: "supervisor",
      }),
    ).rejects.toMatchObject({ code: "not_awaiting_checker" });

    expect((await refundById(raised.id))?.state).toBe("rejected");
  });
});

describe("rank is enforced server-side", () => {
  it("refuses an analyst deciding a refund, and writes nothing", async () => {
    session.role = "supervisor";
    const raised = await issueRefund({
      paymentId: roomyPaymentId,
      amountMinor: REFUND_CHECKER_THRESHOLD_MINOR + 4_000,
      reasonCode: "CUSTOMER_REQUEST",
      note: "An analyst is about to try to approve this.",
      makerUserId: SUPERVISOR,
      makerRole: "supervisor",
    });

    session.role = "analyst";
    const before = await listRefundAuditEvents(raised.id);
    const result = await decideRefundAction(
      IDLE,
      decisionForm(raised.id, "approve"),
    );

    expect(result.status).toBe("error");
    expect(result.message).toMatch(/supervisors and admins/i);
    expect((await refundById(raised.id))?.state).toBe("awaiting_checker");
    expect(await listRefundAuditEvents(raised.id)).toHaveLength(before.length);
  });

  it("ignores an actor smuggled in through the form", async () => {
    session.role = "supervisor";
    const raised = await issueRefund({
      paymentId: roomyPaymentId,
      amountMinor: REFUND_CHECKER_THRESHOLD_MINOR + 6_000,
      reasonCode: "SERVICE_FAILURE",
      note: "The form will claim a different, senior identity.",
      makerUserId: SUPERVISOR,
      makerRole: "supervisor",
    });

    session.role = "analyst";
    const form = decisionForm(raised.id, "approve");
    form.set("checkerRole", "admin");
    form.set("checkerUserId", "admin-1");
    form.set("actingRole", "admin");

    const result = await decideRefundAction(IDLE, form);
    expect(result.status).toBe("error");
    expect((await refundById(raised.id))?.state).toBe("awaiting_checker");
  });
});

describe("the issue action derives the maker from the cookie", () => {
  it("raises the refund as the signed-in analyst, never as a form-supplied user", async () => {
    session.role = "analyst";
    // Located by its note rather than by "the newest row": refunds raised in
    // the same millisecond tie on createdAt and break the tie on a UUID, so
    // "newest" is not a stable identity inside one test file.
    const note = "Two decimal places, parsed as integer minor units.";
    const form = new FormData();
    form.set("paymentId", roomyPaymentId);
    form.set("amount", "12.29");
    form.set("reasonCode", "GOODS_RETURNED");
    form.set("note", note);
    form.set("makerUserId", "admin-1");
    form.set("makerRole", "admin");

    const result = await issueRefundAction(IDLE, form);
    expect(result.status).toBe("success");

    const rows = await listRecentRefunds(500);
    const raised = rows.filter((row) => row.refund.note === note);
    expect(raised).toHaveLength(1);
    expect(raised[0].refund.makerUserId).toBe(ANALYST);
    expect(raised[0].refund.makerRole).toBe("analyst");
    // 12.29 * 100 is 1228.9999999999998 in IEEE 754; the parser must not use it.
    expect(raised[0].refund.amountMinor).toBe(1229);
  });
});

describe("the audit trail is ordered by insertion, not by id", () => {
  it("keeps two events written in the same millisecond in the order they happened", async () => {
    // The bug this pins: ids are UUIDs, so tie-breaking a shared timestamp on
    // `id` reordered a request and its approval roughly half the time. Rows
    // are inserted here directly so the tie is forced rather than hoped for.
    const raised = await issueRefund({
      paymentId: roomyPaymentId,
      amountMinor: REFUND_CHECKER_THRESHOLD_MINOR + 7_000,
      reasonCode: "SERVICE_FAILURE",
      note: "Two audit rows will share this refund's timestamp exactly.",
      makerUserId: ANALYST,
      makerRole: "analyst",
    });

    const { sqlite } = getAppConnection();
    const insert = sqlite.prepare(
      "INSERT INTO refund_audit_events (id, refund_id, actor_user_id, actor_role, event_type, detail, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
    );
    // Ids chosen so sorting on `id` would put them in the WRONG order.
    insert.run(
      "rfa-zzz",
      raised.id,
      SUPERVISOR,
      "supervisor",
      "refund_approved",
      "written first",
      raised.createdAt,
    );
    insert.run(
      "rfa-aaa",
      raised.id,
      SUPERVISOR,
      "supervisor",
      "refund_rejected",
      "written second",
      raised.createdAt,
    );

    const events = await listRefundAuditEvents(raised.id);
    expect(events.map((event) => event.detail).slice(-2)).toEqual([
      "written first",
      "written second",
    ]);
  });
});

describe("refund_audit_events is append-only in the database", () => {
  it("rejects a raw UPDATE and a raw DELETE", async () => {
    const { sqlite } = getAppConnection();
    const victim = sqlite
      .prepare("SELECT id FROM refund_audit_events LIMIT 1")
      .get() as { id: string } | undefined;
    if (!victim) throw new Error("no refund_audit_events row to attack");

    // Real statements against the real table. A stub that just threw would
    // pass this test while proving nothing.
    expect(() =>
      sqlite
        .prepare("UPDATE refund_audit_events SET detail = ? WHERE id = ?")
        .run("tampered", victim.id),
    ).toThrow(/append-only/);
    expect(() =>
      sqlite
        .prepare("DELETE FROM refund_audit_events WHERE id = ?")
        .run(victim.id),
    ).toThrow(/append-only/);
  });
});

describe("the seeded dataset is what the screens claim", () => {
  it("holds refunds in every state, including some awaiting a checker", async () => {
    const rows = await listRecentRefunds(500);
    const states = new Set(rows.map((row) => row.refund.state));
    expect(states).toContain("approved");
    expect(states).toContain("rejected");
    expect(await listRefundsAwaitingChecker()).not.toHaveLength(0);
  });

  it("never lets the live refunds against a payment exceed the payment", async () => {
    for (const row of await listPaymentBalances()) {
      expect(row.refundedMinor).toBeLessThanOrEqual(row.payment.amountMinor);
      expect(row.refundableMinor).toBeGreaterThanOrEqual(0);
    }
  });
});
