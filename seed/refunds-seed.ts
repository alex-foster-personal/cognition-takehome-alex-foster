// seed/refunds-seed.ts
// Deterministic seed for the refunds app (app/refunds, lib/refunds.ts).
//
// Same determinism rules as seed/generate.ts: one seeded PRNG, one fixed clock
// (BASE_NOW, shared so the two apps' histories line up), no `Math.random` and
// no `Date.now`. Two `npm run db:reset` runs produce byte-identical rows.
//
// It is a SEPARATE module from seed/generate.ts on purpose. The KYC counts are
// pinned in seed/ODDITIES.md and asserted by tests/setup/global-setup.ts
// (kyc_cases must be 1200); a second app that reached into that generator to
// add its rows could perturb the RNG stream those pinned ids depend on. This
// module draws from its own PRNG and touches only its own three tables.

import type Database from "better-sqlite3";

import { applyRefundAuditTriggers } from "@/db/apply-triggers";
import { payments, refundAuditEvents, refunds } from "@/db/schema";
import type { DbConnection } from "@/lib/db";
import type {
  RefundEventType,
  RefundReasonCode,
  RefundState,
  Role,
} from "@/lib/refunds-types";
import { BASE_NOW } from "@/seed/generate";
import { createPrng } from "@/seed/prng";

const SEED = 20260825;
const BASE_NOW_MS = Date.parse(BASE_NOW);
const DAY_MS = 86_400_000;
const HOUR_MS = 3_600_000;

const PAYMENT_COUNT = 40;

/** Settled amounts run from $8 to $4,900 so the checker threshold bites on some rows and not others. */
const MIN_PAYMENT_MINOR = 800;
const MAX_PAYMENT_MINOR = 490_000;

// Customer names carry the same hazards as the KYC applicant pool
// (seed/ODDITIES.md row 1): non-Latin scripts, an RTL name, and a name with a
// combining mark. A refunds screen that only ever renders ASCII has not been
// tested against the customers a real payments estate holds.
const CUSTOMER_NAMES: readonly string[] = [
  "Ingrid Testperson",
  "Tomas Ruzicka",
  "陈静",
  "Aisha Rahman",
  "Дмитрий Волков",
  "Pieter Van Dijk",
  "محمد الفهد",
  "Sofia Ortega",
  "田中さくら",
  "Marta Lindgren",
  "Παναγιώτης Δημητρίου",
  "Bruno Costa",
  "김민준",
  "Clara Moreau",
  "Nguyễn Thị Hương",
  "Oskar Bauer",
  "אבנר כהן",
  "Helena Novak",
  "अनिका शर्मा",
  "Diego Vargas",
];

const CURRENCIES: readonly string[] = ["GBP", "EUR", "USD"];
const METHODS: readonly string[] = [
  "card",
  "bank_transfer",
  "direct_debit",
  "wallet",
];

/**
 * Payments the seeded refunds are drawn against. Their amounts are pinned
 * rather than drawn, so a hand-written refund can never exceed the payment it
 * refunds - which the over-refund guard in lib/refunds.ts would (correctly)
 * refuse, and which would then be a seed bug wearing a domain error's clothes.
 */
const PINNED_PAYMENT_MINOR: ReadonlyMap<number, number> = new Map([
  [3, 480_000],
  [5, 250_000],
  [7, 9_900],
  [11, 18_500],
  [13, 372_000],
  [17, 64_000],
  [19, 22_400],
  [23, 410_000],
  [29, 31_000],
  [31, 7_500],
]);

interface RefundSpec {
  paymentNumber: number;
  amountMinor: number;
  reasonCode: RefundReasonCode;
  note: string;
  state: RefundState;
  makerUserId: string;
  makerRole: Role;
  checkerUserId: string | null;
  checkerRole: Role | null;
  /** Hours after the payment settled that the refund was raised. */
  raisedAfterHours: number;
  /** Hours after it was raised that a checker decided it; null while awaiting. */
  decidedAfterHours: number | null;
}

