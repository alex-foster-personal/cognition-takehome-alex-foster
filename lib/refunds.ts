// lib/refunds.ts
// The refunds domain: the second application built on this scaffold.
//
// It is one module rather than the two the KYC lane uses (lib/data.ts over
// lib/backend-sqlite.ts) because that split exists to keep the frozen
// acceptance oracle and the UI on one SQL implementation. Refunds has no
// oracle, so a second seam would be ceremony. Everything else is deliberately
// the same shape: reads and writes go through here, callers never touch the
// database, every state change writes exactly one audit row inside the same
// transaction as the mutation, and money is integer minor units end to end.
//
// Where this module DIFFERS from lib/data.ts, and why: the KYC seam pushes
// role policy up to its caller (app/actions.ts) so an unauthorised call is
// refused before it reaches the database. Segregation of duties cannot be
// enforced that way. "The checker is not the maker" is a comparison against a
// stored row, so the only place it can be checked without a
// read-then-write race is inside the transaction that decides the refund.
// The rank rule sits next to it for the same reason: two halves of one control
// in two files is how one half gets deleted.

import { randomUUID } from "node:crypto";

import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import type { SQL } from "drizzle-orm";

import { payments, refundAuditEvents, refunds } from "@/db/schema";
import { getAppConnection } from "@/lib/data";
import type { DbConnection } from "@/lib/db";
import {
  REFUND_CHECKER_THRESHOLD_MINOR,
  REFUND_REASON_LABELS,
  formatMoneyMinor,
  formatRefundState,
  type Payment,
  type PaymentBalance,
  type Refund,
  type RefundAuditEvent,
  type RefundReasonCode,
  type RefundState,
  type RefundView,
  type Role,
} from "@/lib/refunds-types";

/** States that still consume a payment's refundable balance. */
const LIVE_REFUND_STATES: readonly RefundState[] = [
  "awaiting_checker",
  "approved",
];

/** Deciding a refund is a supervisor-rank capability, as with a KYC override. */
const CHECKER_ROLES: readonly Role[] = ["supervisor", "admin"];

// ---------------------------------------------------------------------------
// Errors
// ---------------------------------------------------------------------------

export type RefundErrorCode =
  | "payment_not_found"
  | "invalid_amount"
  | "empty_note"
  | "over_refund"
  | "refund_not_found"
  | "not_awaiting_checker"
  | "checker_rank"
  | "dual_control";

/**
 * Every refusal is this one class carrying a code. The server action maps the
 * code to copy; nothing swallows it and returns a falsy success.
 */
export class RefundError extends Error {
  readonly code: RefundErrorCode;

  constructor(code: RefundErrorCode, message: string) {
    super(message);
    this.name = "RefundError";
    this.code = code;
  }
}

// ---------------------------------------------------------------------------
// Row mapping
// ---------------------------------------------------------------------------

type PaymentRow = typeof payments.$inferSelect;
type RefundRow = typeof refunds.$inferSelect;
type RefundAuditRow = typeof refundAuditEvents.$inferSelect;

/** Exported for lib/refunds-views.ts only - the reskin's read models map the
 * same rows through the same functions so the two modules cannot drift. */
export function toPayment(row: PaymentRow): Payment {
  return {
    id: row.id,
    customerName: row.customerName,
    amountMinor: row.amountMinor,
    currency: row.currency,
    method: row.method,
    settledAt: row.settledAt,
  };
}

/** Exported for lib/refunds-views.ts, as with toPayment. */
export function toRefund(row: RefundRow): Refund {
  return {
    id: row.id,
    paymentId: row.paymentId,
    amountMinor: row.amountMinor,
    reasonCode: row.reasonCode,
    note: row.note,
    state: row.state,
    makerUserId: row.makerUserId,
    makerRole: row.makerRole,
    checkerUserId: row.checkerUserId,
    checkerRole: row.checkerRole,
    createdAt: row.createdAt,
    decidedAt: row.decidedAt,
  };
}

function toRefundAuditEvent(row: RefundAuditRow): RefundAuditEvent {
  return {
    id: row.id,
    refundId: row.refundId,
    actorUserId: row.actorUserId,
    actorRole: row.actorRole,
    eventType: row.eventType,
    detail: row.detail,
    createdAt: row.createdAt,
  };
}

function generateId(prefix: string): string {
  return `${prefix}-${randomUUID()}`;
}

function nowIso(): string {
  return new Date().toISOString();
}

// ---------------------------------------------------------------------------
// Reads
// ---------------------------------------------------------------------------

/**
 * Every payment with the balance still refundable against it, newest
 * settlement first. The refunded total is summed in SQL rather than by loading
 * every refund into memory, so the number the form shows and the number the
 * transaction enforces come from the same expression.
 */
