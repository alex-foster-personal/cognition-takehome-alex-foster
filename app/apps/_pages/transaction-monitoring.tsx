// app/apps/_pages/transaction-monitoring.tsx
// Mocked first screen: Transaction monitoring alerts (Financial Crime Ops).
//
// The unit of work is one scenario alert against observed behaviour, and 90
// plus percent close as false positives, so the screen is built for a fast
// well-evidenced no rather than for investigation. Three columns follow the
// triage sentence - pick work, read the behaviour, dispose - with the triage
// panel always mounted and the disposition pinned where the eye ends, because
// disposing an alert must never cost a navigation.
//
// The hero is the behaviour strip: a 30-day dual-sided daily bar chart drawn
// inline in every queue row, credits above the axis and debits below, scaled
// to the subject's own maximum, alert window banded, tripping days marked in
// the scenario's sentiment colour. Each scenario family has its own silhouette
// - structuring a comb, pass-through mirrored pairs, geography outliers on a
// flat baseline - so the analyst triages by shape and rejects the obviously
// periodic false positives without opening anything. No KPI row: a metric this
// analyst cannot act on this shift is their manager's screen, not theirs.
//
// Static presentation only. Every value below is hand-written and fictional.

import { Badge } from "@/components/badge";
import type { Tone } from "@/lib/display";

export const meta = {
  title: "Transaction monitoring alerts",
  subtitle:
    "Triage scenario alerts by the shape of the behaviour that tripped the rule, confirm it against the transaction evidence, then close or promote with a reason code that stands up to QA.",
};

const PANEL = "border border-separator-secondary bg-surface-primary";
const CELL = "px-[var(--space-100)] py-[var(--space-50)]";
const HAIRLINE = "border-b border-b-[var(--separator-tertiary)]";
const HEAD = "label-text text-[10px] uppercase tracking-[0.08em] text-left";
const BTN = "action-text h-[var(--size-base)] border border-separator-secondary bg-surface-primary px-[var(--space-150)] text-content-accent";
const FIELD = "h-[var(--size-base)] w-full border border-separator-secondary bg-surface-primary px-[var(--space-50)]";
const SWATCH: Record<string, string> = {
  negative: "bg-negative-base", warning: "bg-warning-base",
  info: "bg-info-base", neutral: "bg-gray-300",
};

// ------------------------------------------------------- the hero: behaviour

type StripTone = "negative" | "warning" | "info";

interface Strip {
  /** One signed value per day: credits positive, debits negative. */
  series: readonly number[];
  /** Inclusive day indices of the alert window, banded in scenario tint. */
  band: readonly [number, number];
  /** Day indices of the transactions that tripped the scenario. */
  trip: readonly number[];
  tone: StripTone;
  label: string;
}

function BehaviourStrip({ strip, width, height, axis = false }: {
  strip: Strip; width: number; height: number; axis?: boolean;
}) {
  const { series, band, trip, tone, label } = strip;
  const slot = width / series.length;
  const barWidth = Math.max(2, slot - 1.4);
  const mid = height / 2;
  const scale = (mid - (axis ? 16 : 3)) / Math.max(...series.map(Math.abs));
  const mark = `var(--${tone}-base)`;
  const bandX = (band[0] * slot).toFixed(2);
  const bandW = ((band[1] - band[0] + 1) * slot).toFixed(2);
  return (
    <svg viewBox={`0 0 ${width} ${height}`} width={width} height={height} role="img" aria-label={label}>
      <rect x={bandX} y="0" width={bandW} height={height} fill={`var(--${tone}-tint)`} />
      <rect x={bandX} y="0" width={bandW} height={height} fill="none" stroke={mark} strokeOpacity="0.45" />
      {series.map((value, day) => (
        <rect key={day} width={barWidth.toFixed(2)}
          x={(day * slot + (slot - barWidth) / 2).toFixed(2)}
          y={(value > 0 ? mid - Math.abs(value) * scale : mid).toFixed(2)}
          height={Math.max(value === 0 ? 0 : 1, Math.abs(value) * scale).toFixed(2)}
          fill={trip.includes(day) ? mark : "var(--gray-500)"}
          fillOpacity={trip.includes(day) ? "1" : value > 0 ? "0.85" : "0.5"} />
      ))}
      <line x1="0" y1={mid} x2={width} y2={mid} stroke="var(--separator-primary)" />
      {axis ? (
        <g fontSize="9" fill="var(--gray-500)">
          <text x="2" y="10">credits</text>
          <text x="2" y={height - 13}>debits</text>
          <text x="2" y={height - 1} fontFamily="var(--font-mono)">Sat 26 Jul 2026</text>
          <text x={width - 2} y={height - 1} textAnchor="end" fontFamily="var(--font-mono)">Tue 25 Aug 2026</text>
          <text x={width - 2} y="10" textAnchor="end" fontWeight="600" fill={mark}>alert window Fri 21 - Mon 24 Aug</text>
        </g>
      ) : null}
    </svg>
  );
}

