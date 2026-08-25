// seed/refunds-seed.ts
// Deterministic seed for the refunds app (app/refunds, lib/refunds.ts). The
// dataset it builds is declared next door in seed/refunds-fixtures.ts.
//
// A SEPARATE module from seed/generate.ts on purpose. The KYC counts are pinned
// in seed/ODDITIES.md and asserted by tests/setup/global-setup.ts (kyc_cases
// must be 1200); a second app that reached into that generator to add its rows
// could perturb the RNG stream those pinned ids depend on. This module draws
// from its own PRNG and touches only its own three tables.
//
// THE CLOCK. seed/generate.ts pins BASE_NOW because the KYC oddities quote ids
// from a run made against that instant. Refunds cannot borrow it: the console's
// queues are "today", "approved today", "breaching SLA", all measured against
// the SERVER clock at render time, so a dataset pinned to Wed 19 Aug 2026
// renders an empty console on every later day. This module anchors on the seed
// run instead, FLOORED TO THE HOUR. Two `npm run db:reset` runs inside the same
// hour produce byte-identical rows; across an hour boundary the row counts and
// the state composition are identical and only the timestamps shift. Flooring
// is also what keeps every generated timestamp in the past at render time,
// which is what the SLA arithmetic needs.
//
// Otherwise the rules are seed/generate.ts's: one seeded PRNG, no
// `Math.random`, and a fail-fast composition check so a drift in the generated
// mix surfaces as a seed error rather than as a thin screen nobody queries.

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
import {
  AWAITING_PLAN,
  CHECKER_POOL,
  CHECKER_THRESHOLD_MINOR,
  CURRENCIES,
  CUSTOMER_NAMES,
  DECIDED_BATCHES,
  MAKER_POOL,
  MAX_PAYMENT_MINOR,
  METHODS,
  MIN_PAYMENT_MINOR,
  NOTE_TEMPLATES,
  PARTIAL_PAYMENT_IDS,
  PAYMENT_COUNT,
  PINNED_PAYMENTS,
  REASON_POOL,
  REJECTION_REASONS,
  RESERVED_PAYMENT_ID,
  SIGNED_IN_SUPERVISOR,
  SLA_MINUTES,
  TODAY_TARGET,
  ZERO_BALANCE_PAYMENT_ID,
  type DecidedBatch,
} from "@/seed/refunds-fixtures";
import { BASE_NOW } from "@/seed/generate";
import { createPrng, type Prng } from "@/seed/prng";

const SEED = 20260825;
const MINUTE_MS = 60_000;
const HOUR_MS = 3_600_000;
const DAY_MS = 86_400_000;
/** The largest single seeded refund, so no one payment is emptied by one row. */
const MAX_REFUND_MINOR = 150_000;

const RUN_ANCHOR_MS = Math.floor(new Date().getTime() / HOUR_MS) * HOUR_MS;

function startOfLocalDayMs(ms: number): number {
  const date = new Date(ms);
  date.setHours(0, 0, 0, 0);
  return date.getTime();
}

/** Nothing dated "today" may land before this, whatever the offsets ask for. */
const TODAY_FLOOR_MS = startOfLocalDayMs(RUN_ANCHOR_MS) + MINUTE_MS;

type PaymentSeedRow = typeof payments.$inferInsert;
type RefundSeedRow = typeof refunds.$inferInsert;
type RefundAuditSeedRow = typeof refundAuditEvents.$inferInsert;

interface RefundDraft {
  paymentId: string;
  amountMinor: number;
  reasonCode: RefundReasonCode;
  note: string;
  state: RefundState;
  makerUserId: string;
  checkerUserId: string | null;
  createdAtMs: number;
  decidedAtMs: number | null;
}