// Ten refunds spanning every state the app can produce: four auto-approved
// under the threshold, three still awaiting a checker, two approved by a
// checker who is not the maker, and one rejected.
//
// Row 5 is raised by supervisor-1 on purpose. That is the identity the demo
// role switcher resolves "supervisor" to (app/case/_lib/identity.ts), so
// signing in as a supervisor puts a refund YOU raised in the approval tray and
// the dual-control refusal is visible on the screen rather than only in a
// test. A seeded control nobody can reach is a control nobody believes.
const REFUND_SPECS: readonly RefundSpec[] = [
  {
    paymentNumber: 3,
    amountMinor: 129_500,
    reasonCode: "GOODS_NOT_RECEIVED",
    note: "Courier confirmed the consignment was never collected from the depot.",
    state: "awaiting_checker",
    makerUserId: "analyst-1",
    makerRole: "analyst",
    checkerUserId: null,
    checkerRole: null,
    raisedAfterHours: 26,
    decidedAfterHours: null,
  },
  {
    paymentNumber: 5,
    amountMinor: 250_000,
    reasonCode: "DUPLICATE_CHARGE",
    note: "Charged twice on the same order after a gateway retry; full reversal.",
    state: "approved",
    makerUserId: "analyst-2",
    makerRole: "analyst",
    checkerUserId: "supervisor-1",
    checkerRole: "supervisor",
    raisedAfterHours: 9,
    decidedAfterHours: 4,
  },
  {
    paymentNumber: 7,
    amountMinor: 9_900,
    reasonCode: "CUSTOMER_REQUEST",
    note: "Cancelled within the cooling-off window.",
    state: "approved",
    makerUserId: "analyst-3",
    makerRole: "analyst",
    checkerUserId: null,
    checkerRole: null,
    raisedAfterHours: 51,
    decidedAfterHours: 0,
  },
  {
    paymentNumber: 11,
    amountMinor: 18_500,
    reasonCode: "GOODS_RETURNED",
    note: "Return received and inspected; item back in saleable condition.",
    state: "approved",
    makerUserId: "analyst-1",
    makerRole: "analyst",
    checkerUserId: null,
    checkerRole: null,
    raisedAfterHours: 120,
    decidedAfterHours: 0,
  },
  {
    paymentNumber: 13,
    amountMinor: 90_000,
    reasonCode: "SERVICE_FAILURE",
    note: "Partial refund agreed after the platform outage on the delivery date.",
    state: "awaiting_checker",
    makerUserId: "supervisor-1",
    makerRole: "supervisor",
    checkerUserId: null,
    checkerRole: null,
    raisedAfterHours: 14,
    decidedAfterHours: null,
  },
  {
    paymentNumber: 17,
    amountMinor: 64_000,
    reasonCode: "CUSTOMER_REQUEST",
    note: "Customer asked to unwind the order after the returns window closed.",
    state: "rejected",
    makerUserId: "analyst-4",
    makerRole: "analyst",
    checkerUserId: "admin-1",
    checkerRole: "admin",
    raisedAfterHours: 33,
    decidedAfterHours: 20,
  },
  {
    paymentNumber: 19,
    amountMinor: 12_000,
    reasonCode: "GOODS_RETURNED",
    note: "One of two items returned; refunding that line only.",
    state: "approved",
    makerUserId: "analyst-5",
    makerRole: "analyst",
    checkerUserId: null,
    checkerRole: null,
    raisedAfterHours: 72,
    decidedAfterHours: 0,
  },
  {
    paymentNumber: 23,
    amountMinor: 205_000,
    reasonCode: "SERVICE_FAILURE",
    note: "Half the booked capacity was never provisioned; agreed with the account team.",
    state: "approved",
    makerUserId: "analyst-2",
    makerRole: "analyst",
    checkerUserId: "admin-2",
    checkerRole: "admin",
    raisedAfterHours: 18,
    decidedAfterHours: 30,
  },
  {
    paymentNumber: 29,
    amountMinor: 31_000,
    reasonCode: "DUPLICATE_CHARGE",
    note: "Second capture against the same authorisation; awaiting sign-off.",
    state: "awaiting_checker",
    makerUserId: "analyst-3",
    makerRole: "analyst",
    checkerUserId: null,
    checkerRole: null,
    raisedAfterHours: 6,
    decidedAfterHours: null,
  },
  {
    paymentNumber: 31,
    amountMinor: 2_500,
    reasonCode: "SERVICE_FAILURE",
    note: "Goodwill credit for the late delivery.",
    state: "approved",
    makerUserId: "analyst-1",
    makerRole: "analyst",
    checkerUserId: null,
    checkerRole: null,
    raisedAfterHours: 40,
    decidedAfterHours: 0,
  },
];

export interface RefundSeedCounts {
  payments: number;
  refunds: number;
  refund_audit_events: number;
}

type PaymentSeedRow = typeof payments.$inferInsert;
type RefundSeedRow = typeof refunds.$inferInsert;
type RefundAuditSeedRow = typeof refundAuditEvents.$inferInsert;

function pad(value: number, width: number): string {
  return String(value).padStart(width, "0");
}

function isoZ(ms: number): string {
  return new Date(ms).toISOString();
}

function paymentId(index: number): string {
  return `pay-${pad(index, 4)}`;
}

function money(amountMinor: number, currency: string): string {
  return `${(amountMinor / 100).toFixed(2)} ${currency}`;
}

function buildPayments(): PaymentSeedRow[] {
  const prng = createPrng(SEED);
  const rows: PaymentSeedRow[] = [];
  for (let index = 1; index <= PAYMENT_COUNT; index += 1) {
    // Every draw happens for every row, pinned or not, so the RNG stream does
    // not shift when a pinned amount is added or removed.
    const drawnAmount = prng.int(MIN_PAYMENT_MINOR, MAX_PAYMENT_MINOR);
    const settledMs = BASE_NOW_MS - prng.int(1, 90) * DAY_MS;
    rows.push({
      id: paymentId(index),
      customerName: CUSTOMER_NAMES[(index - 1) % CUSTOMER_NAMES.length],
      amountMinor: PINNED_PAYMENT_MINOR.get(index) ?? drawnAmount,
      currency: prng.pick(CURRENCIES),
      method: prng.pick(METHODS),
      settledAt: isoZ(settledMs),
    });
  }
  return rows;
}