// ---------------------------------------------------------------------- data

const FEEDS: readonly (readonly [string, string, Tone])[] = [
  ["LEDGERCORE", "06:12", "positive"], ["PARTYVIEW", "05:55", "positive"],
  ["CONDUIT", "06:10", "positive"], ["STRATA", "04:30, stale 2h", "warning"],
];

const RAIL: readonly { title: string; items: readonly (readonly [string, string, string?])[] }[] = [
  { title: "My work", items: [
    ["Assigned to me", "31"], ["Pending information", "6"],
    ["Awaiting QA sample", "4"], ["Promoted this week", "3"] ] },
  { title: "Regulatory clock", items: [
    ["Breached", "2", "negative"], ["Due under 24h", "7", "warning"],
    ["Due under 72h", "12", "info"], ["Due this week", "10", "neutral"] ] },
  { title: "Scenario family", items: [
    ["Structuring", "9"], ["Rapid pass-through", "8"], ["Counterparty geography", "7"],
    ["Funnel account", "4"], ["Volume vs profile", "3"] ] },
];

const AGING: readonly (readonly [string, number])[] = [
  ["negative", 6.5], ["warning", 22.5], ["info", 38.7], ["neutral", 32.3],
];

interface Alert {
  id: string; scenario: string; sla: string; slaTone: Tone; state: string;
  stateTone: Tone; subject: string; partyType: string; risk: string;
  riskTone: Tone; relationship: string; exposure: string; score: string;
  prior: string; strip?: Strip; selected?: boolean;
}