interface Plan {
  prng: Prng;
  byId: ReadonlyMap<string, PaymentSeedRow>;
  /** Payments the bulk passes draw against; the pinned constructs are excluded. */
  pool: readonly PaymentSeedRow[];
  cursor: number;
  consumed: Map<string, number>;
  drafts: RefundDraft[];
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function pad(value: number, width: number): string {
  return String(value).padStart(width, "0");
}

function isoZ(ms: number): string {
  return new Date(ms).toISOString();
}

function money(amountMinor: number, currency: string): string {
  return `${(amountMinor / 100).toFixed(2)} ${currency}`;
}

function roleOf(userId: string): Role {
  if (userId.startsWith("analyst")) return "analyst";
  if (userId.startsWith("supervisor")) return "supervisor";
  if (userId.startsWith("admin")) return "admin";
  throw new Error(`[seed] no role for user id ${userId}.`);
}

// ---------------------------------------------------------------------------
// Payments
// ---------------------------------------------------------------------------

function buildPayments(prng: Prng): PaymentSeedRow[] {
  const rows: PaymentSeedRow[] = [];
  for (let index = 1; index <= PAYMENT_COUNT; index += 1) {
    // Every draw happens for every row, pinned or not, so the RNG stream does
    // not shift when a pinned amount is added or removed.
    const drawn = prng.int(MIN_PAYMENT_MINOR, MAX_PAYMENT_MINOR);
    const drawnCurrency = prng.pick(CURRENCIES);
    const method = prng.pick(METHODS);
    // Nine days is the floor so that even a refund dated a week back still
    // follows the payment it refunds. The reserved payment is the newest.
    const settledMs =
      RUN_ANCHOR_MS - prng.int(9, 90) * DAY_MS - prng.int(0, 600) * MINUTE_MS;
    const id = `pay-${pad(index, 4)}`;
    const pinned = PINNED_PAYMENTS.get(id);
    rows.push({
      id,
      customerName: CUSTOMER_NAMES[(index - 1) % CUSTOMER_NAMES.length],
      amountMinor: pinned?.minor ?? drawn,
      currency: pinned?.currency ?? drawnCurrency,
      method,
      settledAt: isoZ(
        id === RESERVED_PAYMENT_ID ? RUN_ANCHOR_MS - DAY_MS : settledMs,
      ),
    });
  }
  return rows;
}

// ---------------------------------------------------------------------------
// Planning
// ---------------------------------------------------------------------------

function remainingMinor(plan: Plan, id: string): number {
  const payment = plan.byId.get(id);
  if (!payment) throw new Error(`[seed] unknown payment ${id}.`);
  return payment.amountMinor - (plan.consumed.get(id) ?? 0);
}

/** Round-robin over a shuffled pool, skipping payments with too little left. */
function pickPayment(plan: Plan, minRemaining: number): PaymentSeedRow {
  for (let attempt = 0; attempt < plan.pool.length * 2; attempt += 1) {
    const row = plan.pool[plan.cursor % plan.pool.length];
    plan.cursor += 1;
    if (remainingMinor(plan, row.id) >= minRemaining) return row;
  }
  throw new Error(
    `[seed] no seeded payment has ${minRemaining} minor units left to refund.`,
  );
}

function pinnedPayment(plan: Plan, id: string): PaymentSeedRow {
  const payment = plan.byId.get(id);
  if (!payment) throw new Error(`[seed] pinned payment ${id} is missing.`);
  return payment;
}

function checkerFor(plan: Plan, makerUserId: string): string {
  return plan.prng.pick(CHECKER_POOL.filter((id) => id !== makerUserId));
}

function todayMs(plan: Plan, fromAgo: number, toAgo: number): number {
  const offset = plan.prng.int(fromAgo, toAgo) * MINUTE_MS;
  return Math.max(RUN_ANCHOR_MS - offset, TODAY_FLOOR_MS);
}

function historyMs(plan: Plan, minDaysAgo: number): number {
  const days = plan.prng.int(minDaysAgo, 7);
  return RUN_ANCHOR_MS - days * DAY_MS - plan.prng.int(0, 420) * MINUTE_MS;
}

/** Above the threshold, so it routes to a checker rather than auto-approving. */
function amountFor(plan: Plan, payment: PaymentSeedRow, auto: boolean): number {
  const left = remainingMinor(plan, payment.id);
  if (auto) return plan.prng.int(500, Math.min(left, CHECKER_THRESHOLD_MINOR));
  return plan.prng.int(
    CHECKER_THRESHOLD_MINOR + 100,
    Math.min(left, MAX_REFUND_MINOR),
  );
}

/** Draws the reason and the note here so no caller can forget the note. */
function addDraft(
  plan: Plan,
  base: Omit<RefundDraft, "reasonCode" | "note">,
): void {
  const reasonCode = plan.prng.pick(REASON_POOL);
  const reference = `${plan.prng.int(1000, 9999)}-${plan.prng.int(10, 99)}`;
  const note = plan.prng
    .pick(NOTE_TEMPLATES[reasonCode])
    .replace("{ref}", reference);
  const consumed = plan.consumed.get(base.paymentId) ?? 0;
  plan.consumed.set(base.paymentId, consumed + base.amountMinor);
  plan.drafts.push({ ...base, reasonCode, note });
}

/** The nine pinned historical approvals: the nil-balance leg and eight partials. */
function planPinnedHistory(plan: Plan): void {
  const legs = [
    { id: ZERO_BALANCE_PAYMENT_ID, share: 0.5 },
    ...PARTIAL_PAYMENT_IDS.map((id) => ({ id, share: 0.36 })),
  ];
  for (const leg of legs) {
    const payment = pinnedPayment(plan, leg.id);
    const maker = plan.prng.pick(MAKER_POOL);
    const createdAtMs = historyMs(plan, 2);
    addDraft(plan, {
      paymentId: payment.id,
      amountMinor: Math.round(payment.amountMinor * leg.share),
      state: "approved",
      makerUserId: maker,
      checkerUserId: checkerFor(plan, maker),
      createdAtMs,
      decidedAtMs: createdAtMs + plan.prng.int(20, 600) * MINUTE_MS,
    });
  }
}

function planAwaiting(plan: Plan): void {
  for (const entry of AWAITING_PLAN) {
    const payment =
      entry.payment === null
        ? pickPayment(plan, CHECKER_THRESHOLD_MINOR + 1_000)
        : pinnedPayment(plan, entry.payment);
    addDraft(plan, {
      paymentId: payment.id,
      amountMinor: amountFor(plan, payment, false),
      state: "awaiting_checker",
      makerUserId: entry.maker,
      checkerUserId: null,
      // Breaching rows stay older than the SLA even after an hour of wall-clock
      // drift; the rest stay comfortably inside it for the same reason.
      createdAtMs: entry.breaching
        ? todayMs(plan, 190, 400)
        : todayMs(plan, 5, 45),
      decidedAtMs: null,
    });
  }
}

/** Closes ZERO_BALANCE_PAYMENT_ID out at exactly nil refundable. */
function planZeroBalanceCloser(plan: Plan): void {
  const payment = pinnedPayment(plan, ZERO_BALANCE_PAYMENT_ID);
  const maker = "analyst-2";
  const createdAtMs = todayMs(plan, 200, 420);
  addDraft(plan, {
    paymentId: payment.id,
    amountMinor: remainingMinor(plan, payment.id),
    state: "approved",
    makerUserId: maker,
    checkerUserId: checkerFor(plan, maker),
    createdAtMs,
    decidedAtMs: Math.min(
      createdAtMs + plan.prng.int(15, 120) * MINUTE_MS,
      RUN_ANCHOR_MS - MINUTE_MS,
    ),
  });
}

function planDecided(plan: Plan, batch: DecidedBatch): void {
  for (let index = 0; index < batch.count; index += 1) {
    const floor = batch.auto ? 500 : CHECKER_THRESHOLD_MINOR + 1_000;
    const payment = pickPayment(plan, floor);
    const maker = plan.prng.pick(MAKER_POOL);
    const createdAtMs = batch.today
      ? todayMs(plan, 70, 540)
      : historyMs(plan, 1);
    const decided = batch.auto
      ? createdAtMs
      : Math.min(
          createdAtMs + plan.prng.int(6, 240) * MINUTE_MS,
          RUN_ANCHOR_MS - MINUTE_MS,
        );
    addDraft(plan, {
      paymentId: payment.id,
      amountMinor: amountFor(plan, payment, batch.auto),
      state: batch.state,
      makerUserId: maker,
      checkerUserId: batch.auto ? null : checkerFor(plan, maker),
      createdAtMs,
      decidedAtMs: Math.max(decided, createdAtMs),
    });
  }
}

function buildDrafts(paymentRows: readonly PaymentSeedRow[]): RefundDraft[] {
  const prng = createPrng(SEED + 1);
  const reserved = new Set<string>([
    RESERVED_PAYMENT_ID,
    ZERO_BALANCE_PAYMENT_ID,
    ...PARTIAL_PAYMENT_IDS,
  ]);
  const plan: Plan = {
    prng,
    byId: new Map(paymentRows.map((row) => [row.id, row])),
    pool: prng.shuffle(paymentRows.filter((row) => !reserved.has(row.id))),
    cursor: 0,
    consumed: new Map(),
    drafts: [],
  };

  planPinnedHistory(plan);
  planAwaiting(plan);
  planZeroBalanceCloser(plan);
  for (const batch of DECIDED_BATCHES) planDecided(plan, batch);

  // Oldest first, so `ref-00001` is the oldest refund on the screen and the
  // ids read as an issue order rather than as a generation order.
  plan.drafts.sort((left, right) => left.createdAtMs - right.createdAtMs);
  assertComposition(plan);
  return plan.drafts;
}

// ---------------------------------------------------------------------------
// Fail-fast composition check
//
// The density targets ARE the deliverable, so they are asserted here rather
// than left for a human to notice. seed/verify.ts restates the same numbers
// independently against the database, which is what catches a generator and
// its own assertion drifting together.
// ---------------------------------------------------------------------------

function assertComposition(plan: Plan): void {
  const fail = (message: string): never => {
    throw new Error(`[seed] refunds composition: ${message}`);
  };
  const expect = (label: string, actual: number, want: number): void => {
    if (actual !== want) fail(`${actual} ${label}, expected ${want}`);
  };
  const awaiting = plan.drafts.filter((d) => d.state === "awaiting_checker");
  const slaCutoff = RUN_ANCHOR_MS - SLA_MINUTES * MINUTE_MS;
  const currencies = new Set(
    awaiting.map((d) => plan.byId.get(d.paymentId)?.currency),
  );
  const isSelfRaised = (d: RefundDraft) =>
    d.makerUserId === SIGNED_IN_SUPERVISOR;

  expect("awaiting rows", awaiting.length, AWAITING_PLAN.length);
  expect("locked self-raised cards", awaiting.filter(isSelfRaised).length, 3);
  const breached = awaiting.filter((d) => d.createdAtMs < slaCutoff).length;
  expect("SLA breaches in the tray", breached, 3);
  const today = plan.drafts.filter((d) => d.createdAtMs >= TODAY_FLOOR_MS);
  expect("refunds dated today", today.length, TODAY_TARGET);
  expect("currencies in the tray", currencies.size, CURRENCIES.length);
  const reasons = new Set(plan.drafts.map((d) => d.reasonCode));
  expect("reason codes in use", reasons.size, 5);
  const nilLeft = remainingMinor(plan, ZERO_BALANCE_PAYMENT_ID);
  expect("minor units left on the nil-balance payment", nilLeft, 0);
  const onReserved = plan.consumed.get(RESERVED_PAYMENT_ID) ?? 0;
  expect("minor units refunded against the reserved payment", onReserved, 0);

  const withBalance = PARTIAL_PAYMENT_IDS.filter(
    (id) => remainingMinor(plan, id) > 0 && (plan.consumed.get(id) ?? 0) > 0,
  );
  if (withBalance.length < 6) {
    fail(
      `${withBalance.length} partly refunded payments with balance, want 6+`,
    );
  }
  const pending = new Set(awaiting.map((d) => d.paymentId));
  if (!PARTIAL_PAYMENT_IDS.some((id) => pending.has(id))) {
    fail("no partly refunded payment carries a refund pending approval");
  }

  for (const draft of plan.drafts) {
    const payment = plan.byId.get(draft.paymentId);
    if (!payment) return fail(`draft names unknown payment ${draft.paymentId}`);
    if (draft.createdAtMs < Date.parse(payment.settledAt)) {
      fail(`a refund against ${payment.id} predates its settlement`);
    }
    if (draft.decidedAtMs !== null && draft.decidedAtMs < draft.createdAtMs) {
      fail(`a refund against ${payment.id} was decided before it was raised`);
    }
    if (remainingMinor(plan, payment.id) < 0) {
      fail(`${payment.id} is over-refunded by the seed itself`);
    }
  }
}

// ---------------------------------------------------------------------------
// Rows
// ---------------------------------------------------------------------------

function buildRows(paymentRows: readonly PaymentSeedRow[]): {
  refundRows: RefundSeedRow[];
  auditRows: RefundAuditSeedRow[];
} {
  const byId = new Map(paymentRows.map((row) => [row.id, row]));
  const refundRows: RefundSeedRow[] = [];
  const auditRows: RefundAuditSeedRow[] = [];

  buildDrafts(paymentRows).forEach((draft, position) => {
    const payment = byId.get(draft.paymentId);
    if (!payment) throw new Error(`[seed] unknown payment ${draft.paymentId}.`);
    const id = `ref-${pad(position + 1, 5)}`;
    const createdAt = isoZ(draft.createdAtMs);
    const checker = draft.checkerUserId;
    const auto = draft.state === "approved" && checker === null;
    const amount = money(draft.amountMinor, payment.currency);

    refundRows.push({
      id,
      paymentId: payment.id,
      amountMinor: draft.amountMinor,
      reasonCode: draft.reasonCode,
      note: draft.note,
      state: draft.state,
      makerUserId: draft.makerUserId,
      makerRole: roleOf(draft.makerUserId),
      checkerUserId: checker,
      checkerRole: checker === null ? null : roleOf(checker),
      createdAt,
      decidedAt: draft.decidedAtMs === null ? null : isoZ(draft.decidedAtMs),
    });

    auditRows.push({
      id: `rfa-${pad(auditRows.length + 1, 5)}`,
      refundId: id,
      actorUserId: draft.makerUserId,
      actorRole: roleOf(draft.makerUserId),
      eventType: auto ? "refund_auto_approved" : "refund_requested",
      detail: auto
        ? `auto-approved ${amount} against ${payment.id} (at or below the checker threshold): ${draft.note}`
        : `raised ${amount} against ${payment.id} (above the checker threshold): ${draft.note}`,
      createdAt,
    });

    if (checker === null) return;
    if (draft.decidedAtMs === null) {
      throw new Error(`[seed] ${id} names a checker but no decision time.`);
    }
    const eventType: RefundEventType =
      draft.state === "approved" ? "refund_approved" : "refund_rejected";
    const rejection = REJECTION_REASONS[position % REJECTION_REASONS.length];
    auditRows.push({
      id: `rfa-${pad(auditRows.length + 1, 5)}`,
      refundId: id,
      actorUserId: checker,
      actorRole: roleOf(checker),
      eventType,
      detail:
        draft.state === "approved"
          ? `approved as checker; raised by ${draft.makerUserId}`
          : `rejected as checker: ${rejection}; raised by ${draft.makerUserId}`,
      createdAt: isoZ(draft.decidedAtMs),
    });
  });

  return { refundRows, auditRows };
}

// ---------------------------------------------------------------------------
// Insert
// ---------------------------------------------------------------------------

export interface RefundSeedCounts {
  payments: number;
  refunds: number;
  refund_audit_events: number;
}

function chunk<T>(rows: readonly T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let index = 0; index < rows.length; index += size) {
    chunks.push(rows.slice(index, index + size));
  }
  return chunks;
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
  // The KYC dataset next door is pinned at BASE_NOW; this one follows the
  // machine clock. A machine set before that instant would seed a refunds
  // console that predates the estate it sits inside, with payments settling
  // after cases that reference them. Cheap to check, miserable to debug.
  if (RUN_ANCHOR_MS < Date.parse(BASE_NOW)) {
    throw new Error(
      `[seed] the system clock reads ${isoZ(RUN_ANCHOR_MS)}, which is before ` +
        `the KYC dataset's BASE_NOW (${BASE_NOW}). Fix the clock, not the seed.`,
    );
  }
  const paymentRows = buildPayments(createPrng(SEED));
  const { refundRows, auditRows } = buildRows(paymentRows);

  sqlite.exec(
    "DROP TRIGGER IF EXISTS refund_audit_events_no_update; DROP TRIGGER IF EXISTS refund_audit_events_no_delete;",
  );
  db.delete(refundAuditEvents).run();
  db.delete(refunds).run();
  db.delete(payments).run();

  // SQLite's default bound-variable limit is 32766. Twelve columns times 120
  // refunds clears it today, but these row counts are meant to grow.
  for (const rows of chunk(paymentRows, 100)) {
    db.insert(payments).values(rows).run();
  }
  for (const rows of chunk(refundRows, 100)) {
    db.insert(refunds).values(rows).run();
  }
  for (const rows of chunk(auditRows, 100)) {
    db.insert(refundAuditEvents).values(rows).run();
  }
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
