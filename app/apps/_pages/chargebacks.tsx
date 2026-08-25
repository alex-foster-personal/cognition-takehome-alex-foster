// app/apps/_pages/chargebacks.tsx
// Mocked first screen: Chargeback and dispute manager (Card Disputes, Acquiring).
//
// A missed scheme deadline is an automatic loss with no appeal, so the screen
// answers "what dies today" before anything else. Every clock on it is a
// per-stage scheme window in UTC, never a "days open" column.
//
// The hero is a shared lifecycle ruler - INQ, CB, REP, P-ARB, ARB - pinned
// above the queue, with every dispute's countdown lane drawn against that same
// ruler: vertical position is deadline urgency, horizontal position is
// lifecycle progress. The active segment fills by the elapsed fraction of that
// stage's own window in breach-proximity colour, with a marker at the deadline.
// A countdown chip gives the number and hides the shape - a case that has
// burned 90 percent of a 30-day representment window looks nothing like a
// fresh pre-arb, even where both print "2d".
//
// Supporting it, the case panel carries the weighted evidence-pack meter with
// per-item provenance, because accept-or-represent turns on pack completeness
// rather than on argument quality.
//
// Static presentation only. Every value below is hand-written and fictional.

import { Badge } from "@/components/badge";
import type { Tone } from "@/lib/display";

export const meta = {
  title: "Chargeback and dispute manager",
  subtitle:
    "Every open dispute drawn against one scheme lifecycle ruler, so the closest clock and the case's place in the escalation ladder read in a single glance.",
};

const PANEL = "border border-separator-secondary bg-surface-primary";
const HEAD =
  "flex items-baseline justify-between gap-[var(--space-100)] border-b border-b-[var(--separator-tertiary)] px-[var(--space-150)] py-[var(--space-100)]";
const CELL = "px-[var(--space-75)] py-[var(--space-50)]";
const BTN =
  "action-text h-[var(--size-base)] w-full border border-separator-secondary bg-surface-primary px-[var(--space-100)] text-content-accent";

/** Breach proximity against the current stage's scheme window. */
type Prox = "breach" | "soon" | "open" | "won";

const PROX: Record<Prox, { fill: string; row: string; left: string }> = {
  breach: { fill: "bg-negative-base", row: "bg-negative-tint", left: "text-negative-text font-semibold" },
  soon: { fill: "bg-warning-base", row: "bg-warning-tint", left: "text-warning-text" },
  open: { fill: "bg-info-base", row: "", left: "text-content-secondary" },
  won: { fill: "bg-positive-base", row: "text-content-secondary", left: "text-positive-text" },
};

const STAGES = ["INQ", "CB", "REP", "P-ARB", "ARB"] as const;

// ---------------------------------------------------------------- strip ----

const PRESSURE: readonly (readonly [string, string, string, string])[] = [
  ["Breaching 24 to 72h", "3 cases", "7,251.20 exposed", "text-warning-text"],
  ["Merchant evidence under 48h", "6 cases", "Dependency, not ours", ""],
  ["VAMP dispute ratio", "0.58%", "32 bps under 0.90% threshold", ""],
  ["Representment win rate 30d", "61.4%", "142 of 231 filed", ""],
  ["Net recovered MTD", "184,220.10", "After scheme fees", "text-positive-text"],
];

// ------------------------------------------------------------- left rail ----

const BUCKETS: readonly (readonly [string, string, boolean?])[] = [
  ["Inquiry / alert", "6"],
  ["First chargeback", "14"],
  ["Representment drafting", "9", true],
  ["Representment filed", "11"],
  ["Pre-arbitration", "5"],
  ["Arbitration", "2"],
  ["Closed this month", "38"],
];

const VIEWS: readonly (readonly [string, string, Tone | null])[] = [
  ["My breaches today", "4", "negative"],
  ["Unassigned over 1,000", "7", null],
  ["Merchant evidence overdue", "6", "warning"],
];

// ----------------------------------------------------------------- queue ----

interface Dispute {
  id: string;
  merchant: string;
  mid: string;
  holder: string;
  code: string;
  amount: string;
  stage: number;
  /** Elapsed fraction of the CURRENT stage's scheme window, as a percentage. */
  elapsed: number;
  prox: Prox;
  left: string;
  selected?: boolean;
}

