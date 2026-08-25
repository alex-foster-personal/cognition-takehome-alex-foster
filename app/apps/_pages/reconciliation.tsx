// app/apps/_pages/reconciliation.tsx
// Mocked first screen: Reconciliation breaks (Cash and Nostro recs desk).
//
// An exception workbench, not a dashboard. The overnight run already matched
// 97 percent of both sides; the analyst only ever sees the residue, and her
// day is bounded by the aged-break review at 16:00. So the layout is the
// workflow: an account rail answering "where" with a five-bucket aging heat
// strip per account, a deliberately narrow queue answering "which", and an
// investigation pane answering "why and what now".
//
// The hero is the delta gutter. LEDGERCORE and the correspondent statement
// render the same field ladder in two symmetric columns, with the computed
// difference printed on the row between them. Rows that agree stay grey; only
// disagreeing rows light up, so the analyst reads three lines instead of
// eighteen. Ranked candidates sit beneath, because changing which statement
// line you compare against is the most common act on this screen.
//
// No KPI tiles: every count here is a count of work, and the run totals earn
// one dense text strip rather than a row of large-type cards. The write-off
// tab shows its approval state rather than pretending it is a one-click
// action, because on this desk it is a four-eyes event with a reason code.
//
// Static presentation only. Every value below is hand-written and fictional.

import type { ReactNode } from "react";
import { Badge } from "@/components/badge";
import type { Tone } from "@/lib/display";

export const meta = {
  title: "Reconciliation breaks",
  subtitle:
    "Work the overnight residue account by account: what our books say, what the correspondent sent, and exactly which field kept the two apart.",
};

const PANEL = "border border-separator-secondary bg-surface-primary";
const BTN =
  "action-text h-[var(--size-base)] border border-separator-secondary bg-surface-primary px-[var(--space-150)] text-content-accent";
const HEAD =
  "flex items-baseline justify-between gap-[var(--space-100)] border-b border-b-[var(--separator-tertiary)] px-[var(--space-150)] py-[var(--space-100)]";
const CELL =
  "border-b border-b-[var(--separator-tertiary)] px-[var(--space-100)] py-[var(--space-75)]";
const GUT = "border-x border-x-[var(--separator-secondary)] text-center";
const GRP =
  "border-b border-b-[var(--separator-tertiary)] bg-surface-secondary px-[var(--space-100)] py-[var(--space-50)]";

/** Feed and match context: read-only, and the only place run totals appear. */
const RUN: readonly (readonly [string, string, string])[] = [
  ["Run", "REC-2026-08-25-EOD", ""],
  ["LEDGERCORE GL extract", "04:12 / 2,526 rows", ""],
  ["STRATA MT940 and MT950", "05:03 / 2,491 rows", ""],
  ["STRATA scheme settlement", "05:41 / late by 38m", "text-warning-text"],
  ["Auto-matched", "2,467 / 97.7 pct", ""],
  ["Versus 10-run average", "-0.9 pt", "text-warning-text"],
  ["Open breaks", "44", ""],
  ["Net open exposure", "USD 1,304,882.16", ""],
];

// --------------------------------------------------------------------------
// Account rail. Severity is a property of the aging bucket rather than of the
// count, because that is how the desk talks about it: an aged nostro break is
// an audit problem long before it is a money problem.

const BUCKETS = ["0-1d", "2-5d", "6-15d", "16-30d", "31d+"] as const;

const HEAT_CLASS: readonly string[] = [
  "bg-neutral-tint text-neutral-text",
  "bg-info-tint text-info-text",
  "bg-accent-200 text-accent-800",
  "bg-warning-tint text-warning-text",
  "bg-negative-tint text-negative-text",
];

/** [nickname, currency, account number and BIC, net exposure, aging counts] */
type Account = readonly [string, string, string, string, readonly number[]];

const SELECTED_ACCOUNT = "NOS-10240 / HLVRNOK1";