export async function listPaymentBalances(): Promise<PaymentBalance[]> {
  const conn = getAppConnection();
  const liveTotal = sql<number>`COALESCE((
    SELECT SUM(${refunds.amountMinor}) FROM ${refunds}
    WHERE ${refunds.paymentId} = ${payments.id}
      AND ${refunds.state} <> 'rejected'
  ), 0)`;

  return conn.db
    .select({ payment: payments, refundedMinor: liveTotal })
    .from(payments)
    .orderBy(desc(payments.settledAt), asc(payments.id))
    .all()
    .map((row) => ({
      payment: toPayment(row.payment),
      refundedMinor: row.refundedMinor,
      refundableMinor: row.payment.amountMinor - row.refundedMinor,
    }));
}

/** Exported for lib/refunds-views.ts, as with toPayment. */
export function selectRefundViews(
  conn: DbConnection,
  where: SQL | undefined,
  limit: number | null,
): RefundView[] {
  const base = conn.db
    .select({ refund: refunds, payment: payments })
    .from(refunds)
    .innerJoin(payments, eq(payments.id, refunds.paymentId))
    .where(where)
    // Newest first, tie-broken by insertion order for the same reason
    // listRefundAuditEvents does it: two refunds raised in one millisecond
    // would otherwise be ordered by the arbitrary bytes of a UUID.
    .orderBy(desc(refunds.createdAt), desc(sql`refunds.rowid`));
  const rows = limit === null ? base.all() : base.limit(limit).all();
  return rows.map((row) => ({
    refund: toRefund(row.refund),
    payment: toPayment(row.payment),
  }));
}

/** `null` for an unknown id - never a throw, never an empty-but-truthy object. */
export async function getPayment(paymentId: string): Promise<Payment | null> {
  const row = getAppConnection()
    .db.select()
    .from(payments)
    .where(eq(payments.id, paymentId))
    .get();
  return row ? toPayment(row) : null;
}

/** The approval tray: everything a checker is being asked to decide. */
export async function listRefundsAwaitingChecker(): Promise<RefundView[]> {
  return selectRefundViews(
    getAppConnection(),
    eq(refunds.state, "awaiting_checker"),
    null,
  );
}

/** Recent refunds in every state, newest first. `limit` is explicit, never a hidden default. */
export async function listRecentRefunds(limit: number): Promise<RefundView[]> {
  return selectRefundViews(getAppConnection(), undefined, limit);
}

/**
 * Audit history for one refund, ascending.
 *
 * The tie-break is `rowid`, not `id`. Two events on one refund can share a
 * millisecond - raise a refund and approve it in the same request-response
 * pair and they will - and the ids are UUIDs, so tie-breaking on them puts the
 * approval before the request roughly half the time. `rowid` is SQLite's
 * insertion order, which for a table nothing may ever update or delete is
 * exactly the order the events happened in.
 */
export async function listRefundAuditEvents(
  refundId: string,
): Promise<RefundAuditEvent[]> {
  return getAppConnection()
    .db.select()
    .from(refundAuditEvents)
    .where(eq(refundAuditEvents.refundId, refundId))
    .orderBy(asc(refundAuditEvents.createdAt), asc(sql`rowid`))
    .all()
    .map(toRefundAuditEvent);
}

// ---------------------------------------------------------------------------
// Writes
// ---------------------------------------------------------------------------

export interface IssueRefundInput {
  paymentId: string;
  amountMinor: number;
  reasonCode: RefundReasonCode;
  note: string;
  /** Server-derived from the session cookie. Never accepted from a form field. */
  makerUserId: string;
  makerRole: Role;
}

/**
 * Raise a refund against a settled payment.
 *
 * One transaction: insert the refund and append exactly one audit row. The
 * refundable balance is re-read INSIDE it, so two operators refunding the same
 * payment at once cannot both pass a check made before either wrote.
 *
 * Under REFUND_CHECKER_THRESHOLD_MINOR the refund is approved on the spot and
 * the audit row says `refund_auto_approved`; above it the refund lands in
 * `awaiting_checker` and the row says `refund_requested`. The threshold is the
 * whole control - it is not a UI hint, and it is not re-derived anywhere else.
 */
