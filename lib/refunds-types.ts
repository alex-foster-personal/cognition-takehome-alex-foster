// lib/refunds-types.ts
// The refunds vocabulary: its types, its enumerations, and how its values
// render. Deliberately free of any database import.
//
// The split is the same one contracts/types.ts and lib/display.ts make for the
// KYC lane, and it is load-bearing rather than tidy: a "use client" component
// that reaches into lib/refunds.ts would pull better-sqlite3 into the browser
// bundle and the build would fail. Everything a client component may import
// lives here; everything that touches the database lives there.

import type { Role } from "@/lib/role-policy";
import type { Tone } from "@/lib/display";

// The refunds lane's one source for the shared identity model. Re-exported so
// no refunds module reaches into contracts/, which is the KYC acceptance
// boundary rather than a platform-wide type library.
export type { Role };

export const REFUND_REASON_CODES = [
  "DUPLICATE_CHARGE",
  "GOODS_NOT_RECEIVED",
  "GOODS_RETURNED",
  "CUSTOMER_REQUEST",
  "SERVICE_FAILURE",
] as const;

export type RefundReasonCode = (typeof REFUND_REASON_CODES)[number];
export type RefundState = "awaiting_checker" | "approved" | "rejected";
export type RefundEventType =
  | "refund_requested"
  | "refund_auto_approved"
  | "refund_approved"
  | "refund_rejected";

export interface Payment {
  id: string;
  customerName: string;
  amountMinor: number;
  currency: string;
  method: string;
  settledAt: string;
}

export interface Refund {
  id: string;
  paymentId: string;
  amountMinor: number;
  reasonCode: RefundReasonCode;
  note: string;
  state: RefundState;
  makerUserId: string;
  makerRole: Role;
  /** Null while awaiting a checker, and null when auto-approved under the threshold. */
  checkerUserId: string | null;
  checkerRole: Role | null;
  createdAt: string;
  decidedAt: string | null;
}

export interface RefundAuditEvent {
  id: string;
  refundId: string;
  actorUserId: string;
  actorRole: Role;
  eventType: RefundEventType;
  detail: string;
  createdAt: string;
}

/** A payment with the balance still refundable against it, computed in SQL. */
export interface PaymentBalance {
  payment: Payment;
  /** Sum of every refund against it that is not rejected. */
  refundedMinor: number;
  refundableMinor: number;
}

/** A refund plus the payment it is drawn against; the UI always needs both. */
export interface RefundView {
  refund: Refund;
  payment: Payment;
}

/**
 * Refunds above this value need a second pair of eyes. Stated once, in minor
 * units, and rendered into the page header so the rule is visible to the person
 * it constrains rather than buried in a branch.
 */
export const REFUND_CHECKER_THRESHOLD_MINOR = 25_000;

export const REFUND_REASON_LABELS: Record<RefundReasonCode, string> = {
  DUPLICATE_CHARGE: "Duplicate charge",
  GOODS_NOT_RECEIVED: "Goods not received",
  GOODS_RETURNED: "Goods returned",
  CUSTOMER_REQUEST: "Customer request",
  SERVICE_FAILURE: "Service failure",
};

const REFUND_STATE_LABELS: Record<RefundState, string> = {
  awaiting_checker: "Awaiting checker",
  approved: "Approved",
  rejected: "Rejected",
};

const REFUND_STATE_TONES: Record<RefundState, Tone> = {
  awaiting_checker: "warning",
  approved: "positive",
  rejected: "negative",
};

export const REFUND_STATE_EXPLANATION: Record<RefundState, string> = {
  awaiting_checker:
    "Above the checker threshold, so it is held until someone other than the maker approves or rejects it.",
  approved:
    "Approved. A refund at or below the checker threshold is approved on the spot and the audit row says so.",
  rejected: "Rejected by a checker. The refund was never paid out.",
};

export function formatRefundState(state: RefundState): string {
  return REFUND_STATE_LABELS[state];
}

export function refundStateTone(state: RefundState): Tone {
  return REFUND_STATE_TONES[state];
}

/**
 * `1,250.00 GBP`. Fixed "en-US" grouping for the same reason lib/display.ts
 * fixes it: identical output on the server and the client, whatever locale
 * either one is in. Minor units are divided out here and nowhere else.
 */
const MONEY_FORMAT = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatMoneyMinor(
  amountMinor: number,
  currency: string,
): string {
  return `${MONEY_FORMAT.format(amountMinor / 100)} ${currency}`;
}