const ACCOUNTS: readonly (readonly [string, readonly Account[]])[] = [
  ["Nostro", [
    ["Halvorsen USD nostro", "USD", SELECTED_ACCOUNT, "418,204.00", [2, 3, 1, 2, 3]],
    ["Barwick GBP nostro", "GBP", "NOS-10344 / TRTMGB2L", "51,207.35", [0, 1, 1, 0, 0]],
    ["Ribeira EUR nostro", "EUR", "NOS-10265 / BRIBPTPL", "96,110.42", [1, 0, 2, 1, 0]],
    ["Nordkapp NOK nostro", "NOK", "NOS-10288 / NDKPNOK2", "2,884,900.00", [0, 2, 0, 0, 1]],
  ]],
  ["Correspondent", [
    ["Aurelia custody", "USD", "COR-20455 / AURLUS44", "208,331.90", [0, 1, 1, 1, 0]],
    ["Cedarline clearing", "USD", "COR-20410 / CDRLUS33", "12,940.00", [1, 0, 0, 0, 0]],
  ]],
  ["Card scheme settlement", [
    ["Kestrel settlement", "GBP", "SCH-30120", "8,415.60", [2, 1, 0, 0, 0]],
    ["Palladine settlement", "EUR", "SCH-30144", "64,002.18", [0, 0, 1, 0, 1]],
  ]],
];

// --------------------------------------------------------------------------
// Break queue, grouped by aging bucket, sorted age then absolute value. Two
// lines per row: identity and flags above, counterparty and owner below.

/** [break id, description, amount, age and detected date, flags] */
type Break = readonly [string, string, string, string, readonly (readonly [string, Tone])[]];

/** [bucket label, count and value, left-edge severity, breaks] */
type QueueGroup = readonly [string, string, string, readonly Break[]];

const SELECTED_BREAK = "br-2026-08125";

const QUEUE: readonly QueueGroup[] = [
  ["31d+ aged", "3 / USD 41,806.00", "border-l-negative-base", [
    [SELECTED_BREAK, "Unmatched ledger / Halvorsen Bank AS / P. Raghunathan",
      "USD 12,480.00", "34d / Wed 22 Jul",
      [["SLA breached 34d", "negative"], ["Candidate 92 pct", "info"]]],
    ["br-2026-08093", "Unmatched statement / Halvorsen Bank AS / unassigned",
      "USD 24,900.00", "41d / Wed 15 Jul",
      [["SLA breached 41d", "negative"], ["Repeat reference", "neutral"]]],
    ["br-2026-08101", "Fee difference / Halvorsen Bank AS / P. Raghunathan",
      "USD 4,426.00", "37d / Sun 19 Jul",
      [["Pending write-off approval", "warning"]]],
  ]],
  ["16-30d", "2 / USD 302,918.00", "border-l-warning-base", [
    ["br-2026-08118", "Amount mismatch / Halvorsen Bank AS / P. Raghunathan",
      "USD 298,412.00", "28d / Tue 28 Jul",
      [["SLA at risk 28d", "warning"], ["Material", "negative"]]],
    ["br-2026-08120", "Unmatched statement / Halvorsen Bank AS / D. Okonjo",
      "USD 4,506.00", "24d / Sat 1 Aug", [["Chased Mon 17 Aug", "neutral"]]],
  ]],
];

// --------------------------------------------------------------------------
// The hero. Lit rows are the only ones the analyst actually has to read.

type DeltaTone = "agree" | "quiet" | "warn" | "bad";

/** [field, our value, their value, computed delta, tone, monospace] */
type DeltaRow = readonly [string, string, string, string, DeltaTone, boolean];

const GUTTER_CLASS: Record<DeltaTone, string> = {
  agree: "bg-surface-secondary text-content-secondary",
  quiet: "bg-surface-secondary text-content-secondary",
  warn: "border border-warning-base bg-warning-tint text-warning-text",
  bad: "border border-negative-base bg-negative-tint text-negative-text",
};

const DELTAS: readonly DeltaRow[] = [
  ["Record id", "LC-JRN-88412-006", "ST-940-2026204-0117", "=", "agree", true],
  ["Amount", "12,480.00 USD", "12,480.00 USD", "0.00 within tolerance", "agree", true],
  ["Debit or credit", "DR", "CR", "Mirrored as expected", "agree", true],
  ["Value date", "Mon 20 Jul 2026", "Wed 22 Jul 2026", "+2d", "warn", true],
  ["Posting date", "Mon 20 Jul 2026", "Wed 22 Jul 2026", "+2d", "warn", true],
  ["Reference", "MRDN/PMT/2026/0071842/HLV", "MRDN/PMT/20260",
    "ref 82 pct / truncated at 16 chars", "bad", true],
  ["Narrative", "Outgoing customer payment, corporate", "FUNDS TRF ORD MERIDIAN FINL",
    "No basis to compare", "quiet", false],
  ["Counterparty", "Aldergate Logistics Ltd", "ALDERGATE LOGISTICS", "=", "agree", false],
  ["Channel", "Wire, high value", "SWIFT MT103", "=", "agree", false],
];

