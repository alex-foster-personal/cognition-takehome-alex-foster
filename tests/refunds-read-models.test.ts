// tests/refunds-read-models.test.ts
// The reskin's read models, asserted as DELTAS against whatever the seed
// holds. Lane B owns the seed and may change its counts at any time, so
// nothing here pins an absolute number: every test snapshots a read model,
// performs a real write through lib/refunds.ts, and asserts the difference.
// A read model that is only correct for one seed is a screenshot, not a view.

import { beforeAll, describe, expect, it } from "vitest";

import { decideRefund, issueRefund, listPaymentBalances } from "@/lib/refunds";
import {
  getPaymentRefundContext,
  getRefundCardContext,
  getRefundQueueCounts,
  listRefundsForPayment,
  listRefundsToday,
} from "@/lib/refunds-views";
import {
  REFUND_APPROVAL_SLA_MINUTES,
  REFUND_CHECKER_THRESHOLD_MINOR,
  slaRemainingMinutes,
} from "@/lib/refunds-types";

const MAKER = "analyst-1";
const OTHER_MAKER = "analyst-2";
const CHECKER = "supervisor-1";

/** A payment with room for several over-threshold refunds. */
let roomyPaymentId: string;

beforeAll(async () => {
  const balances = await listPaymentBalances();
  const roomy = balances.find(
    (row) => row.refundableMinor > REFUND_CHECKER_THRESHOLD_MINOR * 8,
  );
  if (!roomy) {
    throw new Error(
      "no seeded payment has enough refundable balance for this suite",
    );
  }
  roomyPaymentId = roomy.payment.id;
});

function overThreshold(extraMinor: number): number {
  return REFUND_CHECKER_THRESHOLD_MINOR + extraMinor;
}

describe("getPaymentRefundContext", () => {
  it("moves pending, not refunded-to-date, when a refund is awaiting - and excludes it from the refundable balance", async () => {
    const before = await getPaymentRefundContext(roomyPaymentId);
    expect(before).not.toBeNull();
    if (!before) throw new Error("unreachable");

    const amount = overThreshold(101);
    const refund = await issueRefund({
      paymentId: roomyPaymentId,
      amountMinor: amount,
      reasonCode: "DUPLICATE_CHARGE",
      note: "Read-model fixture: held refund must count as pending.",
      makerUserId: MAKER,
      makerRole: "analyst",
    });
    expect(refund.state).toBe("awaiting_checker");

    const held = await getPaymentRefundContext(roomyPaymentId);
    if (!held) throw new Error("payment vanished mid-test");
    expect(held.pendingApprovalMinor).toBe(
      before.pendingApprovalMinor + amount,
    );
    expect(held.refundedToDateMinor).toBe(before.refundedToDateMinor);
    expect(held.refundableMinor).toBe(before.refundableMinor - amount);

    // Approval moves the same amount from pending to refunded-to-date and
    // leaves the refundable balance where the hold already put it.
    await decideRefund({
      refundId: refund.id,
      decision: "approve",
      checkerUserId: CHECKER,
      checkerRole: "supervisor",
    });
    const approved = await getPaymentRefundContext(roomyPaymentId);
    if (!approved) throw new Error("payment vanished mid-test");
    expect(approved.pendingApprovalMinor).toBe(before.pendingApprovalMinor);
    expect(approved.refundedToDateMinor).toBe(
      before.refundedToDateMinor + amount,
    );
    expect(approved.refundableMinor).toBe(held.refundableMinor);
  });

  it("returns the pending amount to the refundable balance on rejection", async () => {
    const before = await getPaymentRefundContext(roomyPaymentId);
    if (!before) throw new Error("payment vanished mid-test");

    const amount = overThreshold(102);
    const refund = await issueRefund({
      paymentId: roomyPaymentId,
      amountMinor: amount,
      reasonCode: "SERVICE_FAILURE",
      note: "Read-model fixture: rejection must release the hold.",
      makerUserId: MAKER,
      makerRole: "analyst",
    });
    await decideRefund({
      refundId: refund.id,
      decision: "reject",
      checkerUserId: CHECKER,
      checkerRole: "supervisor",
    });

    const after = await getPaymentRefundContext(roomyPaymentId);
    if (!after) throw new Error("payment vanished mid-test");
    expect(after.pendingApprovalMinor).toBe(before.pendingApprovalMinor);
    expect(after.refundedToDateMinor).toBe(before.refundedToDateMinor);
    expect(after.refundableMinor).toBe(before.refundableMinor);
  });

  it("is null for an unknown payment", async () => {
    expect(await getPaymentRefundContext("pay-does-not-exist")).toBeNull();
  });
});

