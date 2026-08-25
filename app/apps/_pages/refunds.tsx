// app/apps/_pages/refunds.tsx
// Mocked first screen: Refunds dashboard (Commercial Payment Operations).
//
// One analyst holds both halves of the control - she raises refunds (maker)
// and countersigns other analysts' refunds (checker) - so the screen is split
// into those two halves side by side rather than stacked into a KPI row over
// a table. The hero is the dual-control approval tray, rendered as decision
// cards and not 36px rows, because an approval is a judgement and a judgement
// needs the amount, the balance left after posting, the reason code with its
// GL account and the maker legible at once. Its distinctive detail is the
// segregation-of-duties lockout stamped in place: the item she raised herself
// stays in her tray, greyed, approve disabled, reason and routed-to approver
// printed on the card. Most tools hide that row or fail on submit; showing
// the lock teaches the control every time it is seen.
//
// No KPI tiles - the only aggregates are the queue counts and the cutoff
// clock, both actionable. Static presentation, hand-written fictional data.

import type { ReactNode } from "react";
import { Badge } from "@/components/badge";
import { DataGrid, type DataGridColumn } from "@/components/data-grid";
import type { Tone } from "@/lib/display";

export const meta = {
  title: "Refunds dashboard",
  subtitle: "Countersign the refunds waiting on you, with the items you raised yourself locked in place, and issue new ones against a live refundable balance without leaving the tray.",
};

const PANEL = "border border-separator-secondary bg-surface-primary";
const HEAD = "flex items-baseline justify-between gap-[var(--space-100)] border-b border-b-[var(--separator-tertiary)] px-[var(--space-150)] py-[var(--space-100)]";
const BTN = "action-text h-[var(--size-base)] border border-separator-secondary bg-surface-primary px-[var(--space-150)] text-content-accent";
const FIELD = "h-[var(--size-base)] w-full border border-separator-secondary bg-surface-primary px-[var(--space-75)]";
const ACT = "action-text h-[var(--size-base)] border px-[var(--space-150)]";
const INERT = "border-separator-tertiary bg-surface-inert text-content-secondary";
const ROW = "border-b border-b-[var(--separator-tertiary)]";

const CLOCKS: readonly (readonly [string, string, string])[] = [
  ["Value date", "Tue 25 Aug 2026", ""],
  ["Ledger cutoff 17:00", "02h 41m left", "text-warning-text"],
  ["Approvals breaching SLA", "2", "text-negative-text"],
  ["Your approval limit", "GBP 25,000.00", ""],
  ["Above limit routes to", "M. Adeyemi / 100,000.00", "text-content-secondary"],
];

const QUEUES: readonly (readonly [string, string, Tone | null])[] = [
  ["Awaiting my approval", "7", "info"],
  ["Breaching SLA", "2", "negative"],
  ["My drafts", "3", null],
  ["Returned by issuer", "4", "negative"],
  ["Approved, unposted", "11", "warning"],
  ["All refunds today", "86", null],
];

const REASONS: readonly (readonly [string, string])[] = [
  ["Duplicate charge", "24"],
  ["Merchant error", "19"],
  ["Goods not received", "17"],
  ["Fee adjustment", "12"],
  ["Fraud confirmed", "9"],
  ["Goodwill", "5"],
];

const UPSTREAM: readonly (readonly [string, string, string, Tone])[] = [
  ["LEDGERCORE", "Balances", "0.4s", "positive"],
  ["KEYSTONE", "Roles and SoD", "0.1s", "positive"],
  ["CONDUIT", "Refund statuses", "94s", "warning"],
];

interface Balance { label: string; value: string; hi?: boolean }
interface Lock { routedTo: string; routedRole: string }
interface Card {
  id: string; payment: string; amount: string; status: string; statusTone: Tone;
  sla: string; slaTone: Tone; counterparty: string; meta: string;
  balances: readonly Balance[]; reason: string; posting: string;
  maker: string; makerAt: string; note: string; rule: string; audit: string; lock?: Lock;
}