const ALERTS: readonly Alert[] = [
  {
    id: "TM-20260824-041", scenario: "PTH-01 Rapid pass-through", selected: true,
    sla: "Breached 6h", slaTone: "negative", state: "In review", stateTone: "info",
    subject: "Bracken Hollow Trading LLC", partyType: "Entity", relationship: "7 mo",
    risk: "Risk med", riskTone: "warning", prior: "2 prior, last closed FP",
    exposure: "GBP 2,340,000 in 4 days / 11 txns", score: "STRATA 87, +31 vs base",
    strip: {
      tone: "negative", band: [21, 29], trip: [21, 22, 23, 24, 25, 26, 27, 28, 29],
      label: "Matched credit and debit pairs through the alert window, mirrored about the axis",
      series: [4, -3, 2, -2, 6, -5, 1, 0, 3, -2, 5, -4, 2, -1, 0, 4, -3, 2, -2, 6,
        -5, 52, -50, 64, -61, 44, -42, 58, -56, 38],
    },
  },
  {
    id: "TM-20260824-038", scenario: "STR-03 Cash structuring below threshold",
    sla: "Breached 2h", slaTone: "negative", state: "New", stateTone: "neutral",
    subject: "Ardleigh Fenn Cash and Carry Ltd", partyType: "Entity", relationship: "3 yr 2 mo",
    risk: "Risk high", riskTone: "negative", prior: "3 prior, last closed FP",
    exposure: "GBP 84,600 in 9 days / 9 txns", score: "STRATA 91, +44 vs base",
    strip: {
      tone: "negative", band: [20, 29], trip: [20, 21, 22, 24, 25, 26, 28, 29],
      label: "A comb of near identical cash credits sitting just under the reporting threshold",
      series: [3, 0, 4, -2, 2, 0, 5, -3, 1, 0, 3, -1, 2, 0, 4, -2, 3, 0, 2, -1,
        34, 33, 35, 0, 34, 33, 34, 0, 35, 33],
    },
  },
  {
    id: "TM-20260823-112", scenario: "GEO-02 Unexpected counterparty geography",
    sla: "Due in 09h", slaTone: "warning", state: "New", stateTone: "neutral",
    subject: "Tolmere Bay Shipping SA", partyType: "Entity", relationship: "5 yr 1 mo",
    risk: "Risk med", riskTone: "warning", prior: "No prior alerts",
    exposure: "GBP 611,400 in 2 days / 2 txns", score: "STRATA 74, +9 vs base",
    strip: {
      tone: "warning", band: [28, 29], trip: [28, 29],
      label: "Two outliers against an otherwise flat and periodic settlement baseline",
      series: [5, -4, 6, -5, 4, -3, 5, -4, 6, -5, 4, -4, 5, -3, 6, -5, 4, -4, 5, -3,
        6, -5, 4, -3, 5, -4, 6, -5, 48, -46],
    },
  },
  {
    id: "TM-20260823-097", scenario: "VOL-05 Volume versus expected profile",
    sla: "Due in 22h", slaTone: "warning", state: "Pending info", stateTone: "info",
    subject: "P. Okonkwo-Rees", partyType: "Individual", relationship: "11 yr 4 mo",
    risk: "Risk low", riskTone: "positive", prior: "1 prior, closed FP",
    exposure: "GBP 96,200 in 30 days / 41 txns", score: "STRATA 66, +2 vs base",
  },
  {
    id: "TM-20260822-054", scenario: "FUN-04 Funnel account",
    sla: "Due in 41h", slaTone: "info", state: "New", stateTone: "neutral",
    subject: "Quillon Reach Metals FZE", partyType: "Entity", relationship: "1 yr 8 mo",
    risk: "Risk high", riskTone: "negative", prior: "4 prior, last promoted",
    exposure: "GBP 1,105,000 in 12 days / 34 txns", score: "STRATA 82, +18 vs base",
  },
  {
    id: "TM-20260822-031", scenario: "STR-03 Cash structuring below threshold",
    sla: "Due Fri 28 Aug", slaTone: "neutral", state: "New", stateTone: "neutral",
    subject: "Verity Sladen", partyType: "Individual", relationship: "6 yr 9 mo",
    risk: "Risk low", riskTone: "positive", prior: "No prior alerts",
    exposure: "GBP 27,400 in 14 days / 12 txns", score: "STRATA 61, -4 vs base",
  },
];

const FLOW: readonly (readonly [string, string, boolean?])[] = [
  ["Total in", "2,340,000"], ["Total out", "2,298,000"],
  ["Retained", "1.8 pct", true], ["Median dwell", "41 min", true],
];

const WHY: readonly (readonly [string, string, string, string, Tone])[] = [
  ["Credits in rolling 7d", "> 500,000", "2,340,000", "4.7x", "negative"],
  ["Out over in ratio", "> 0.90", "0.982", "Breach", "negative"],
  ["Median dwell time", "< 24h", "41 min", "Breach", "negative"],
  ["Distinct beneficiaries", "<= 3", "2", "Breach", "negative"],
  ["Beneficiary jurisdiction", "not in expected set", "KD, SV", "Contrib", "warning"],
];

const EVIDENCE: readonly (readonly [string, string, string, string, string, boolean?])[] = [
  ["21 Aug 09:14", "CR", "420,000", "Corvane Trading Oy", "NV", true],
  ["21 Aug 09:55", "DR", "418,000", "Marrow Point SA", "KD", true],
  ["21 Aug 14:02", "CR", "560,000", "Linnet Grove Ltd", "TA", true],
  ["21 Aug 14:48", "DR", "556,000", "Marrow Point SA", "KD", true],
  ["22 Aug 08:31", "CR", "380,000", "Corvane Trading Oy", "NV", true],
  ["22 Aug 09:12", "DR", "374,000", "Hesper Quay FZE", "SV", true],
  ["23 Aug 11:07", "CR", "560,000", "Linnet Grove Ltd", "TA", true],
  ["23 Aug 11:44", "DR", "566,000", "Marrow Point SA", "KD", true],
  ["24 Aug 10:20", "CR", "420,000", "Corvane Trading Oy", "NV", true],
  ["24 Aug 11:02", "DR", "384,000", "Hesper Quay FZE", "SV", true],
  ["24 Aug 16:38", "DR", "1,240", "Meridian account fee", "GB"],
];