const DISPUTES: readonly Dispute[] = [
  { id: "dp_20260824_07", merchant: "Northwind Tackle Co", mid: "4471-99820", holder: "K. Abioye", code: "V 10.4", amount: "1,284.00", stage: 2, elapsed: 86, prox: "breach", left: "17h 12m", selected: true },
  { id: "dp_20260824_03", merchant: "Halcyon Rail Group", mid: "4471-30514", holder: "M. Devereux", code: "MC 4853", amount: "486.50", stage: 3, elapsed: 92, prox: "breach", left: "21h 04m" },
  { id: "dp_20260822_14", merchant: "Ostgate Freight Ltd", mid: "4471-11207", holder: "T. Mbeki", code: "MC 4837", amount: "2,940.00", stage: 4, elapsed: 78, prox: "breach", left: "22h 41m" },
  { id: "dp_20260823_02", merchant: "Cinderhill Brewing", mid: "4471-70663", holder: "R. Vasquez", code: "V 13.1", amount: "318.75", stage: 2, elapsed: 71, prox: "breach", left: "23h 58m" },
  { id: "dp_20260821_09", merchant: "Pelham Optics Ltd", mid: "4471-40188", holder: "J. Oyelaran", code: "V 10.4", amount: "5,410.00", stage: 2, elapsed: 64, prox: "soon", left: "1d 09h" },
  { id: "dp_20260820_05", merchant: "Saltmarsh Interiors", mid: "4471-88302", holder: "A. Feldmann", code: "AX C08", amount: "742.20", stage: 1, elapsed: 58, prox: "soon", left: "1d 18h" },
  { id: "dp_20260819_11", merchant: "Bramwell Cycle Works", mid: "4471-52940", holder: "D. Achterberg", code: "MC 4855", amount: "1,099.00", stage: 3, elapsed: 52, prox: "soon", left: "2d 05h" },
  { id: "dp_20260818_06", merchant: "Quarry Lane Foods", mid: "4471-61775", holder: "S. Nakamura", code: "V 13.6", amount: "210.00", stage: 1, elapsed: 44, prox: "open", left: "4d 11h" },
  { id: "dp_20260817_12", merchant: "Verity Home Audio", mid: "4471-33019", holder: "L. Brannigan", code: "V 10.4", amount: "3,860.00", stage: 2, elapsed: 31, prox: "open", left: "9d 02h" },
  { id: "dp_20260816_01", merchant: "Kettering Optical", mid: "4471-27744", holder: "P. Okafor", code: "MC 4837", amount: "655.40", stage: 0, elapsed: 22, prox: "open", left: "12d 16h" },
  { id: "dp_20260812_08", merchant: "Marlow Garden Supply", mid: "4471-90551", holder: "H. Iversen", code: "V 13.1", amount: "88.90", stage: 4, elapsed: 100, prox: "won", left: "closed" },
  { id: "dp_20260809_04", merchant: "Thorne and Whitcombe", mid: "4471-14620", holder: "C. Delacroix", code: "MC 4853", amount: "1,470.00", stage: 3, elapsed: 100, prox: "won", left: "closed" },
];

// ------------------------------------------------------------ case panel ----

const FACTS: readonly (readonly [string, string, boolean?])[] = [
  ["VROL case", "CB-4471-2026-0824-07", true],
  ["Original transaction", "Fri 07 Aug 2026 19:42 UTC", true],
  ["Auth code", "0Q84T2", true],
  ["Chargeback received", "Mon 24 Aug 2026 06:11 UTC", true],
  ["Merchant", "Northwind Tackle Co / MID 4471-99820"],
  ["Cardholder token", "vh_tok_9d41c8e2", true],
];

type EvState = "present" | "partial" | "missing";

interface Evidence {
  item: string;
  weight: number;
  state: EvState;
  detail: string;
  source: string;
}

const EV: Record<EvState, { bar: string; tone: Tone; label: string }> = {
  present: { bar: "bg-positive-base", tone: "positive", label: "held" },
  partial: { bar: "bg-warning-base", tone: "warning", label: "partial" },
  missing: { bar: "bg-surface-inert", tone: "neutral", label: "missing" },
};

const PACK: readonly Evidence[] = [
  { item: "Prior undisputed history (CE3.0)", weight: 20, state: "present", detail: "2 qualifying, 163d and 83d prior", source: "VAULTHOUSE" },
  { item: "3DS authentication and ECI", weight: 15, state: "present", detail: "ECI 06, attempted, no shift", source: "VAULTHOUSE" },
  { item: "Device fingerprint match", weight: 15, state: "present", detail: "Matches both prior orders", source: "VAULTHOUSE" },
  { item: "AVS result", weight: 10, state: "present", detail: "Y, full street and postcode", source: "VAULTHOUSE" },
  { item: "CVV2 result", weight: 10, state: "present", detail: "M, match", source: "VAULTHOUSE" },
  { item: "IP geolocation vs AVS address", weight: 10, state: "present", detail: "Same city, 4 km apart", source: "VAULTHOUSE" },
  { item: "Signed proof of delivery", weight: 10, state: "partial", detail: "Carrier scan held, no signature captured", source: "CONDUIT" },
  { item: "Terms accepted timestamp", weight: 5, state: "missing", detail: "Merchant has not uploaded", source: "Merchant" },
  { item: "Refund policy shown at checkout", weight: 5, state: "missing", detail: "Not captured at auth time", source: "Merchant" },
];