export async function issueRefund(input: IssueRefundInput): Promise<Refund> {
  const note = input.note.trim();
  if (note.length === 0) {
    throw new RefundError(
      "empty_note",
      "A refund note is required and cannot be blank.",
    );
  }
  if (!Number.isSafeInteger(input.amountMinor) || input.amountMinor <= 0) {
    throw new RefundError(
      "invalid_amount",
      "A refund amount must be a whole number of minor units above zero.",
    );
  }

  const conn = getAppConnection();
  const createdAt = nowIso();

  const run = conn.sqlite.transaction((): Refund => {
    const payment = conn.db
      .select()
      .from(payments)
      .where(eq(payments.id, input.paymentId))
      .get();
    if (!payment) {
      throw new RefundError(
        "payment_not_found",
        `No payment with id ${input.paymentId}.`,
      );
    }

    const live = conn.db
      .select({
        total: sql<number>`COALESCE(SUM(${refunds.amountMinor}), 0)`,
      })
      .from(refunds)
      .where(
        and(
          eq(refunds.paymentId, input.paymentId),
          inArray(refunds.state, LIVE_REFUND_STATES),
        ),
      )
      .get();
    // Not `live?.total ?? 0`: an aggregate always returns a row, and if this
    // one ever did not, defaulting to "nothing refunded yet" is precisely the
    // assumption that lets an over-refund through.
    if (!live) {
      throw new Error(
        `[refunds] the refunded-total aggregate for ${payment.id} returned no row.`,
      );
    }
    const refundableMinor = payment.amountMinor - live.total;
    if (input.amountMinor > refundableMinor) {
      throw new RefundError(
        "over_refund",
        `Payment ${payment.id} has ${formatMoneyMinor(refundableMinor, payment.currency)} refundable ` +
          `and this asks for ${formatMoneyMinor(input.amountMinor, payment.currency)}. Nothing was written.`,
      );
    }

    const autoApproved = input.amountMinor <= REFUND_CHECKER_THRESHOLD_MINOR;
    const row = {
      id: generateId("ref"),
      paymentId: input.paymentId,
      amountMinor: input.amountMinor,
      reasonCode: input.reasonCode,
      note,
      state: (autoApproved ? "approved" : "awaiting_checker") as RefundState,
      makerUserId: input.makerUserId,
      makerRole: input.makerRole,
      // Auto-approval has no checker BY DEFINITION. Writing the maker in here
      // would make the maker-checker columns lie about who signed it off.
      checkerUserId: null,
      checkerRole: null,
      createdAt,
      decidedAt: autoApproved ? createdAt : null,
    };
    conn.db.insert(refunds).values(row).run();
    conn.db
      .insert(refundAuditEvents)
      .values({
        id: generateId("rfa"),
        refundId: row.id,
        actorUserId: input.makerUserId,
        actorRole: input.makerRole,
        eventType: autoApproved ? "refund_auto_approved" : "refund_requested",
        detail: autoApproved
          ? `auto-approved ${formatMoneyMinor(row.amountMinor, payment.currency)} against ${payment.id} ` +
            `(${REFUND_REASON_LABELS[row.reasonCode]}, at or below the checker threshold): ${note}`
          : `raised ${formatMoneyMinor(row.amountMinor, payment.currency)} against ${payment.id} ` +
            `(${REFUND_REASON_LABELS[row.reasonCode]}, above the checker threshold): ${note}`,
        createdAt,
      })
      .run();
    return toRefund(row);
  });

  return run();
}

export interface DecideRefundInput {
  refundId: string;
  decision: "approve" | "reject";
  /** Server-derived from the session cookie. Never accepted from a form field. */
  checkerUserId: string;
  checkerRole: Role;
}

/**
 * Approve or reject a refund awaiting a checker.
 *
 * One transaction: move the state and append exactly one audit row. Three
 * refusals, all enforced here rather than in the UI:
 *
 *   - the checker must outrank an analyst;
 *   - the checker must not be the maker (dual control). The UI disables the
 *     button for the maker, but a disabled button is not a control - this is;
 *   - the refund must still be awaiting a checker, re-read inside the
 *     transaction so a second checker cannot decide it twice.
 */
export async function decideRefund(input: DecideRefundInput): Promise<Refund> {
  if (!CHECKER_ROLES.includes(input.checkerRole)) {
    throw new RefundError(
      "checker_rank",
      `An ${input.checkerRole} cannot decide refunds; approval is restricted to supervisors and admins. Nothing was written.`,
    );
  }

  const conn = getAppConnection();
  const decidedAt = nowIso();

  const run = conn.sqlite.transaction((): Refund => {
    const existing = conn.db
      .select()
      .from(refunds)
      .where(eq(refunds.id, input.refundId))
      .get();
    if (!existing) {
      throw new RefundError(
        "refund_not_found",
        `No refund with id ${input.refundId}.`,
      );
    }
    if (existing.makerUserId === input.checkerUserId) {
      throw new RefundError(
        "dual_control",
        "Dual control: the person who raised a refund cannot approve or reject it. Nothing was written.",
      );
    }
    if (existing.state !== "awaiting_checker") {
      throw new RefundError(
        "not_awaiting_checker",
        `Refund ${existing.id} is already ${formatRefundState(existing.state).toLowerCase()}. Nothing was written.`,
      );
    }

    const state: RefundState =
      input.decision === "approve" ? "approved" : "rejected";
    conn.db
      .update(refunds)
      .set({
        state,
        checkerUserId: input.checkerUserId,
        checkerRole: input.checkerRole,
        decidedAt,
      })
      .where(eq(refunds.id, existing.id))
      .run();
    conn.db
      .insert(refundAuditEvents)
      .values({
        id: generateId("rfa"),
        refundId: existing.id,
        actorUserId: input.checkerUserId,
        actorRole: input.checkerRole,
        eventType:
          input.decision === "approve" ? "refund_approved" : "refund_rejected",
        detail: `${state} as checker; raised by ${existing.makerUserId}`,
        createdAt: decidedAt,
      })
      .run();

    return toRefund({
      ...existing,
      state,
      checkerUserId: input.checkerUserId,
      checkerRole: input.checkerRole,
      decidedAt,
    });
  });

  return run();
}