const REASON_CODES: readonly string[] = [
  "Select a reason code", "FP - known and evidenced business activity",
  "FP - within customer expected profile", "FP - upstream data quality defect",
  "FP - duplicate of an existing alert", "Insufficient grounds - documented",
  "Suspicion identified - promote to investigation",
];

// --------------------------------------------------------------- components

function SubHeading({ title, note }: { title: string; note: string }) {
  return (
    <div className="mb-[var(--space-50)] flex items-baseline justify-between gap-[var(--space-100)]">
      <h3 className="text-h4">{title}</h3>
      <span className="notation text-content-secondary">{note}</span>
    </div>
  );
}

function ColumnHeaders({ headers }: { headers: readonly (readonly [string, boolean?])[] }) {
  return (
    <thead>
      <tr>
        {headers.map(([header, right]) => (
          <th key={header} scope="col"
            className={`${HEAD} ${CELL} border-b border-b-[var(--separator-secondary)] ${right ? "text-right" : ""}`}>
            {header}
          </th>
        ))}
      </tr>
    </thead>
  );
}

export default function TransactionMonitoringPage() {
  return (
    <div className="flex flex-col gap-[var(--space-100)]">
      <div className={`${PANEL} flex flex-wrap items-center gap-x-[var(--space-200)] gap-y-[var(--space-50)] px-[var(--space-150)] py-[var(--space-100)]`}>
        <span className="label-text">Upstream feeds</span>
        {FEEDS.map(([system, sync, tone]) => (
          <span key={system} className="flex items-center gap-[var(--space-50)]">
            <Badge tone={tone} title="Last successful sync from the source system">{system}</Badge>
            <span className="numeric text-content-secondary">{sync}</span>
          </span>
        ))}
        <span className="ml-auto text-content-secondary">Ruleset TM-RS 2026.06 in force from Mon 1 Jun 2026 / H. Marchetti, FCC Ops London, shift 07:00-15:00 BST</span>
      </div>

      <div className="grid grid-cols-[200px_minmax(0,1fr)_384px] items-start gap-[var(--space-100)]">
        <section className={PANEL}>
          {RAIL.map(({ title, items }) => (
            <div key={title} className={`py-[var(--space-50)] ${HAIRLINE}`}>
              <div className="label-text px-[var(--space-100)] py-[var(--space-50)]">{title}</div>
              {items.map(([label, count, swatch]) => (
                <button key={label} type="button"
                  className="flex w-full items-center gap-[var(--space-50)] px-[var(--space-100)] py-[var(--space-50)] text-left">
                  {swatch ? <span className={`h-[8px] w-[8px] shrink-0 ${SWATCH[swatch]}`} /> : null}
                  <span className="grow">{label}</span>
                  <span className="numeric text-content-secondary">{count}</span>
                </button>
              ))}
            </div>
          ))}
          <div className="flex flex-col gap-[var(--space-50)] p-[var(--space-100)]">
            <span className="flex items-center gap-[var(--space-100)]">
              <span className="grow">Unassigned pool</span>
              <span className="numeric text-content-secondary">48</span>
            </span>
            <button type="button" className={`${BTN} w-full`}>Take next 10</button>
            <span className="text-content-secondary" data-demo-note="">Work arrives in the composite order. Nothing here lets an analyst pick the easy alerts out of it.</span>
          </div>
        </section>

        <section className={PANEL}>
          <div className={`flex items-center gap-[var(--space-200)] px-[var(--space-150)] py-[var(--space-100)] ${HAIRLINE}`}>
            <span className="flex flex-col">
              <span className="notation text-content-secondary">Queue</span>
              <span className="numeric text-left">31</span>
            </span>
            <span className="flex min-w-[236px] flex-col gap-[var(--space-25)]">
              <span className="notation text-content-secondary">SLA aging</span>
              <span className="text-content-secondary">2 breached / 7 under 24h / 12 under 72h / 10 this week</span>
              <span className="flex h-[4px] w-full">
                {AGING.map(([tone, pct]) => (
                  <span key={tone} className={SWATCH[tone]} style={{ width: `${pct}%` }} />
                ))}
              </span>
            </span>
            <span className="flex flex-col">
              <span className="notation text-content-secondary">Disposed today</span>
              <span className="numeric text-left">17</span>
            </span>
            <label className="ml-auto flex items-center gap-[var(--space-100)]">
              <span className="label-text">Working order</span>
              <select className={`${FIELD} w-[224px]`} defaultValue="composite">
                <option value="composite">Clock, then score, then repeat subject</option>
                <option value="score">Model score, descending</option>
                <option value="age">Alert age, oldest first</option>
              </select>
            </label>
          </div>

          <div className={`flex items-center gap-[var(--space-100)] px-[var(--space-100)] py-[var(--space-50)] ${HAIRLINE} ${HEAD}`}>
            <input type="checkbox" aria-label="Select all alerts in view" />
            <span className="grow">Alert / subject / exposure</span>
            <span className="w-[176px]">Behaviour, 30 days to Tue 25 Aug</span>
          </div>

          <ul>
            {ALERTS.map((alert) => (
              <li key={alert.id} aria-current={alert.selected || undefined}
                className={`flex items-start gap-[var(--space-100)] border-l-2 p-[var(--space-100)] ${HAIRLINE} ${
                  alert.selected ? "border-l-accent-500 bg-selectable-selected" : "border-l-transparent"}`}>
                <input type="checkbox" defaultChecked={alert.selected}
                  aria-label={`Select ${alert.id}`} className="mt-[var(--space-25)]" />
                <div className="flex grow flex-col gap-[var(--space-25)]">
                  <div className="flex items-center gap-[var(--space-100)]">
                    <span className="numeric text-left">{alert.id}</span>
                    <span className="font-semibold">{alert.scenario}</span>
                    <span className="ml-auto flex gap-[var(--space-50)]">
                      <Badge tone={alert.slaTone} title="Time to the regulatory review deadline">{alert.sla}</Badge><Badge tone={alert.stateTone}>{alert.state}</Badge>
                    </span>
                  </div>
                  <div className="flex items-center gap-[var(--space-50)]">
                    <span className="font-semibold">{alert.subject}</span>
                    <Badge tone="neutral">{alert.partyType}</Badge>
                    <Badge tone={alert.riskTone} title="PARTYVIEW customer risk rating">{alert.risk}</Badge>
                    <span className="text-content-secondary">relationship {alert.relationship}</span>
                  </div>
                  <div className="text-content-secondary">
                    <span className="numeric text-left text-content-primary">{alert.exposure}</span>
                    <span className="px-[var(--space-75)]">|</span>{alert.score}
                    <span className="px-[var(--space-75)]">|</span>{alert.prior}
                  </div>
                </div>
                <div className="w-[176px] shrink-0 text-right">
                  {alert.strip ? (
                    <BehaviourStrip strip={alert.strip} width={168} height={38} />
                  ) : (
                    <span className="flex h-[38px] items-center justify-end text-content-secondary">Baseline not yet modelled</span>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section className={`${PANEL} flex flex-col`}>
          <div className={`flex items-baseline justify-between gap-[var(--space-100)] px-[var(--space-150)] py-[var(--space-100)] ${HAIRLINE}`}>
            <h2 className="text-h4">TM-20260824-041</h2>
            <span className="notation text-content-secondary">PTH-01 / raised 24 Aug 06:12</span>
          </div>

          <div className={`p-[var(--space-150)] ${HAIRLINE}`}>
            <BehaviourStrip strip={ALERTS[0].strip as Strip} width={344} height={96} axis />
            <dl className="mt-[var(--space-100)] flex justify-between border-t border-t-[var(--separator-tertiary)] pt-[var(--space-100)]">
              {FLOW.map(([label, value, attention]) => (
                <div key={label} className="flex flex-col gap-[var(--space-25)]">
                  <dt className="notation text-content-secondary">{label}</dt>
                  <dd className={`numeric text-left ${attention ? "font-semibold text-negative-text" : ""}`}>{value}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div className={`p-[var(--space-150)] ${HAIRLINE}`}>
            <SubHeading title="Why it fired" note="TM-RS 2026.06 / PTH-01" />
            <table className="w-full table-fixed border-collapse">
              <colgroup>
                <col /><col className="w-[104px]" /><col className="w-[76px]" /><col className="w-[58px]" />
              </colgroup>
              <ColumnHeaders headers={[["Condition"], ["Threshold", true], ["Observed", true], ["Margin", true]]} />
              <tbody>
                {WHY.map(([condition, threshold, observed, margin, tone]) => (
                  <tr key={condition} className={HAIRLINE}>
                    <th scope="row" className={`text-left font-normal ${CELL}`}>{condition}</th>
                    <td className={`numeric text-content-secondary ${CELL}`}>{threshold}</td>
                    <td className={`numeric font-semibold text-negative-text ${CELL}`}>{observed}</td>
                    <td className={`text-right ${CELL}`}><Badge tone={tone}>{margin}</Badge></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className={`p-[var(--space-150)] ${HAIRLINE}`}>
            <SubHeading title="Transaction evidence, Fri 21 to Mon 24 Aug" note="LEDGERCORE" />
            <table className="w-full table-fixed border-collapse">
              <colgroup>
                <col className="w-[86px]" /><col className="w-[30px]" />
                <col className="w-[70px]" /><col /><col className="w-[30px]" />
              </colgroup>
              <ColumnHeaders headers={[["Posted"], ["Dir"], ["Amount", true], ["Counterparty"], ["Jur"]]} />
              <tbody>
                {EVIDENCE.map(([posted, dir, amount, counterparty, jur, trip]) => (
                  <tr key={posted + dir} className={`${HAIRLINE} ${trip ? "bg-negative-tint" : ""}`}>
                    <td className={`numeric text-left ${CELL}`}>{posted}</td>
                    <td className={CELL}>{dir}</td>
                    <td className={`numeric ${CELL}`}>{amount}</td>
                    <td className={`truncate ${CELL}`}>{counterparty}</td>
                    <td className={`numeric text-left ${CELL}`}>{jur}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-[var(--space-100)] text-warning-text">Third pass-through alert on this subject in 10 weeks. A further false-positive close needs a documented rationale.</p>
          </div>

          <div className="flex flex-col gap-[var(--space-100)] p-[var(--space-150)]">
            <label className="flex flex-col gap-[var(--space-25)]">
              <span className="label-text">Reason code</span>
              <select className={FIELD} defaultValue={REASON_CODES[0]}>
                {REASON_CODES.map((code) => <option key={code}>{code}</option>)}
              </select>
            </label>
            <textarea rows={3} className="w-full border border-separator-secondary bg-surface-primary p-[var(--space-50)]"
              placeholder="Analyst narrative. State what was reviewed, what explains the behaviour, and why the conclusion follows. Minimum 240 characters." />
            <div className="flex gap-[var(--space-100)]">
              <button type="button" className={`${BTN} grow`}>Request information</button>
              <button type="button" className={`${BTN} grow`}>Reassign</button>
            </div>
            <div className="flex gap-[var(--space-100)]">
              <button type="button" className="action-text h-[var(--size-base)] grow border border-accent-700 bg-accent-600 text-surface-primary">Close alert</button>
              <button type="button" className={`${BTN} grow border-negative-base text-negative-text`}>Promote to investigation</button>
            </div>
            <p className="notation text-content-secondary">
              Stamps H. MARCHETTI / 25 Aug 2026 / TM-RS 2026.06 / four-eyes QA sampled
            </p>
            <p className="text-content-secondary" data-demo-note="">
              <span className="notation mr-[var(--space-100)] text-content-primary">STRATA and CASEWORKS - not plumbed</span>
              the disposition, its reason code and the narrative would be written back to the alert and, on promotion, would open an investigation.
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
