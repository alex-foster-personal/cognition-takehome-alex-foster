// seed/refunds-fixtures.ts
// WHAT the refunds dataset is. seed/refunds-seed.ts is HOW it gets built.
//
// The same split seed/oddities.ts makes against seed/generate.ts, for the same
// two reasons: the hand-authored material is what a reviewer actually wants to
// read (the density targets, the pinned payments, the notes an ops analyst
// would write), and the quality gate refuses a source file over 600 lines.
//
// Everything here is static. No clock, no PRNG, no database.

import type { RefundReasonCode, RefundState } from "@/lib/refunds-types";

/** Mirrors lib/refunds-types.ts's REFUND_CHECKER_THRESHOLD_MINOR ($250.00). */
export const CHECKER_THRESHOLD_MINOR = 25_000;
/** Mirrors the approval SLA the header strip counts breaches against. */
export const SLA_MINUTES = 120;

export const PAYMENT_COUNT = 120;
export const MIN_PAYMENT_MINOR = 800;
export const MAX_PAYMENT_MINOR = 490_000;
/** Refunds dated the day of the seed run. The console is a today-shaped screen. */
export const TODAY_TARGET = 90;

// Customer names carry the same hazards as the KYC applicant pool
// (seed/ODDITIES.md row 1): non-Latin scripts, two RTL names, and a name with
// combining marks. A refunds screen that only ever renders ASCII has not been
// tested against the customers a real payments estate holds.
export const CUSTOMER_NAMES: readonly string[] = (
  "Ingrid Testperson|Tomas Ruzicka|陈静|Aisha Rahman|Дмитрий Волков|" +
  "Pieter Van Dijk|محمد الفهد|Sofia Ortega|田中さくら|Marta Lindgren|" +
  "Παναγιώτης Δημητρίου|Bruno Costa|김민준|Clara Moreau|Nguyễn Thị Hương|" +
  "Oskar Bauer|אבנר כהן|Helena Novak|अनिका शर्मा|Diego Vargas"
).split("|");

export const CURRENCIES: readonly string[] = ["GBP", "EUR", "USD"];
export const METHODS: readonly string[] =
  "card|bank_transfer|direct_debit|wallet".split("|");

/**
 * `pay-0001` is reserved: the newest settlement, a large amount, and no seeded
 * refund against it. tests/refunds.test.ts opens by taking the FIRST payment
 * `listPaymentBalances()` returns with more than four thresholds refundable,
 * then raises a dozen refunds against it. Leaving that choice to the generator
 * would make a test suite's headroom a function of an RNG draw, which is how a
 * green suite turns red on an unrelated seed change.
 */
export const RESERVED_PAYMENT_ID = "pay-0001";
/** Refunded to exactly zero across two approved refunds. */
export const ZERO_BALANCE_PAYMENT_ID = "pay-0002";
/** Partly refunded with balance left; the first three also carry a pending refund. */
export const PARTIAL_PAYMENT_IDS: readonly string[] =
  "pay-0003|pay-0004|pay-0005|pay-0006|pay-0007|pay-0008|pay-0009|pay-0010".split(
    "|",
  );

/**
 * Amounts and currencies are pinned for every payment a hand-built construct
 * names, so a refund written against one can never exceed it (the over-refund
 * guard in lib/refunds.ts would correctly refuse, and the seed bug would arrive
 * wearing a domain error's clothes), and so the awaiting tray covers all three
 * currencies by construction rather than by luck.
 */
export const PINNED_PAYMENTS: ReadonlyMap<
  string,
  { minor: number; currency: string }
> = new Map([
  [RESERVED_PAYMENT_ID, { minor: 490_000, currency: "GBP" }],
  [ZERO_BALANCE_PAYMENT_ID, { minor: 84_000, currency: "EUR" }],
  ["pay-0003", { minor: 300_000, currency: "GBP" }],
  ["pay-0004", { minor: 260_000, currency: "EUR" }],
  ["pay-0005", { minor: 420_000, currency: "USD" }],
  ["pay-0006", { minor: 180_000, currency: "GBP" }],
  ["pay-0007", { minor: 240_000, currency: "USD" }],
  ["pay-0008", { minor: 360_000, currency: "EUR" }],
  ["pay-0009", { minor: 150_000, currency: "GBP" }],
  ["pay-0010", { minor: 275_000, currency: "USD" }],
]);

export const MAKER_POOL: readonly string[] =
  "analyst-1|analyst-2|analyst-3|analyst-4|analyst-5|supervisor-2".split("|");
export const CHECKER_POOL: readonly string[] =
  "supervisor-1|supervisor-2|admin-1|admin-2".split("|");

/** supervisor-1 is who app/case/_lib/identity.ts resolves "supervisor" to. */
export const SIGNED_IN_SUPERVISOR = "supervisor-1";