describe("getRefundCardContext", () => {
  it("states the card arithmetic: refunded to date excludes this refund, balance after subtracts it", async () => {
    const amount = overThreshold(103);
    const refund = await issueRefund({
      paymentId: roomyPaymentId,
      amountMinor: amount,
      reasonCode: "GOODS_NOT_RECEIVED",
      note: "Read-model fixture: card context arithmetic.",
      makerUserId: MAKER,
      makerRole: "analyst",
    });

    const context = await getRefundCardContext(refund.id);
    expect(context).not.toBeNull();
    if (!context) throw new Error("unreachable");

    expect(context.refund.id).toBe(refund.id);
    expect(context.payment.id).toBe(roomyPaymentId);
    expect(context.balanceAfterMinor).toBe(
      context.payment.amountMinor - context.refundedToDateMinor - amount,
    );
    // Raising is exactly one audit row; deciding appends exactly one more.
    expect(context.auditCount).toBe(1);

    await decideRefund({
      refundId: refund.id,
      decision: "approve",
      checkerUserId: CHECKER,
      checkerRole: "supervisor",
    });
    const decided = await getRefundCardContext(refund.id);
    if (!decided) throw new Error("refund vanished mid-test");
    expect(decided.auditCount).toBe(2);
    // Once approved, the refund must not count itself as "refunded to date".
    expect(decided.refundedToDateMinor).toBe(context.refundedToDateMinor);
    expect(decided.balanceAfterMinor).toBe(context.balanceAfterMinor);
  });

  it("is null for an unknown refund", async () => {
    expect(await getRefundCardContext("ref-does-not-exist")).toBeNull();
  });
});

describe("getRefundQueueCounts", () => {
  it("splits the awaiting set into mine and not-mine by maker, and counts today's states", async () => {
    const before = await getRefundQueueCounts(CHECKER);

    const notMine = await issueRefund({
      paymentId: roomyPaymentId,
      amountMinor: overThreshold(104),
      reasonCode: "CUSTOMER_REQUEST",
      note: "Read-model fixture: raised by an analyst, so it awaits the checker.",
      makerUserId: OTHER_MAKER,
      makerRole: "analyst",
    });
    const mine = await issueRefund({
      paymentId: roomyPaymentId,
      amountMinor: overThreshold(105),
      reasonCode: "CUSTOMER_REQUEST",
      note: "Read-model fixture: raised by the checker, so it is locked for them.",
      makerUserId: CHECKER,
      makerRole: "supervisor",
    });
    expect(notMine.state).toBe("awaiting_checker");
    expect(mine.state).toBe("awaiting_checker");

    const after = await getRefundQueueCounts(CHECKER);
    expect(after.awaitingMine).toBe(before.awaitingMine + 1);
    expect(after.raisedByMe).toBe(before.raisedByMe + 1);
    expect(after.allToday).toBe(before.allToday + 2);
    expect(after.reasonCounts.CUSTOMER_REQUEST).toBe(
      before.reasonCounts.CUSTOMER_REQUEST + 2,
    );

    // Deciding both moves them out of the awaiting splits and into today's
    // decided counts.
    await decideRefund({
      refundId: notMine.id,
      decision: "approve",
      checkerUserId: CHECKER,
      checkerRole: "supervisor",
    });
    await decideRefund({
      refundId: mine.id,
      decision: "reject",
      checkerUserId: "admin-1",
      checkerRole: "admin",
    });
    const decided = await getRefundQueueCounts(CHECKER);
    expect(decided.awaitingMine).toBe(before.awaitingMine);
    expect(decided.raisedByMe).toBe(before.raisedByMe);
    expect(decided.approvedToday).toBe(after.approvedToday + 1);
    expect(decided.rejectedToday).toBe(after.rejectedToday + 1);
  });

  it("counts an SLA breach strictly after the window elapses", async () => {
    const refund = await issueRefund({
      paymentId: roomyPaymentId,
      amountMinor: overThreshold(106),
      reasonCode: "GOODS_RETURNED",
      note: "Read-model fixture: SLA boundary.",
      makerUserId: OTHER_MAKER,
      makerRole: "analyst",
    });

    const raisedAt = new Date(refund.createdAt).getTime();
    const atWindow = new Date(raisedAt + REFUND_APPROVAL_SLA_MINUTES * 60_000);
    const justPast = new Date(atWindow.getTime() + 60_000);

    // Exactly at the window the refund is not yet "older than" the SLA.
    expect(slaRemainingMinutes(refund.createdAt, atWindow)).toBe(0);
    expect(slaRemainingMinutes(refund.createdAt, justPast)).toBeLessThan(0);

    const atCounts = await getRefundQueueCounts(CHECKER, atWindow);
    const pastCounts = await getRefundQueueCounts(CHECKER, justPast);
    expect(pastCounts.breachingSla).toBe(atCounts.breachingSla + 1);

    // Clean up so this fixture does not linger in other tests' awaiting sets.
    await decideRefund({
      refundId: refund.id,
      decision: "reject",
      checkerUserId: CHECKER,
      checkerRole: "supervisor",
    });
  });
});

describe("today and per-payment listings", () => {
  it("lists a refund raised now under today, and under its payment", async () => {
    const refund = await issueRefund({
      paymentId: roomyPaymentId,
      amountMinor: 1,
      reasonCode: "DUPLICATE_CHARGE",
      note: "Read-model fixture: minimal auto-approved refund.",
      makerUserId: MAKER,
      makerRole: "analyst",
    });

    const today = await listRefundsToday();
    expect(today.some((row) => row.refund.id === refund.id)).toBe(true);
    // A UTC day later it is history, not today.
    const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const nextDay = await listRefundsToday(tomorrow);
    expect(nextDay.some((row) => row.refund.id === refund.id)).toBe(false);

    const forPayment = await listRefundsForPayment(roomyPaymentId);
    expect(forPayment.some((row) => row.refund.id === refund.id)).toBe(true);
    expect(forPayment.every((row) => row.payment.id === roomyPaymentId)).toBe(
      true,
    );
  });
});