const ECONOMICS: readonly (readonly [string, string, string])[] = [
  ["Exposure if accepted", "1,284.00 debit to merchant", "text-negative-text"],
  ["Pre-arbitration fee", "25.00 if the issuer escalates", ""],
  ["Arbitration filing and review", "500.00 + 250.00, loser pays", "text-warning-text"],
  ["Modelled win at 85 weighted", "71% for Visa 10.4 card-absent", "text-positive-text"],
  ["Expected value, represent", "+896.10 against -1,284.00 accept", "text-positive-text"],
];

// ------------------------------------------------------------ primitives ----

function Lane({ stage, elapsed, prox }: { stage: number; elapsed: number; prox: Prox }) {
  return (
    <div className="flex h-[10px] items-stretch gap-[1px]">
      {STAGES.map((name, index) => {
        if (prox === "won") {
          return <div key={name} className="flex-1 bg-positive-base" />;
        }
        if (index < stage) {
          return <div key={name} className="flex-1 bg-neutral-base" />;
        }
        if (index > stage) {
          return <div key={name} className="flex-1 bg-surface-inert" />;
        }
        return (
          <div key={name} className="relative flex-1 overflow-hidden bg-surface-inert">
            <span
              className={`absolute inset-y-0 left-0 ${PROX[prox].fill}`}
              style={{ width: `${elapsed}%` }}
            />
            <span className="absolute inset-y-0 right-0 w-[2px] bg-content-primary" />
          </div>
        );
      })}
    </div>
  );
}

function Ruler() {
  return (
    <div className="flex gap-[1px]">
      {STAGES.map((name) => (
        <div
          key={name}
          className="notation flex-1 border-t border-t-[var(--separator-tertiary)] pt-[var(--space-25)] text-center text-content-secondary"
        >
          {name}
        </div>
      ))}
    </div>
  );
}

function KeyValue({ label, value, tone }: { label: string; value: string; tone?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-[var(--space-100)] border-b border-b-[var(--separator-tertiary)] pb-[var(--space-25)]">
      <span className="label-text font-normal">{label}</span>
      <span className={`text-right ${tone ?? ""}`}>{value}</span>
    </div>
  );
}

// ------------------------------------------------------------------ page ----