const CARDS: readonly Card[] = [
  {
    id: "rfnd_7c31ab", payment: "pay_9f214c", amount: "4,820.00", audit: "Audit trail (6)",
    status: "Awaiting checker", statusTone: "info", sla: "SLA 41m", slaTone: "warning",
    counterparty: "Harlow and Vance Interiors Ltd",
    meta: "acct ****4471 / Faster Payments / settled Thu 20 Aug 2026",
    balances: [
      { label: "Original payment", value: "12,400.00" },
      { label: "Refunded to date", value: "1,260.00" },
      { label: "This refund", value: "4,820.00" },
      { label: "Balance after", value: "6,320.00", hi: true },
    ],
    reason: "Duplicate charge",
    posting: "GL 4102-00 / recon bucket REF-DUP / LEDGERCORE preview OK",
    maker: "Owen Castellan", makerAt: "09:14, Tue 25 Aug 2026 / KEYSTONE id ops.ocastellan",
    note: "Client billed twice on the 20th after a portal retry. Second capture confirmed by the merchant on a recorded call. Partial refund covers the duplicated line only.",
    rule: "Above GBP 2,500.00 - second signature required",
  },
  {
    id: "rfnd_4e09d2", payment: "pay_2b77e1", amount: "18,400.00", audit: "Audit trail (11)",
    status: "Awaiting checker", statusTone: "info", sla: "SLA 12m", slaTone: "negative",
    counterparty: "Nkemdi Trading Company",
    meta: "acct ****9018 / card, Visa / settled Fri 21 Aug 2026",
    balances: [
      { label: "Original payment", value: "18,400.00" },
      { label: "Refunded to date", value: "0.00" },
      { label: "This refund", value: "18,400.00" },
      { label: "Balance after", value: "0.00", hi: true },
    ],
    reason: "Fraud confirmed",
    posting: "GL 4310-00 / recon bucket REF-FRD / case FRD-2026-1187",
    maker: "Sinead Mulqueen", makerAt: "10:52, Tue 25 Aug 2026 / KEYSTONE id ops.smulqueen",
    note: "Full reversal instructed by Financial Crime. Account already restricted in KEYSTONE. Fraud-confirmed items carry a 30 minute approval SLA.",
    rule: "Full value reversal - checker plus fraud desk acknowledgement",
  },
  {
    // The hero detail: raised by the current user, so the tray shows the
    // segregation-of-duties bar in place instead of hiding the row.
    id: "rfnd_a5f660", payment: "pay_63c8d4", amount: "1,150.00", audit: "Audit trail (3)",
    status: "Self-raised", statusTone: "neutral", sla: "SLA 1h 47m", slaTone: "neutral",
    counterparty: "Brackenfield Veterinary Group",
    meta: "acct ****2205 / SEPA / settled Mon 24 Aug 2026",
    balances: [
      { label: "Original payment", value: "3,900.00" },
      { label: "Refunded to date", value: "0.00" },
      { label: "This refund", value: "1,150.00" },
      { label: "Balance after", value: "2,750.00", hi: true },
    ],
    reason: "Goods not received", posting: "GL 4205-00 / recon bucket REF-GNR",
    maker: "you", makerAt: "08:31, Tue 25 Aug 2026 / KEYSTONE id ops.praghunathan",
    note: "Second instalment undelivered, confirmed with the practice manager Mon 24 Aug. Supplier credit note SC-88214 in the case file.",
    rule: "Above GBP 2,500.00 - second signature required",
    lock: { routedTo: "Marcus Adeyemi", routedRole: "Team Lead, limit GBP 100,000.00" },
  },
];

interface Flight {
  id: string; counterparty: string; reason: string; amount: string;
  people: string; status: string; tone: Tone;
}

