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

/* ---------------------------------------------------------------------------
 * Reskin vocabulary (Tue 25 Aug 2026). Everything below is display metadata
 * and pure derivation for the three-column console: no behaviour, no writes,
 * and client-safe by construction - this module still imports nothing but
 * types.
 * ------------------------------------------------------------------------ */

/** How each reason code posts and reconciles. The GL accounts and buckets are
 * stable invented values (A7): plausible, consistent, and display-only. */
export interface RefundReasonDisplay {
  label: string;
  gl: string;
  bucket: string;
}

export const REFUND_REASON_DISPLAY: Record<
  RefundReasonCode,
  RefundReasonDisplay
> = {
  DUPLICATE_CHARGE: {
    label: REFUND_REASON_LABELS.DUPLICATE_CHARGE,
    gl: "GL 4102-00",
    bucket: "REF-DUP",
  },
  GOODS_NOT_RECEIVED: {
    label: REFUND_REASON_LABELS.GOODS_NOT_RECEIVED,
    gl: "GL 4205-00",
    bucket: "REF-GNR",
  },
  GOODS_RETURNED: {
    label: REFUND_REASON_LABELS.GOODS_RETURNED,
    gl: "GL 4210-00",
    bucket: "REF-RTN",
  },
  CUSTOMER_REQUEST: {
    label: REFUND_REASON_LABELS.CUSTOMER_REQUEST,
    gl: "GL 4610-00",
    bucket: "REF-CUS",
  },
  SERVICE_FAILURE: {
    label: REFUND_REASON_LABELS.SERVICE_FAILURE,
    gl: "GL 4405-00",
    bucket: "REF-SVC",
  },
};

/** How each audit event type reads on a timeline. */
export const REFUND_EVENT_LABELS: Record<RefundEventType, string> = {
  refund_requested: "Refund requested",
  refund_auto_approved: "Auto-approved",
  refund_approved: "Approved by checker",
  refund_rejected: "Rejected by checker",
};

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;
const MONTH_NAMES = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

/**
 * `Tue 25 Aug 2026`, fixed UTC. The house date style carries the day-of-week
 * as a checksum; lib/display.ts's formatDate predates that rule and is frozen,
 * so the reskin formats its dates here. Returns the raw input when unparseable.
 */
export function formatDayDate(iso: string | Date): string {
  const parsed = iso instanceof Date ? iso : new Date(iso);
  if (Number.isNaN(parsed.getTime())) return String(iso);
  return `${DAY_NAMES[parsed.getUTCDay()]} ${parsed.getUTCDate()} ${MONTH_NAMES[parsed.getUTCMonth()]} ${parsed.getUTCFullYear()}`;
}

/**
 * The approval SLA window, in minutes. Presentation-only: it drives the SLA
 * badges and the "Breaching SLA" queue count, never an enforcement branch.
 */
export const REFUND_APPROVAL_SLA_MINUTES = 120;

/** Local hour the ledger stops accepting postings; the header counts down to it. */
export const REFUND_LEDGER_CUTOFF_HOUR = 17;

/**
 * Whole minutes left on a refund's approval SLA at `now`. Negative once the
 * SLA has been breached. `now` is injected so callers control the clock.
 */
export function slaRemainingMinutes(createdAtIso: string, now: Date): number {
  const dueMs =
    new Date(createdAtIso).getTime() + REFUND_APPROVAL_SLA_MINUTES * 60_000;
  return Math.floor((dueMs - now.getTime()) / 60_000);
}

/** `41m`, `1h 47m`. Takes the magnitude, so a breach reads `breached 23m ago`. */
export function formatMinutesSpan(minutes: number): string {
  const abs = Math.abs(minutes);
  const hours = Math.floor(abs / 60);
  const rest = abs % 60;
  return hours > 0 ? `${hours}h ${rest}m` : `${rest}m`;
}

/** The left rail's work queues, in render order. Each is a `?queue=` value. */
export const REFUND_QUEUE_IDS = [
  "awaiting-mine",
  "breaching-sla",
  "raised-by-me",
  "rejected-today",
  "approved-today",
  "all-today",
] as const;

export type RefundQueueId = (typeof REFUND_QUEUE_IDS)[number];

export const REFUND_QUEUE_LABELS: Record<RefundQueueId, string> = {
  "awaiting-mine": "Awaiting my approval",
  "breaching-sla": "Breaching SLA",
  "raised-by-me": "Raised by me, awaiting",
  "rejected-today": "Rejected today",
  "approved-today": "Approved today",
  "all-today": "All refunds today",
};

/** Queue counts for one signed-in user; shape of getRefundQueueCounts. */
export interface RefundQueueCounts {
  /** `awaiting_checker` NOT raised by this user. */
  awaitingMine: number;
  /** `awaiting_checker` older than REFUND_APPROVAL_SLA_MINUTES. */
  breachingSla: number;
  /** This user's own `awaiting_checker` items - the locked ones. */
  raisedByMe: number;
  rejectedToday: number;
  /** Includes auto-approved. */
  approvedToday: number;
  allToday: number;
  /** Today's refunds by reason code, zero-filled. */
  reasonCounts: Record<RefundReasonCode, number>;
}

/** Everything one approval card states about money; shape of getRefundCardContext. */
export interface RefundCardContext {
  refund: Refund;
  payment: Payment;
  /** Approved refunds against the payment, excluding this refund. */
  refundedToDateMinor: number;
  /** payment - refunded to date - this refund. */
  balanceAfterMinor: number;
  /** Rows in the append-only audit trail for this refund. */
  auditCount: number;
}

/** The resolve card's numbers; shape of getPaymentRefundContext. */
export interface PaymentRefundContext {
  payment: Payment;
  /** Approved refunds against the payment. */
  refundedToDateMinor: number;
  /** Sum of `awaiting_checker` against the payment. */
  pendingApprovalMinor: number;
  /** payment - refunded to date - pending. Pending is EXCLUDED on purpose. */
  refundableMinor: number;
}

/**
 * DISPLAY-ONLY approval limits per role (A8): rendered in the header strip
 * and never enforced anywhere server-side. `null` means the role cannot
 * approve at all, which IS enforced (lib/refunds.ts checker rank).
 */
export const REFUND_DISPLAY_APPROVAL_LIMIT_MINOR: Record<Role, number | null> =
  {
    analyst: null,
    supervisor: 2_500_000,
    admin: 10_000_000,
  };

/** Where an above-limit item is said to route. Display-only, same as the limit. */
export const REFUND_ROUTES_ABOVE_LIMIT_TO = {
  name: "H. Bergstrom",
  userId: "supervisor-2",
  role: "Team lead",
  limitMinor: 10_000_000,
} as const;

/** Upstream feeds the rail reports. The lags are synthetic display values. */
export interface UpstreamFeedDisplay {
  name: string;
  purpose: string;
  lag: string;
  tone: Tone;
}

export const REFUND_UPSTREAM_SYSTEMS: readonly UpstreamFeedDisplay[] = [
  { name: "LEDGERCORE", purpose: "Balances", lag: "0.4s", tone: "positive" },
  { name: "KEYSTONE", purpose: "Roles and SoD", lag: "0.1s", tone: "positive" },
  { name: "CONDUIT", purpose: "Refund statuses", lag: "94s", tone: "warning" },
];