function buildRefunds(paymentRows: readonly PaymentSeedRow[]): {
  refundRows: RefundSeedRow[];
  auditRows: RefundAuditSeedRow[];
} {
  const byId = new Map(paymentRows.map((row) => [row.id, row]));
  const refundRows: RefundSeedRow[] = [];
  const auditRows: RefundAuditSeedRow[] = [];

  REFUND_SPECS.forEach((spec, position) => {
    const payment = byId.get(paymentId(spec.paymentNumber));
    if (!payment) {
      throw new Error(
        `[seed] refund ${position + 1} names ${paymentId(spec.paymentNumber)}, which the payment seed did not produce.`,
      );
    }
    if (spec.amountMinor > payment.amountMinor) {
      throw new Error(
        `[seed] refund ${position + 1} asks for ${spec.amountMinor} against a ${payment.amountMinor} payment.`,
      );
    }

    const id = `ref-${pad(position + 1, 5)}`;
    const createdAtMs =
      Date.parse(payment.settledAt) + spec.raisedAfterHours * HOUR_MS;
    const createdAt = isoZ(createdAtMs);
    const decidedAt =
      spec.decidedAfterHours === null
        ? null
        : isoZ(createdAtMs + spec.decidedAfterHours * HOUR_MS);
    const autoApproved =
      spec.state === "approved" && spec.checkerUserId === null;

    refundRows.push({
      id,
      paymentId: payment.id,
      amountMinor: spec.amountMinor,
      reasonCode: spec.reasonCode,
      note: spec.note,
      state: spec.state,
      makerUserId: spec.makerUserId,
      makerRole: spec.makerRole,
      checkerUserId: spec.checkerUserId,
      checkerRole: spec.checkerRole,
      createdAt,
      decidedAt,
    });

    const amount = money(spec.amountMinor, payment.currency);
    auditRows.push({
      id: `rfa-${pad(auditRows.length + 1, 5)}`,
      refundId: id,
      actorUserId: spec.makerUserId,
      actorRole: spec.makerRole,
      eventType: autoApproved ? "refund_auto_approved" : "refund_requested",
      detail: autoApproved
        ? `auto-approved ${amount} against ${payment.id} (at or below the checker threshold): ${spec.note}`
        : `raised ${amount} against ${payment.id} (above the checker threshold): ${spec.note}`,
      createdAt,
    });

    if (spec.checkerUserId !== null && spec.checkerRole !== null) {
      if (decidedAt === null) {
        throw new Error(
          `[seed] refund ${id} names a checker but no decision time.`,
        );
      }
      const eventType: RefundEventType =
        spec.state === "approved" ? "refund_approved" : "refund_rejected";
      auditRows.push({
        id: `rfa-${pad(auditRows.length + 1, 5)}`,
        refundId: id,
        actorUserId: spec.checkerUserId,
        actorRole: spec.checkerRole,
        eventType,
        detail: `${spec.state} as checker; raised by ${spec.makerUserId}`,
        createdAt: decidedAt,
      });
    }
  });

  return { refundRows, auditRows };
}

/**
 * Replace the refunds dataset. Called from inside seed/seed.ts's single seed
 * transaction, so a failure here rolls the KYC tables back too rather than
 * leaving half a database.
 *
 * refund_audit_events is append-only by trigger, so clearing it means lifting
 * the triggers for the length of the seed and putting them back before the
 * transaction commits - the same dance, for the same reason, as audit_events.
 */
export function seedRefunds(
  db: DbConnection["db"],
  sqlite: Database.Database,
): RefundSeedCounts {
  const paymentRows = buildPayments();
  const { refundRows, auditRows } = buildRefunds(paymentRows);

  sqlite.exec(
    "DROP TRIGGER IF EXISTS refund_audit_events_no_update; DROP TRIGGER IF EXISTS refund_audit_events_no_delete;",
  );
  db.delete(refundAuditEvents).run();
  db.delete(refunds).run();
  db.delete(payments).run();

  db.insert(payments).values(paymentRows).run();
  db.insert(refunds).values(refundRows).run();
  db.insert(refundAuditEvents).values(auditRows).run();
  applyRefundAuditTriggers(sqlite);

  return {
    payments: paymentRows.length,
    refunds: refundRows.length,
    refund_audit_events: auditRows.length,
  };
}

export function readRefundCounts(sqlite: Database.Database): RefundSeedCounts {
  const count = (table: string): number =>
    (
      sqlite.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get() as {
        n: number;
      }
    ).n;
  return {
    payments: count("payments"),
    refunds: count("refunds"),
    refund_audit_events: count("refund_audit_events"),
  };
}