const FLIGHT: readonly Flight[] = [
  { id: "rfnd_08b3ce", counterparty: "Corran Logistics", reason: "Merchant error", amount: "2,145.00", people: "Castellan / Adeyemi", status: "Returned", tone: "negative" },
  { id: "rfnd_91de07", counterparty: "Ashcombe Dental", reason: "Duplicate charge", amount: "870.40", people: "Mulqueen / you", status: "At risk", tone: "warning" },
  { id: "rfnd_7c31ab", counterparty: "Harlow and Vance", reason: "Duplicate charge", amount: "4,820.00", people: "Castellan / -", status: "Awaiting", tone: "info" },
  { id: "rfnd_1f4a2d", counterparty: "Vellacourt Print", reason: "Goodwill", amount: "125.00", people: "you / Adeyemi", status: "Posted", tone: "neutral" },
  { id: "rfnd_6ba901", counterparty: "Kestrelbank", reason: "Fee adjustment", amount: "318.75", people: "Okonjo / you", status: "Posted", tone: "neutral" },
  { id: "rfnd_4e09d2", counterparty: "Nkemdi Trading", reason: "Fraud confirmed", amount: "18,400.00", people: "Mulqueen / -", status: "Awaiting", tone: "info" },
  { id: "rfnd_5d77e0", counterparty: "Thurlow Grange", reason: "Goods not received", amount: "6,050.00", people: "Castellan / Adeyemi", status: "Sending", tone: "info" },
  { id: "rfnd_2c1908", counterparty: "Pellerin Freight", reason: "Merchant error", amount: "1,004.20", people: "Okonjo / Adeyemi", status: "Rejected", tone: "negative" },
];

const FLIGHT_COLUMNS: readonly DataGridColumn<Flight>[] = [
  { key: "id", header: "Refund", width: "108px", render: (r) => <span className="numeric text-left">{r.id}</span> },
  { key: "counterparty", header: "Counterparty", render: (r) => r.counterparty },
  { key: "reason", header: "Reason", width: "142px", render: (r) => r.reason },
  { key: "amount", header: "Amount", width: "94px", align: "right", render: (r) => r.amount },
  { key: "people", header: "Maker / checker", width: "142px", render: (r) => <span className="text-content-secondary">{r.people}</span> },
  { key: "status", header: "Status", width: "92px", render: (r) => <Badge tone={r.tone}>{r.status}</Badge> },
];

const RESOLVED: readonly (readonly [string, string])[] = [
  ["Original amount", "GBP 3,900.00"],
  ["Refunded to date", "GBP 0.00"],
  ["Pending approval", "GBP 1,150.00"],
  ["Holds or blocks", "None"],
];

const REASON_OPTIONS: readonly string[] = [
  "Goods not received - GL 4205-00 - REF-GNR",
  "Duplicate charge - GL 4102-00 - REF-DUP",
  "Merchant error - GL 4108-00 - REF-MER",
  "Fraud confirmed - GL 4310-00 - REF-FRD",
  "Fee adjustment - GL 4520-00 - REF-FEE",
  "Goodwill - GL 4610-00 - REF-GDW",
];

function RailBlock({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <div className={`${ROW} bg-surface-secondary px-[var(--space-100)] py-[var(--space-50)]`}>
        <span className="label-text">{title}</span>
      </div>
      {children}
    </section>
  );
}

function Labelled({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-[var(--space-25)]">
      <span className="notation text-content-secondary">{label}</span>
      {children}
    </label>
  );
}