export default function ChargebacksPage() {
  return (
    <div className="flex flex-col gap-[var(--space-100)]">
      {/* Deadline pressure strip. Clock pressure, not vanity metrics: the one
          loud badge on the screen is the count that is about to cost money. */}
      <section
        className={`${PANEL} flex flex-wrap items-center gap-x-[var(--space-300)] gap-y-[var(--space-100)] p-[var(--space-150)]`}
      >
        <div className="flex items-center gap-[var(--space-100)] border-r border-r-[var(--separator-tertiary)] pr-[var(--space-300)]">
          <Badge tone="negative" emphasis="loud" title="Current-stage scheme deadline expires within 24 hours. A breach is an automatic loss with no appeal route.">
            4 breach under 24h
          </Badge>
          <span className="numeric text-left">5,029.25 exposed</span>
        </div>
        {PRESSURE.map(([label, value, hint, tone]) => (
          <div key={label} className="flex flex-col gap-[var(--space-25)]">
            <span className="notation text-content-secondary">{label}</span>
            <span className={`numeric text-left ${tone}`}>{value}</span>
            <span className="text-content-secondary text-[11px]">{hint}</span>
          </div>
        ))}
        <span className="notation ml-auto text-content-secondary" data-demo-note="">
          CONDUIT 14:12Z / VAULTHOUSE 14:11Z / LEDGERCORE 14:12Z
        </span>
      </section>

      <div className="grid grid-cols-[196px_minmax(0,1fr)_364px] items-start gap-[var(--space-100)]">
        {/* Left rail: lifecycle order, never alphabetical. */}
        <nav className={PANEL}>
          <div className={HEAD}>
            <h2 className="text-h4">Lifecycle</h2>
            <span className="numeric text-content-secondary">47 open</span>
          </div>
          <ul>
            {BUCKETS.map(([label, count, active]) => (
              <li
                key={label}
                aria-current={active || undefined}
                className={`flex items-baseline justify-between gap-[var(--space-50)] border-b border-b-[var(--separator-tertiary)] border-l-2 px-[var(--space-100)] py-[var(--space-75)] ${active ? "border-l-accent-500 bg-selectable-selected font-semibold" : "border-l-transparent"}`}
              >
                <span className="truncate">{label}</span>
                <span className="numeric text-content-secondary">{count}</span>
              </li>
            ))}
          </ul>
          <div className="border-b border-b-[var(--separator-tertiary)] bg-surface-secondary px-[var(--space-100)] py-[var(--space-50)]">
            <span className="notation text-content-secondary">Saved views</span>
          </div>
          <ul>
            {VIEWS.map(([label, count, tone]) => (
              <li
                key={label}
                className="flex items-center justify-between gap-[var(--space-50)] border-b border-b-[var(--separator-tertiary)] px-[var(--space-100)] py-[var(--space-75)]"
              >
                <span className="truncate text-content-accent">{label}</span>
                {tone ? (
                  <Badge tone={tone}>{count}</Badge>
                ) : (
                  <span className="numeric text-content-secondary">{count}</span>
                )}
              </li>
            ))}
          </ul>
        </nav>

        {/* Hero: one lifecycle ruler, one countdown lane per dispute. */}
        <section className={`${PANEL} min-w-0`}>
          <div className={HEAD}>
            <h2 className="text-h4">Deadline lane</h2>
            <span className="notation text-content-secondary">Sorted by time to deadline / UTC</span>
          </div>
          <table className="w-full table-fixed border-collapse">
            <colgroup>
              <col className="w-[108px]" />
              <col className="w-[136px]" />
              <col className="w-[82px]" />
              <col className="w-[62px]" />
              <col className="w-[76px]" />
              <col />
              <col className="w-[66px]" />
            </colgroup>
            <thead>
              <tr className="border-b border-b-[var(--separator-secondary)] bg-surface-secondary align-bottom">
                <th className={`label-text text-left ${CELL}`}>Dispute</th>
                <th className={`label-text text-left ${CELL}`}>Merchant</th>
                <th className={`label-text text-left ${CELL}`}>Cardholder</th>
                <th className={`label-text text-left ${CELL}`}>Code</th>
                <th className={`label-text text-right ${CELL}`}>Amount</th>
                <th className={CELL}>
                  <Ruler />
                </th>
                <th className={`label-text text-right ${CELL}`}>Left</th>
              </tr>
            </thead>
            <tbody>
              {DISPUTES.map((dispute) => (
                <tr
                  key={dispute.id}
                  aria-current={dispute.selected || undefined}
                  className={`border-b border-b-[var(--separator-tertiary)] border-l-2 ${
                    dispute.selected ? "border-l-accent-500" : "border-l-transparent"
                  } ${PROX[dispute.prox].row}`}
                >
                  <td className={`numeric text-left ${CELL}`}>{dispute.id}</td>
                  <td className={CELL}>
                    <span className="block truncate">{dispute.merchant}</span>
                    <span className="notation text-content-secondary">MID {dispute.mid}</span>
                  </td>
                  <td className={`truncate ${CELL}`}>{dispute.holder}</td>
                  <td className={`numeric text-left ${CELL}`}>{dispute.code}</td>
                  <td className={`numeric ${CELL}`}>{dispute.amount}</td>
                  <td className={CELL}>
                    <Lane stage={dispute.stage} elapsed={dispute.elapsed} prox={dispute.prox} />
                  </td>
                  <td className={`numeric ${CELL} ${PROX[dispute.prox].left}`}>{dispute.left}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="label-text px-[var(--space-150)] py-[var(--space-100)] font-normal">
            Fill is the elapsed fraction of the current stage&apos;s own scheme window; the marker
            is that stage&apos;s deadline. Windows differ per stage, which is why a single
            &quot;days open&quot; column tells the analyst nothing.
          </p>
        </section>

        {/* Case panel: the accept-or-represent decision, with the pack in view. */}
        <div className="flex flex-col gap-[var(--space-100)]">
          <section className={`${PANEL} p-[var(--space-150)]`}>
            <div className="flex items-baseline justify-between gap-[var(--space-100)]">
              <h2 className="numeric text-h3 text-left">dp_20260824_07</h2>
              <span className="numeric text-h3">1,284.00</span>
            </div>
            <div className="mt-[var(--space-50)] flex flex-wrap items-center gap-[var(--space-50)]">
              <Badge tone="negative" title="Fraud, card-absent environment">
                Visa 10.4
              </Badge>
              <Badge tone="neutral">Representment</Badge>
              <Badge tone="warning">Scheme fee 15.00</Badge>
            </div>
            <dl className="mt-[var(--space-100)] flex flex-wrap gap-x-[var(--space-200)] gap-y-[var(--space-75)] border-t border-t-[var(--separator-tertiary)] pt-[var(--space-100)]">
              {FACTS.map(([label, value, mono]) => (
                <div key={label} className="flex flex-col gap-[var(--space-25)]">
                  <dt className="notation text-content-secondary">{label}</dt>
                  <dd className={mono ? "numeric text-left" : ""}>{value}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section className={`${PANEL} border-l-2 border-l-negative-base bg-negative-tint p-[var(--space-150)]`}>
            <div className="flex items-baseline justify-between gap-[var(--space-100)]">
              <span className="notation text-negative-text">Representment window</span>
              <span className="numeric text-h2 text-negative-text">17h 12m</span>
            </div>
            <p className="mt-[var(--space-50)] text-negative-text">
              Closes Tue 25 Aug 2026 23:59 UTC. On breach the case closes as an automatic loss,
              the merchant is debited in full, and there is no appeal route.
            </p>
          </section>

          <section className={`${PANEL} flex flex-col gap-[var(--space-50)] p-[var(--space-150)]`}>
            <span className="notation text-content-secondary">Liability position / VAULTHOUSE</span>
            <KeyValue label="Compelling Evidence 3.0" value="Qualifies, 2 prior undisputed" tone="text-positive-text" />
            <KeyValue label="3DS liability shift" value="ECI 06, no shift, merchant liable" tone="text-negative-text" />
          </section>

          {/* The supporting element: weighted, not a tick count, because the
              items are not worth the same to a Visa 10.4 representment. */}
          <section className={PANEL}>
            <div className={HEAD}>
              <h2 className="text-h4">Evidence pack</h2>
              <span className="numeric text-content-secondary">85 of 100 weighted</span>
            </div>
            <div className="p-[var(--space-150)]">
              <div className="flex h-[10px] items-stretch gap-[1px]">
                {PACK.map((entry) => (
                  <div
                    key={entry.item}
                    className={EV[entry.state].bar}
                    style={{ width: `${entry.weight}%` }}
                  />
                ))}
              </div>
              <ul className="mt-[var(--space-100)]">
                {PACK.map((entry) => (
                  <li
                    key={entry.item}
                    className="flex items-baseline justify-between gap-[var(--space-100)] border-b border-b-[var(--separator-tertiary)] py-[var(--space-50)]"
                  >
                    <span className="min-w-0">
                      <span className="block truncate">
                        {entry.item}
                        <span className="numeric ml-[var(--space-50)] text-content-secondary">
                          {entry.weight}
                        </span>
                      </span>
                      <span className="notation text-content-secondary">
                        {entry.source} / {entry.detail}
                      </span>
                    </span>
                    <Badge tone={EV[entry.state].tone}>{EV[entry.state].label}</Badge>
                  </li>
                ))}
              </ul>
            </div>
          </section>

          <section className={`${PANEL} flex flex-col gap-[var(--space-50)] p-[var(--space-150)]`}>
            <span className="notation text-content-secondary">Decision economics</span>
            {ECONOMICS.map(([label, value, tone]) => (
              <KeyValue key={label} label={label} value={value} tone={tone} />
            ))}
          </section>

          <section className={`${PANEL} flex flex-col gap-[var(--space-75)] p-[var(--space-150)]`}>
            <button type="button" className={`${BTN} border-accent-600 bg-accent-100`}>
              Build representment pack
            </button>
            <button type="button" className={BTN}>
              Request evidence from merchant
            </button>
            <button type="button" className={`${BTN} text-negative-text`}>
              Accept liability, post write-off
            </button>
            <p className="label-text font-normal">
              Accepting posts a 1,284.00 write-off to LEDGERCORE against MID 4471-99820 and closes
              the case. It is final: there is no route back to representment once filed.
            </p>
          </section>

          <p className="notation text-content-secondary" data-demo-note="">
            LEDGERCORE lc_post_88241 / VAULTHOUSE vh_tok_9d41c8e2 / CONDUIT synced 3m ago
          </p>
        </div>
      </div>
    </div>
  );
}