/** Weighted draw pool. Duplicate charge leads, as it does in a real queue. */
export const REASON_POOL = (
  "DUPLICATE_CHARGE DUPLICATE_CHARGE DUPLICATE_CHARGE DUPLICATE_CHARGE " +
  "GOODS_NOT_RECEIVED GOODS_NOT_RECEIVED GOODS_NOT_RECEIVED " +
  "GOODS_RETURNED GOODS_RETURNED CUSTOMER_REQUEST CUSTOMER_REQUEST " +
  "SERVICE_FAILURE SERVICE_FAILURE"
).split(" ") as readonly RefundReasonCode[];

// How an ops analyst writes a refund note: short, factual, carrying the
// reference the next person needs. `{ref}` is filled from the PRNG so two notes
// on one screen never read as copy-paste.
export const NOTE_TEMPLATES: Record<RefundReasonCode, readonly string[]> = {
  DUPLICATE_CHARGE: [
    "Gateway retried after a timeout and captured twice on auth {ref}. Reversing the second capture.",
    "Acquirer confirmed a duplicate settlement in batch {ref}. Customer should be charged once.",
    "Same basket settled twice, ten seconds apart. Keeping the first, reversing {ref}.",
    "Recon flagged a matched pair on {ref}. Checked against the acquirer file, it is a genuine double.",
  ],
  GOODS_NOT_RECEIVED: [
    "Courier tracking {ref} shows the consignment was never collected from the depot.",
    "Carrier closed the claim on {ref} as lost in transit. No redelivery possible.",
    "Delivery scan for {ref} is against a different address. Customer never received the parcel.",
    "Order {ref} sat unfulfilled past the promised window and the warehouse has cancelled it.",
  ],
  GOODS_RETURNED: [
    "Return {ref} received and inspected. Item is back in saleable condition.",
    "Warehouse booked in {ref} against the RMA. Refunding the returned line only.",
    "Two of three lines came back on {ref}. Refund covers those two.",
    "Return {ref} passed QC on arrival. Restocking fee waived per the account terms.",
  ],
  CUSTOMER_REQUEST: [
    "Cancelled inside the cooling-off window. Case {ref} on the service desk.",
    "Customer withdrew before dispatch. Agreed on call, reference {ref}.",
    "Account closure requested under {ref}. Unwinding the last settled charge.",
    "Duplicate order placed by the customer in error. Cancelling {ref}, keeping the first.",
  ],
  SERVICE_FAILURE: [
    "Platform outage on the delivery date. Partial credit agreed under incident {ref}.",
    "Booked capacity was never provisioned. Agreed with the account team, ticket {ref}.",
    "Service credit for the SLA miss recorded in {ref}. Signed off by the account owner.",
    "Session dropped mid-transaction and could not be resumed. Incident {ref}.",
  ],
};

export const REJECTION_REASONS: readonly string[] = [
  "evidence pack is incomplete, sending back for the carrier proof",
  "the charge sits inside an open chargeback, so a refund would double-credit",
  "amount does not agree to the settled line; recheck the acquirer file",
  "returns window closed and there is no goodwill approval on file",
  "duplicate of a refund already approved against this payment",
];

/**
 * The approval tray is the hero of the page, so it is written out rather than
 * drawn: three cards raised by the signed-in supervisor (which the
 * segregation-of-duties lockout greys out on screen), three past the SLA, and
 * the three pinned partial payments so the resolve card's "pending approval"
 * exclusion has real data behind it.
 */
export const AWAITING_PLAN: readonly {
  maker: string;
  payment: string | null;
  breaching: boolean;
}[] = [
  { maker: "analyst-1", payment: "pay-0003", breaching: false },
  { maker: SIGNED_IN_SUPERVISOR, payment: "pay-0004", breaching: false },
  { maker: "analyst-3", payment: "pay-0005", breaching: true },
  { maker: SIGNED_IN_SUPERVISOR, payment: null, breaching: false },
  { maker: SIGNED_IN_SUPERVISOR, payment: null, breaching: true },
  { maker: "analyst-2", payment: null, breaching: false },
  { maker: "analyst-4", payment: null, breaching: true },
  { maker: "analyst-5", payment: null, breaching: false },
  { maker: "supervisor-2", payment: null, breaching: false },
  { maker: "analyst-1", payment: null, breaching: false },
  { maker: "analyst-2", payment: null, breaching: false },
  { maker: "analyst-3", payment: null, breaching: false },
];

export interface DecidedBatch {
  count: number;
  state: Extract<RefundState, "approved" | "rejected">;
  /** Auto-approved rows sit at or below the threshold and carry no checker. */
  auto: boolean;
  today: boolean;
}

// Today: 12 awaiting + 1 nil-balance closer + 38 + 27 + 12 = 90 refunds.
// History: 9 pinned legs + 12 + 6 + 3 = 30, spread over the previous week.
export const DECIDED_BATCHES: readonly DecidedBatch[] = [
  { count: 38, state: "approved", auto: true, today: true },
  { count: 27, state: "approved", auto: false, today: true },
  { count: 12, state: "rejected", auto: false, today: true },
  { count: 12, state: "approved", auto: true, today: false },
  { count: 6, state: "approved", auto: false, today: false },
  { count: 3, state: "rejected", auto: false, today: false },
];