function ApprovalCard({ card }: { card: Card }) {
  const locked = Boolean(card.lock);
  return (
    <article className={`border border-l-2 ${locked ? "border-separator-tertiary border-l-neutral-base bg-surface-secondary text-content-secondary" : "border-separator-secondary border-l-accent-500 bg-surface-primary"}`}>
      <div className="flex flex-wrap items-start justify-between gap-[var(--space-150)] p-[var(--space-150)]">
        <div className="flex min-w-0 flex-col gap-[var(--space-50)]">
          <div className="flex flex-wrap items-baseline gap-[var(--space-50)]">
            <span className="numeric text-left text-h4">{card.id}</span>
            <span className="text-content-secondary">against</span>
            <span className="numeric text-left text-content-accent">{card.payment}</span>
          </div>
          <span className="font-semibold text-content-primary">{card.counterparty}</span>
          <span className="text-content-secondary">{card.meta}</span>
        </div>
        <div className="flex flex-col items-end gap-[var(--space-50)]">
          <div className="flex items-baseline gap-[var(--space-50)]">
            <span className="notation text-content-secondary">GBP</span>
            <span className={`numeric text-h2 ${locked ? "text-content-secondary" : "text-content-primary"}`}>{card.amount}</span>
          </div>
          <div className="flex items-center gap-[var(--space-50)]">
            <Badge tone={card.statusTone} title={locked ? "Segregation of duties: you raised this item" : undefined}>{card.status}</Badge>
            <Badge tone={card.slaTone} title="Time left on the approval SLA">{card.sla}</Badge>
          </div>
        </div>
      </div>

      <dl className="flex flex-wrap gap-x-[var(--space-300)] gap-y-[var(--space-100)] border-t border-t-[var(--separator-tertiary)] px-[var(--space-150)] py-[var(--space-100)]">
        {card.balances.map((b) => (
          <div key={b.label} className="flex flex-col gap-[var(--space-25)]">
            <dt className="notation text-content-secondary">{b.label}</dt>
            <dd className={`numeric text-left ${b.hi && !locked ? "font-semibold text-content-primary" : ""}`}>{b.value}</dd>
          </div>
        ))}
      </dl>

      <div className="flex flex-col gap-[var(--space-25)] border-t border-t-[var(--separator-tertiary)] px-[var(--space-150)] py-[var(--space-100)]">
        <span className="font-semibold text-content-primary">{card.reason}</span>
        <span className="notation text-content-secondary">{card.posting}</span>
      </div>

      <div className="flex flex-col gap-[var(--space-50)] border-t border-t-[var(--separator-tertiary)] px-[var(--space-150)] py-[var(--space-100)]">
        <span className="text-content-secondary">
          Raised by <span className="font-semibold text-content-primary">{card.maker}</span> at {card.makerAt}
        </span>
        <p className="border-l-2 border-l-[var(--separator-tertiary)] pl-[var(--space-100)]">{card.note}</p>
      </div>

      {card.lock ? (
        <p className="flex flex-col gap-[var(--space-25)] border-t border-t-[var(--separator-secondary)] bg-neutral-tint px-[var(--space-150)] py-[var(--space-100)] text-neutral-text">
          <span className="notation text-content-primary">Dual control lock</span>
          <span>
            You raised this refund, so you cannot approve it. Routed to <span className="font-semibold text-content-primary">{card.lock.routedTo}</span> ({card.lock.routedRole}). It stays in your tray so the item is not lost from view.
          </span>
        </p>
      ) : (
        <p className="border-t border-t-[var(--separator-tertiary)] px-[var(--space-150)] py-[var(--space-75)]">
          <span className="notation text-content-secondary">{card.rule}</span>
        </p>
      )}

      <div className="flex flex-wrap items-center gap-[var(--space-100)] border-t border-t-[var(--separator-secondary)] px-[var(--space-150)] py-[var(--space-100)]">
        <button
          type="button"
          disabled={locked}
          title={locked ? "Disabled: dual control requires a different approver" : "Approves and queues the posting to LEDGERCORE"}
          className={`${ACT} ${locked ? INERT : "border-accent-600 bg-accent-600 text-surface-primary"}`}
        >
          Approve and post
        </button>
        <button type="button" disabled={locked} className={`${ACT} ${locked ? INERT : "border-negative-base bg-surface-primary text-negative-text"}`}>
          Reject
        </button>
        <button type="button" className={BTN}>Ledger preview</button>
        {locked ? <button type="button" className={BTN}>Recall to draft</button> : null}
        <span className="notation ml-auto text-content-accent">{card.audit}</span>
      </div>
    </article>
  );
}

