// lib/refunds-views.ts
// Read models for the /refunds reskin (Tue 25 Aug 2026). Derived views over
// the same rows lib/refunds.ts owns - no writes, no behaviour changes, and
// every number here is a restatement of what that module's transactions
// already enforce.
//
// A separate file rather than more of lib/refunds.ts for one reason only: the
// quality gate's 600-line file limit. The seam is the same seam - server-only
// (better-sqlite3 underneath), rows mapped through the SAME toPayment /
// toRefund / selectRefundViews functions so the two modules cannot drift, and
// client components still import nothing but lib/refunds-types.ts.

import { and, eq, gte, inArray, ne, sql } from "drizzle-orm";

import { payments, refundAuditEvents, refunds } from "@/db/schema";
import { getAppConnection } from "@/lib/data";
import type { DbConnection } from "@/lib/db";
import {
  listRefundsAwaitingChecker,
  selectRefundViews,
  toPayment,
  toRefund,
} from "@/lib/refunds";
import {
  REFUND_REASON_CODES,
  slaRemainingMinutes,
  type PaymentRefundContext,
  type RefundCardContext,
  type RefundQueueCounts,
  type RefundReasonCode,
  type RefundState,
  type RefundView,
} from "@/lib/refunds-types";

function startOfUtcDayIso(now: Date): string {
  const day = new Date(now);
  day.setUTCHours(0, 0, 0, 0);
  return day.toISOString();
}

/** Refunds created on `now`'s UTC day, newest first. */
export async function listRefundsToday(
  now: Date = new Date(),
): Promise<RefundView[]> {
  return selectRefundViews(
    getAppConnection(),
    gte(refunds.createdAt, startOfUtcDayIso(now)),
    null,
  );
}

/** Every refund ever raised against one payment, newest first. */
export async function listRefundsForPayment(
  paymentId: string,
): Promise<RefundView[]> {
  return selectRefundViews(
    getAppConnection(),
    eq(refunds.paymentId, paymentId),
    null,
  );
}

/**
 * The left rail's queue counts for one signed-in user. One pass over the
 * awaiting set and one over today's refunds; both sets are small by
 * construction (a day's work), so the filtering is done here rather than in
 * six near-identical SQL aggregates.
 */
export async function getRefundQueueCounts(
  userId: string,
  now: Date = new Date(),
): Promise<RefundQueueCounts> {
  const [awaiting, today] = await Promise.all([
    listRefundsAwaitingChecker(),
    listRefundsToday(now),
  ]);
  const reasonCounts = Object.fromEntries(
    REFUND_REASON_CODES.map((code) => [code, 0]),
  ) as Record<RefundReasonCode, number>;
  for (const row of today) reasonCounts[row.refund.reasonCode] += 1;

  const mine = (row: RefundView) => row.refund.makerUserId === userId;
  const breached = (row: RefundView) =>
    slaRemainingMinutes(row.refund.createdAt, now) < 0;

  return {
    awaitingMine: awaiting.filter((row) => !mine(row)).length,
    breachingSla: awaiting.filter(breached).length,
    raisedByMe: awaiting.filter(mine).length,
    rejectedToday: today.filter((row) => row.refund.state === "rejected")
      .length,
    approvedToday: today.filter((row) => row.refund.state === "approved")
      .length,
    allToday: today.length,
    reasonCounts,
  };
}

/**
 * Sum of refunds against a payment in the given states, optionally excluding
 * one refund. Same fail-fast posture as the transaction's aggregate: an
 * aggregate always returns a row, and a missing one is a bug, not a zero.
 */
function sumRefundsMinor(
  conn: DbConnection,
  paymentId: string,
  states: readonly RefundState[],
  excludeRefundId: string | null,
): number {
  const row = conn.db
    .select({ total: sql<number>`COALESCE(SUM(${refunds.amountMinor}), 0)` })
    .from(refunds)
    .where(
      and(
        eq(refunds.paymentId, paymentId),
        inArray(refunds.state, [...states]),
        excludeRefundId === null ? undefined : ne(refunds.id, excludeRefundId),
      ),
    )
    .get();
  if (!row) {
    throw new Error(
      `[refunds] the refunded-total aggregate for ${paymentId} returned no row.`,
    );
  }
  return row.total;
}

/**
 * Everything one approval card states about money, plus its audit-row count.
 * `null` for an unknown refund id. "Refunded to date" is approved refunds
 * only, excluding this one, so "balance after" answers the checker's actual
 * question: what remains if I post THIS refund on top of what already went.
 */
export async function getRefundCardContext(
  refundId: string,
): Promise<RefundCardContext | null> {
  const conn = getAppConnection();
  const row = conn.db
    .select({ refund: refunds, payment: payments })
    .from(refunds)
    .innerJoin(payments, eq(payments.id, refunds.paymentId))
    .where(eq(refunds.id, refundId))
    .get();
  if (!row) return null;

  const refundedToDateMinor = sumRefundsMinor(
    conn,
    row.refund.paymentId,
    ["approved"],
    refundId,
  );
  const audit = conn.db
    .select({ total: sql<number>`COUNT(*)` })
    .from(refundAuditEvents)
    .where(eq(refundAuditEvents.refundId, refundId))
    .get();
  if (!audit) {
    throw new Error(
      `[refunds] the audit-count aggregate for ${refundId} returned no row.`,
    );
  }

  return {
    refund: toRefund(row.refund),
    payment: toPayment(row.payment),
    refundedToDateMinor,
    balanceAfterMinor:
      row.payment.amountMinor - refundedToDateMinor - row.refund.amountMinor,
    auditCount: audit.total,
  };
}

/**
 * The resolve card's numbers for one payment. `null` for an unknown id.
 * Pending approval is the sum of `awaiting_checker` against the payment, and
 * the refundable balance EXCLUDES it - the same arithmetic the issue
 * transaction enforces via LIVE_REFUND_STATES, restated for the form.
 */
export async function getPaymentRefundContext(
  paymentId: string,
): Promise<PaymentRefundContext | null> {
  const conn = getAppConnection();
  const row = conn.db
    .select()
    .from(payments)
    .where(eq(payments.id, paymentId))
    .get();
  if (!row) return null;

  const refundedToDateMinor = sumRefundsMinor(
    conn,
    paymentId,
    ["approved"],
    null,
  );
  const pendingApprovalMinor = sumRefundsMinor(
    conn,
    paymentId,
    ["awaiting_checker"],
    null,
  );

  return {
    payment: toPayment(row),
    refundedToDateMinor,
    pendingApprovalMinor,
    refundableMinor:
      row.amountMinor - refundedToDateMinor - pendingApprovalMinor,
  };
}