/** [rank, statement record, what differs, amount, confidence, bar colour] */
type Candidate = readonly [string, string, string, string, number, string];

const CANDIDATES: readonly Candidate[] = [
  ["1", "ST-940-2026204-0117 / Halvorsen Bank AS",
    "Value date +2d, reference truncated at 16 chars", "12,480.00", 92, "bg-positive-base"],
  ["2", "ST-940-2026206-0043 / Halvorsen Bank AS",
    "Amount -4.50 correspondent fee, reference differs, +4d", "12,475.50", 61, "bg-warning-base"],
  ["3", "2 lines summed / 0189 + 0190",
    "One-to-many split, counterparty differs", "12,480.00", 44, "bg-neutral-base"],
];

/** [verdict, tone, rule id, rule name, what the engine saw] */
const RULES: readonly (readonly [string, Tone, string, string, string])[] = [
  ["Passed", "positive", "R-02", "Amount and currency exact",
    "12,480.00 USD on both sides"],
  ["Soft fail", "warning", "R-08", "Value date within 1 business day",
    "Shift of 2 days; the correspondent posts on receipt, not on value"],
  ["Hard fail", "negative", "R-14", "End-to-end reference exact",
    "Statement reference truncated at 16 characters, 82 pct similarity"],
  ["Not evaluated", "neutral", "R-21", "Narrative fuzzy match",
    "Skipped; R-14 is a hard gate on this rule set"],
];

const WRITE_OFF: readonly (readonly [string, string, string])[] = [
  ["Proposed amount", "USD 12,480.00", ""],
  ["Account tolerance", "USD 250.00", "text-content-secondary"],
  ["Approval level", "Desk head, four eyes", "text-warning-text"],
  ["Reason code", "Not selected", "text-content-secondary"],
  ["Maker", "P. Raghunathan", ""],
  ["Checker", "M. Oyelaran, not yet sent", "text-warning-text"],
];

const FACTS: readonly (readonly [string, string])[] = [
  ["Detected", "Wed 22 Jul 2026"],
  ["Rule set", "NOSTRO-USD-V7"],
  ["Account tolerance", "USD 250.00"],
  ["Status", "Investigating"],
  ["Repeat cause", "6 of 11 open on this account"],
];

const TABS: readonly string[] = [
  "Write-off approval",
  "Audit trail (6)",
  "Counterparty chase (2)",
  "Linked items (2)",
];

// --------------------------------------------------------------------------

function HeatStrip({ heat }: { heat: readonly number[] }) {
  return (
    <div className="grid grid-cols-5 gap-px" aria-hidden>
      {heat.map((count, index) => (
        <span
          key={BUCKETS[index]}
          title={`${BUCKETS[index]}: ${count} open`}
          className={`numeric px-[var(--space-25)] py-px text-center text-[10px] ${
            count === 0 ? "bg-surface-secondary text-content-secondary" : HEAT_CLASS[index]
          }`}
        >
          {count === 0 ? "-" : count}
        </span>
      ))}
    </div>
  );
}

function Panel({ title, stamp, hero, children }: {
  title: string;
  stamp: string;
  hero?: boolean;
  children: ReactNode;
}) {
  return (
    <section className={`${PANEL} ${hero ? "border-t-2 border-t-[var(--content-primary)]" : ""}`}>
      <div className={HEAD}>
        <h2 className={hero ? "text-h3" : "text-h4"}>{title}</h2>
        <span className="notation text-content-secondary">{stamp}</span>
      </div>
      {children}
    </section>
  );
}