export default function RefundsPage() {
  return (
    <div className="flex flex-col gap-[var(--space-100)]">
      <section className={`${PANEL} flex flex-wrap items-center gap-x-[var(--space-300)] gap-y-[var(--space-100)] p-[var(--space-150)]`}>
        {CLOCKS.map(([label, value, tone]) => (
          <div key={label} className="flex flex-col gap-[var(--space-25)]">
            <span className="notation text-content-secondary">{label}</span>
            <span className={`numeric text-left ${tone}`}>{value}</span>
          </div>
        ))}
        <div className="ml-auto flex items-center gap-[var(--space-50)]">
          <span className="font-semibold">Priya Raghunathan</span>
          <Badge tone="info" title="Can raise refunds">Maker</Badge>
          <Badge tone="info" title="Can countersign other analysts' refunds">Checker</Badge>
          <Badge tone="neutral">UAT</Badge>
        </div>
      </section>

      <div className="grid grid-cols-[216px_minmax(0,1fr)_340px] items-start gap-[var(--space-100)]">
        <nav className={PANEL}>
          <RailBlock title="Work queues">
            <ul>
              {QUEUES.map(([label, count, tone], index) => (
                <li
                  key={label}
                  aria-current={index === 0 || undefined}
                  className={`${ROW} flex items-center justify-between gap-[var(--space-50)] border-l-2 px-[var(--space-100)] py-[var(--space-75)] ${index === 0 ? "border-l-accent-500 bg-selectable-selected font-semibold" : "border-l-transparent"}`}
                >
                  <span className="truncate">{label}</span>
                  {tone === "negative" ? (
                    <Badge tone="negative" emphasis="loud" title="Past the approval SLA">{count}</Badge>
                  ) : tone ? (
                    <Badge tone={tone}>{count}</Badge>
                  ) : (
                    <span className="numeric text-content-secondary">{count}</span>
                  )}
                </li>
              ))}
            </ul>
          </RailBlock>

          <RailBlock title="Reason code">
            <ul>
              {REASONS.map(([label, count]) => (
                <li key={label} className={`${ROW} flex items-center justify-between gap-[var(--space-50)] px-[var(--space-100)] py-[var(--space-50)]`}>
                  <span className="truncate text-content-secondary">{label}</span>
                  <span className="numeric text-content-secondary">{count}</span>
                </li>
              ))}
            </ul>
          </RailBlock>

          <RailBlock title="Upstream systems">
            <ul>
              {UPSTREAM.map(([system, role, lag, tone]) => (
                <li key={system} className={`${ROW} flex flex-col gap-[var(--space-25)] px-[var(--space-100)] py-[var(--space-75)]`}>
                  <div className="flex items-center justify-between gap-[var(--space-50)]">
                    <span className="notation">{system}</span>
                    <Badge tone={tone}>{lag}</Badge>
                  </div>
                  <span className="text-content-secondary">{role}</span>
                </li>
              ))}
            </ul>
            <p className="px-[var(--space-100)] py-[var(--space-75)] text-warning-text">CONDUIT event lag above 60s. Refund status may trail the ledger.</p>
          </RailBlock>
        </nav>

        <main className="flex min-w-0 flex-col gap-[var(--space-100)]">
          <section className={PANEL}>
            <div className={HEAD}>
              <div className="flex items-baseline gap-[var(--space-100)]">
                <h2 className="text-h3">Awaiting your approval</h2>
                <Badge tone="info" title="A second, different signature is required">Dual control</Badge>
              </div>
              <span className="notation text-content-secondary">7 items / oldest 1h 19m / sorted by SLA remaining</span>
            </div>
            <div className="flex flex-col gap-[var(--space-100)] p-[var(--space-150)]">
              {CARDS.map((card) => (
                <ApprovalCard key={card.id} card={card} />
              ))}
            </div>
            <p className="flex items-center justify-between gap-[var(--space-100)] border-t border-t-[var(--separator-secondary)] px-[var(--space-150)] py-[var(--space-100)]">
              <span className="label-text font-normal">Showing 3 of 7. Two items above your GBP 25,000.00 limit are routed to Marcus Adeyemi.</span>
              <button type="button" className={BTN}>Show all 7</button>
            </p>
          </section>

          <section className={PANEL}>
            <div className={HEAD}>
              <h2 className="text-h4">In flight today</h2>
              <span className="notation text-content-secondary">86 refunds / GBP 412,880.15 gross / 4 returned / 11 unposted</span>
            </div>
            <DataGrid
              columns={FLIGHT_COLUMNS}
              rows={FLIGHT}
              rowKey={(row) => row.id}
              rowTone={(row) => (row.tone === "info" ? null : row.tone)}
            />
            <p className="label-text border-t border-t-[var(--separator-secondary)] px-[var(--space-150)] py-[var(--space-100)] font-normal">Rows 1-8 of 86. Balances from LEDGERCORE, statuses from CONDUIT (94s lag).</p>
          </section>
        </main>

        <aside className={PANEL}>
          <div className={HEAD}>
            <h2 className="text-h4">Issue a refund</h2>
            <Badge tone="neutral">Maker</Badge>
          </div>

          <div className={`${ROW} flex flex-col gap-[var(--space-50)] p-[var(--space-150)]`}>
            <Labelled label="Payment lookup">
              <div className="flex gap-[var(--space-50)]">
                <input className={`${FIELD} numeric text-left`} defaultValue="pay_63c8d4" spellCheck={false} readOnly />
                <button type="button" className={BTN}>Resolve</button>
              </div>
            </Labelled>
            <span className="text-content-secondary">
              Recent: <span className="numeric text-left">pay_9f214c</span> / <span className="numeric text-left">pay_2b77e1</span> / <span className="numeric text-left">pay_7d0c19</span>
            </span>
          </div>

          <div className={`${ROW} flex flex-col gap-[var(--space-75)] bg-surface-tertiary p-[var(--space-150)]`}>
            <div className="flex items-center gap-[var(--space-50)]">
              <span className="numeric text-left text-h4">pay_63c8d4</span>
              <Badge tone="positive">Settled</Badge>
              <Badge tone="neutral">SEPA</Badge>
            </div>
            <span className="font-semibold">Brackenfield Veterinary Group</span>
            <span className="text-content-secondary">acct ****2205 / settled Mon 24 Aug 2026 / value date 2026-08-24</span>
            <dl className="flex flex-col gap-[var(--space-25)] border-t border-t-[var(--separator-tertiary)] pt-[var(--space-75)]">
              {RESOLVED.map(([label, value]) => (
                <div key={label} className="flex items-baseline justify-between gap-[var(--space-100)]">
                  <dt className="text-content-secondary">{label}</dt>
                  <dd className="numeric">{value}</dd>
                </div>
              ))}
              <div className="flex items-baseline justify-between gap-[var(--space-100)] border-t border-t-[var(--separator-secondary)] pt-[var(--space-50)]">
                <dt className="label-text">Refundable balance</dt>
                <dd className="numeric text-h3">2,750.00</dd>
              </div>
            </dl>
            <span className="notation text-content-secondary">Source LEDGERCORE, read 11:02:47. Excludes the GBP 1,150.00 already pending.</span>
          </div>

          <div className="flex flex-col gap-[var(--space-100)] p-[var(--space-150)]">
            <Labelled label="Refund type">
              <div className="flex">
                <span className="action-text flex h-[var(--size-base)] flex-1 items-center justify-center border border-accent-600 bg-accent-600 text-surface-primary">Full balance</span>
                <span className="action-text flex h-[var(--size-base)] flex-1 items-center justify-center border border-l-0 border-separator-secondary text-content-secondary">Partial</span>
              </div>
            </Labelled>

            <Labelled label="Amount (GBP)">
              <input className={`${FIELD} numeric`} defaultValue="2,750.00" readOnly />
            </Labelled>

            <Labelled label="Reason code">
              <select className={FIELD} defaultValue={REASON_OPTIONS[0]} disabled>
                {REASON_OPTIONS.map((o) => <option key={o}>{o}</option>)}
              </select>
            </Labelled>
            <span className="notation text-content-secondary">Posts to GL 4205-00. Reconciles in bucket REF-GNR on the daily break report.</span>

            <Labelled label="Internal note (the checker sees this)">
              <textarea rows={3} readOnly className="w-full border border-separator-secondary bg-surface-primary p-[var(--space-75)]" defaultValue="Second instalment undelivered, confirmed with the practice manager Mon 24 Aug. Supplier credit note SC-88214 in the case file." />
            </Labelled>

            <p className="flex flex-col gap-[var(--space-25)] border border-warning-base bg-warning-tint p-[var(--space-100)] text-warning-text">
              <span className="notation">Routes to a checker</span>
              <span>GBP 2,750.00 is above the GBP 2,500.00 dual control threshold. You will not be able to approve your own item.</span>
            </p>

            <div className="flex gap-[var(--space-50)]">
              <button type="button" className={`${ACT} flex-1 border-accent-600 bg-accent-600 text-surface-primary`}>Submit for approval</button>
              <button type="button" className={BTN}>Save draft</button>
            </div>
            <span className="notation text-content-secondary">idempotency-key idem_5a1f90c4e7 / KEYSTONE ops.praghunathan</span>
          </div>
        </aside>
      </div>
    </div>
  );
}