export default function ReconciliationPage() {
  return (
    <div className="flex flex-col gap-[var(--space-100)]">
      <section
        className={`${PANEL} flex flex-wrap items-center gap-x-[var(--space-300)] gap-y-[var(--space-100)] p-[var(--space-150)]`}
      >
        {RUN.map(([label, value, tone]) => (
          <div key={label} className="flex flex-col gap-[var(--space-25)]">
            <span className="notation text-content-secondary">{label}</span>
            <span className={`numeric text-left ${tone}`}>{value}</span>
          </div>
        ))}
        <span className="notation ml-auto text-content-secondary" data-demo-note="">
          Candidate engine last ranked 06:02
        </span>
      </section>

      <div className="grid grid-cols-[236px_384px_minmax(0,1fr)] items-start gap-[var(--space-100)]">
        <nav className={PANEL}>
          <div className={HEAD}>
            <h2 className="text-h4">Accounts by aging</h2>
            <span className="numeric text-content-secondary">12 mine</span>
          </div>
          <div className={`${GRP} grid grid-cols-5 gap-px`}>
            {BUCKETS.map((bucket) => (
              <span key={bucket} className="notation text-center text-content-secondary">
                {bucket}
              </span>
            ))}
          </div>
          {ACCOUNTS.map(([group, accounts]) => (
            <section key={group}>
              <div className={GRP}>
                <span className="label-text">{group}</span>
              </div>
              <ul>
                {accounts.map(([nickname, ccy, ref, exposure, heat]) => (
                  <li
                    key={ref}
                    aria-current={ref === SELECTED_ACCOUNT || undefined}
                    className={`flex flex-col gap-[var(--space-25)] border-b border-b-[var(--separator-tertiary)] border-l-2 p-[var(--space-100)] ${
                      ref === SELECTED_ACCOUNT
                        ? "border-l-accent-500 bg-selectable-selected"
                        : "border-l-transparent"
                    }`}
                  >
                    <div className="flex items-baseline justify-between gap-[var(--space-50)]">
                      <span className="truncate font-semibold">{nickname}</span>
                      <span className="numeric text-content-secondary">{ccy}</span>
                    </div>
                    <div className="flex items-baseline justify-between gap-[var(--space-50)]">
                      <span className="numeric truncate text-left text-content-secondary">
                        {ref}
                      </span>
                      <span className="numeric font-semibold">{exposure}</span>
                    </div>
                    <HeatStrip heat={heat} />
                  </li>
                ))}
              </ul>
            </section>
          ))}
          <p className="p-[var(--space-100)] text-content-secondary">
            Exposure is net open breaks in account currency. Aging counts are struck at
            the run value date, not at today.
          </p>
        </nav>

        <section className={`${PANEL} min-w-0`}>
          <div className={HEAD}>
            <h2 className="text-h4">Break queue</h2>
            <span className="numeric text-content-secondary">14 of 44</span>
          </div>
          <div className={`${GRP} flex flex-wrap items-baseline gap-x-[var(--space-150)] gap-y-[var(--space-50)]`}>
            <span className="numeric text-left">account = NOS-10240</span>
            <span className="notation text-content-secondary">Sort</span>
            <span className="font-semibold">age, then value</span>
          </div>
          {QUEUE.map(([bucket, summary, severity, breaks]) => (
            <section key={bucket}>
              <div className={`${GRP} flex items-baseline justify-between gap-[var(--space-50)] border-t border-t-[var(--separator-tertiary)]`}>
                <span className="label-text">{bucket}</span>
                <span className="numeric text-content-secondary">{summary}</span>
              </div>
              <ul>
                {breaks.map(([id, line, amount, age, flags]) => (
                  <li
                    key={id}
                    aria-current={id === SELECTED_BREAK || undefined}
                    className={`flex items-start gap-[var(--space-100)] border-b border-b-[var(--separator-tertiary)] border-l-2 p-[var(--space-100)] ${severity} ${
                      id === SELECTED_BREAK ? "bg-selectable-selected" : ""
                    }`}
                  >
                    <div className="flex min-w-0 flex-1 flex-col gap-[var(--space-25)]">
                      <div className="flex flex-wrap items-center gap-[var(--space-50)]">
                        <span className="numeric text-left font-semibold">{id}</span>
                        {flags.map(([label, tone]) => (
                          <Badge key={label} tone={tone}>
                            {label}
                          </Badge>
                        ))}
                      </div>
                      <span className="truncate text-content-secondary">{line}</span>
                    </div>
                    <div className="flex flex-col gap-[var(--space-25)]">
                      <span className="numeric font-semibold">{amount}</span>
                      <span
                        className={`numeric ${
                          severity === "border-l-negative-base"
                            ? "text-negative-text"
                            : "text-content-secondary"
                        }`}
                      >
                        {age}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ))}
          <p className="p-[var(--space-100)] text-content-secondary">
            Nine more in 6-15d, 2-5d and 0-1d, all inside SLA. Keyboard: j and k
            traverse, m confirms a match, w opens write-off, a assigns.
          </p>
        </section>

        <main className="flex min-w-0 flex-col gap-[var(--space-100)]">
          <section className={`${PANEL} p-[var(--space-150)]`}>
            <div className="flex flex-wrap items-start justify-between gap-[var(--space-150)]">
              <div className="flex flex-col gap-[var(--space-50)]">
                <h2 className="numeric text-h3 text-left">{SELECTED_BREAK}</h2>
                <div className="flex flex-wrap items-center gap-[var(--space-50)]">
                  <Badge tone="neutral">Unmatched ledger</Badge>
                  <Badge tone="negative" emphasis="loud" title="Desk SLA is 5 days">
                    SLA breached 34d
                  </Badge>
                  <Badge tone="warning">Aged 31d+</Badge>
                  <Badge tone="info">P. Raghunathan</Badge>
                </div>
              </div>
              <div>
                <div className="numeric text-h2">USD 12,480.00</div>
                <div className="notation text-right text-content-secondary">
                  Halvorsen USD nostro / NOS-10240
                </div>
              </div>
            </div>
            <dl className="mt-[var(--space-100)] flex flex-wrap gap-x-[var(--space-300)] gap-y-[var(--space-100)] border-y border-y-[var(--separator-tertiary)] py-[var(--space-100)]">
              {FACTS.map(([label, value]) => (
                <div key={label} className="flex flex-col gap-[var(--space-25)]">
                  <dt className="notation text-content-secondary">{label}</dt>
                  <dd className="numeric text-left">{value}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-[var(--space-100)] flex flex-wrap items-center gap-[var(--space-100)]">
              <button type="button" className={`${BTN} border-accent-600 bg-accent-600 text-surface-primary`}>
                Confirm match
              </button>
              <button type="button" className={BTN}>Create adjusting journal</button>
              <button type="button" className={BTN}>Chase counterparty</button>
              <button type="button" className={`${BTN} border-negative-base text-negative-text`}>
                Propose write-off
              </button>
              <button type="button" className={BTN}>Escalate</button>
              <span className="notation ml-auto text-content-secondary">
                Recorded against {SELECTED_BREAK}
              </span>
            </div>
          </section>

          <Panel
            hero
            title="Match evidence: ledger versus statement"
            stamp="Comparing against candidate 1 of 3"
          >
            <div className="grid grid-cols-[128px_minmax(0,1fr)_196px_minmax(0,1fr)]">
              <div className={`${CELL} bg-surface-secondary`} />
              <div className={`${CELL} bg-surface-secondary`}>
                <div className="label-text text-content-primary">LEDGERCORE / our books</div>
                <div className="numeric text-left text-content-secondary">
                  GL 10240 / Nostro Halvorsen USD
                </div>
              </div>
              <div className={`${CELL} ${GUT} bg-surface-inert`}>
                <span className="notation">Computed delta</span>
              </div>
              <div className={`${CELL} bg-surface-secondary`}>
                <div className="label-text text-content-primary">STRATA / MT940 statement</div>
                <div className="numeric text-left text-content-secondary">
                  Halvorsen Bank AS / stmt 2026-204
                </div>
              </div>

              {DELTAS.map(([label, ours, theirs, delta, tone, mono]) => {
                const lit = tone === "warn" || tone === "bad";
                const value = `${CELL} break-words ${mono ? "numeric text-left" : ""} ${
                  lit ? "font-semibold" : "text-content-secondary"
                }`;
                return (
                  <div key={label} className="contents">
                    <div className={`${CELL} label-text ${lit ? "text-content-primary" : "font-normal"}`}>
                      {label}
                    </div>
                    <div className={value}>{ours}</div>
                    <div className={`${CELL} ${GUT}`}>
                      <span className={`notation inline-block px-[var(--space-75)] py-[var(--space-25)] ${GUTTER_CLASS[tone]}`}>
                        {delta}
                      </span>
                    </div>
                    <div className={value}>{theirs}</div>
                  </div>
                );
              })}
            </div>
            <div className="flex flex-wrap items-center gap-[var(--space-150)] border-t border-t-[var(--separator-secondary)] bg-surface-secondary p-[var(--space-100)]">
              <span className="notation">Engine verdict</span>
              <Badge tone="warning">Blocked on reference rule R-14</Badge>
              <span className="flex items-center gap-[var(--space-50)]">
                <span className="notation text-content-secondary">Confidence</span>
                <span className="block h-[6px] w-[120px] bg-surface-inert">
                  <span className="block h-full w-[92%] bg-positive-base" />
                </span>
                <span className="numeric font-semibold">92 pct</span>
              </span>
              <span className="flex-1 text-content-secondary">
                Amount and counterparty agree. A two-day value date shift and a
                16-character reference truncation are the only reasons this did not
                auto-match.
              </span>
            </div>
          </Panel>

          <Panel
            title="Candidate matches"
            stamp="Ranked by confidence / selecting one recomputes the gutter"
          >
            <ul>
              {CANDIDATES.map(([rank, record, why, amount, confidence, bar]) => (
                <li
                  key={rank}
                  aria-current={rank === "1" || undefined}
                  className={`grid grid-cols-[28px_minmax(0,1fr)_120px_150px] items-center gap-[var(--space-100)] border-b border-b-[var(--separator-tertiary)] border-l-2 px-[var(--space-100)] py-[var(--space-75)] ${
                    rank === "1"
                      ? "border-l-accent-500 bg-selectable-selected"
                      : "border-l-transparent"
                  }`}
                >
                  <span className="numeric text-center font-semibold">{rank}</span>
                  <span className="min-w-0">
                    <span className="numeric block truncate text-left">{record}</span>
                    <span className="block truncate text-content-secondary">{why}</span>
                  </span>
                  <span className="numeric font-semibold">{amount}</span>
                  <span className="flex items-center gap-[var(--space-50)]">
                    <span className="block h-[6px] flex-1 bg-surface-inert">
                      <span className={`block h-full ${bar}`} style={{ width: `${confidence}%` }} />
                    </span>
                    <span className="numeric w-[52px]">{confidence} pct</span>
                  </span>
                </li>
              ))}
            </ul>
          </Panel>

          <Panel title="Why it broke out" stamp="NOS-10240 / rule set NOSTRO-USD-V7">
            <ul>
              {RULES.map(([verdict, tone, rule, name, detail]) => (
                <li
                  key={rule}
                  className="flex flex-wrap items-baseline gap-[var(--space-100)] border-b border-b-[var(--separator-tertiary)] px-[var(--space-150)] py-[var(--space-75)]"
                >
                  <Badge tone={tone}>{verdict}</Badge>
                  <span className="numeric text-left font-semibold">{rule}</span>
                  <span>{name}</span>
                  <span className="flex-1 text-content-secondary">{detail}</span>
                </li>
              ))}
            </ul>
            <p className="p-[var(--space-150)] text-content-secondary">
              This cause accounts for 6 of the 11 open breaks on Halvorsen since Fri 3
              Jul 2026. Relaxing R-14 to a 16-character prefix comparison would have
              auto-matched all six.
            </p>
          </Panel>

          <section className={PANEL}>
            <div className="flex flex-wrap items-center gap-[var(--space-50)] border-b border-b-[var(--separator-secondary)] bg-surface-secondary px-[var(--space-100)] py-[var(--space-50)]">
              {TABS.map((tab, index) => (
                <span
                  key={tab}
                  aria-current={index === 0 || undefined}
                  className={`action-text border px-[var(--space-150)] py-[var(--space-50)] ${
                    index === 0
                      ? "border-separator-secondary bg-surface-primary text-content-primary"
                      : "border-transparent text-content-accent"
                  }`}
                >
                  {tab}
                </span>
              ))}
            </div>
            <dl className="flex flex-wrap gap-x-[var(--space-300)] gap-y-[var(--space-100)] p-[var(--space-150)]">
              {WRITE_OFF.map(([label, value, tone]) => (
                <div key={label} className="flex flex-col gap-[var(--space-25)]">
                  <dt className="notation text-content-secondary">{label}</dt>
                  <dd className={`numeric text-left ${tone}`}>{value}</dd>
                </div>
              ))}
            </dl>
            <p className="border-t border-t-[var(--separator-tertiary)] bg-warning-tint p-[var(--space-100)] text-warning-text">
              <span className="notation">Write-off blocked</span> A 92 pct candidate is
              open on this break. Desk policy blocks a write-off while any candidate
              above 75 pct is unresolved. Reject the candidate first, then pick a reason
              code and send to the checker; nobody can be both maker and checker on the
              same break.
            </p>
          </section>
        </main>
      </div>
    </div>
  );
}
