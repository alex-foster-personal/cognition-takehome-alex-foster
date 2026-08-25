// app/apps/_pages/sanctions-pep.tsx
// Mocked first screen: Sanctions and PEP screening (FCC Operations).
//
// The atomic unit of work in this app is one party-to-list-entry pair, so the
// screen is built around that comparison rather than around a queue. Three
// columns under a party context strip: the hits attached to this party (they
// are disposed as a group), the match-evidence panel that carries the
// judgement, and the disposition rail where the field-level citation becomes
// the audit record. No KPI tiles - an L1 analyst's throughput is their
// manager's screen, not theirs.
//
// Static presentation only. Every value below is hand-written and fictional.

import { Badge } from "@/components/badge";
import type { Tone } from "@/lib/display";

export const meta = {
  title: "Sanctions and PEP screening",
  subtitle:
    "Adjudicate one screening hit at a time by comparing the Meridian party record against the list entry field by field, then cite the field that decided it.",
};

const PANEL = "border border-separator-secondary bg-surface-primary";
const CELL = "px-[var(--space-100)] py-[var(--space-100)]";
const SELECTED = "border-l-accent-500 bg-selectable-selected";
const CHOSEN = "border-accent-600 bg-selectable-selected text-content-accent";
const CITED = "border-accent-600 bg-accent-600 text-surface-primary";
const ADDED = "border-positive-base bg-positive-tint text-positive-text";
const REMOVED = "border-negative-base bg-negative-tint text-negative-text";
const HAIRLINE = "border-b border-b-[var(--separator-tertiary)]";
const BTN =
  "action-text h-[var(--size-base)] border border-separator-secondary bg-surface-primary px-[var(--space-150)] text-content-accent";

type Verdict = "Exact" | "Partial" | "Conflict" | "No data";

const VERDICT_TONE: Record<Verdict, Tone> = {
  Exact: "positive", Partial: "warning", Conflict: "negative", "No data": "neutral",
};

const CONTEXT: readonly (readonly [string, string, boolean?])[] = [
  ["Party type", "Individual, natural person"],
  ["Relationship", "Beneficial owner, 31.4 pct"],
  ["Booking entity", "Meridian Bank plc, London"],
  ["Trigger", "List refresh rescreen"],
  ["Hits", "4 total / 2 open / 1 re-opened", true],
  ["Held item", "PMT-8830-2261, GBP 412,000.00", true],
  ["SLA remaining", "02h 14m of 04h", true],
];

interface Hit {
  id: string; kind: string; kindTone: Tone; score: number; alias: string;
  list: string; status: string; statusTone: Tone; age: string; selected?: boolean;
}

const HITS: readonly Hit[] = [
  { id: "HIT-771204", kind: "Sanction", kindTone: "negative", score: 94, age: "2h 14m",
    alias: "VASYLENKO, Karolyna Bohdanivna", list: "OFAC SDN",
    status: "Re-opened", statusTone: "warning", selected: true },
  { id: "HIT-771205", kind: "PEP", kindTone: "warning", score: 88, age: "2h 14m",
    alias: "ADEYEMI, Karolina B.", list: "Internal PEP register",
    status: "Open", statusTone: "info" },
  { id: "HIT-702881", kind: "Media", kindTone: "neutral", score: 61, age: "14 Jul",
    alias: "K. Adeyemi-Vasilenko", list: "Adverse media",
    status: "False positive", statusTone: "positive" },
  { id: "HIT-698140", kind: "Sanction", kindTone: "negative", score: 72, age: "02 Jun",
    alias: "VASILENKO, Karolina", list: "EU consolidated",
    status: "False positive", statusTone: "positive" },
];

interface CompareRow {
  field: string; party: string; partyNote?: string; entry: string; entryNote?: string;
  verdict: Verdict; weight: string; mono?: boolean; cited?: boolean;
}

const COMPARISON: readonly CompareRow[] = [
  { field: "Primary name", verdict: "Partial", weight: "+62.0",
    party: "Karolina Bisi Adeyemi-Vasilenko", entry: "Karolyna Bohdanivna Vasylenko" },
  { field: "Also known as", verdict: "Partial", weight: "+18.5",
    party: "K. B. Adeyemi", partyNote: "Karolina Adeyemi Vasilenko",
    entry: "VASYLENKO, Karolyna", entryNote: "Karolyna B. Vasylenko, Lina Vasylenko" },
  { field: "Date of birth", verdict: "Conflict", weight: "0.0", mono: true, cited: true,
    party: "14 Mar 1986",
    entry: "02 Nov 1971", entryNote: "Single value, no ranges published" },
  { field: "Place of birth", verdict: "Conflict", weight: "0.0",
    party: "Ibadan, Oyo State, Nigeria", entry: "Kharkiv, Ukraine" },
  { field: "Nationality", verdict: "Conflict", weight: "0.0",
    party: "Nigeria, United Kingdom", partyNote: "Dual, UK naturalised 2011",
    entry: "Ukraine", entryNote: "Also cited: Russian Federation" },
  { field: "Passport", verdict: "Conflict", weight: "0.0", mono: true,
    party: "GBR 5540 91882", partyNote: "Verified, HM Passport Office, 2024",
    entry: "UKR FD 118 4420" },
  { field: "National ID", verdict: "No data", weight: "0.0", mono: true,
    party: "NIN 6612 4477 018", entry: "Not published" },
  { field: "Address", verdict: "Conflict", weight: "0.0",
    party: "Flat 12, Carrowmore Court, London SE1", partyNote: "Current since Apr 2019",
    entry: "vul. Sumska 118, Kharkiv 61000, UA" },
  { field: "Gender", verdict: "Exact", weight: "+13.5", party: "Female", entry: "Female" },
];

const COMPARE_HEADERS: readonly (readonly [string, string?])[] = [
  ["Field"], ["Meridian party record", "PTY-4471902"],
  ["List entry", "retrieved 25 Aug 2026"], ["Verdict"], ["Weight"], ["Cite"],
];

const SCORE_PARTS: readonly (readonly [string, number])[] = [
  ["Name, phonetic", 94], ["Name, edit distance", 81], ["Secondary identifiers", 0],
];

const PROVENANCE: readonly (readonly [string, string])[] = [
  ["List", "OFAC SDN"], ["Programme", "UKRAINE-EO13662, blocking"],
  ["Entry ref", "SDN-42117"], ["Listed", "18 Feb 2023"],
  ["Last amended", "24 Aug 2026"], ["Authority", "US Treasury OFAC"],
];

const CONFIG: readonly (readonly [string, string])[] = [
  ["Algorithm", "SENTRY hybrid, phonetic plus Levenshtein"],
  ["Threshold", "85, standard individual"],
  ["Transliteration", "Cyrillic to Latin, BGN/PCGN"],
  ["Good-guy list", "Not applied to this party"],
  ["Prior whitelist", "Expired 24 Aug 2026 on amendment"],
  ["Rescreen scope", "Full portfolio, delta only"],
];

const PROV_COLUMNS: readonly (readonly [
  string,
  readonly (readonly [string, string])[],
  string,
])[] = [
  [
    "List entry provenance",
    PROVENANCE,
    "Remarks, verbatim: deputy director of a regional energy procurement body. Two alias spellings added in the 24 Aug 2026 amendment.",
  ],
  [
    "Screening configuration",
    CONFIG,
    "Secondary identifiers contributed nothing to the composite. The score is carried entirely by the name and gender fields.",
  ],
];

const DECISIONS: readonly (readonly [string, boolean])[] = [
  ["True match", false], ["False positive", true],
  ["Escalate to L2", false], ["Request information", false],
];

interface TrailEvent {
  heading: string; time: string; body: string; deltas?: readonly string[];
}

const TRAIL: readonly TrailEvent[] = [
  { heading: "Re-opened by list refresh", time: "25 Aug 2026, 06:12",
    body: "OFAC SDN amendment of 24 Aug 2026 changed SDN-42117 and expired the whitelist that suppressed this pair.",
    deltas: ["+ alias Karolyna B. Vasylenko", "+ alias Lina Vasylenko", "- address vul. Nauky 7, Kharkiv"] },
  { heading: "False positive, reason code FP-02", time: "02 Jun 2026, 11:47",
    body: "M. Halloran, L1. Approved by D. Ferreira, L2. Cited date of birth mismatch. Whitelisted for 12 months against SDN-42117." },
  { heading: "Hit raised by SENTRY periodic rescreen", time: "02 Jun 2026, 09:03",
    body: "Composite 92 against threshold 85. Routed to queue FCC-SANC-LDN-03." },
  { heading: "Party onboarded", time: "11 Apr 2019, 15:20",
    body: "PARTYVIEW record created. Screened clean at onboarding." },
];

function rowTint(row: CompareRow): string {
  if (row.cited) return "bg-selectable-selected";
  if (row.verdict === "Conflict") return "bg-negative-tint";
  return "";
}

function Kv({ rows }: { rows: readonly (readonly [string, string])[] }) {
  return (
    <dl className="grid grid-cols-[minmax(0,110px)_minmax(0,1fr)] gap-x-[var(--space-150)] gap-y-[var(--space-50)]">
      {rows.map(([key, value]) => (
        <div key={key} className="contents">
          <dt className="label-text font-normal">{key}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function PanelHeading({ title, note }: { title: string; note?: string }) {
  return (
    <div className={`flex items-baseline justify-between gap-[var(--space-100)] px-[var(--space-150)] py-[var(--space-100)] ${HAIRLINE}`}>
      <h2 className="text-h4">{title}</h2>
      {note ? <span className="numeric text-content-secondary">{note}</span> : null}
    </div>
  );
}

export default function SanctionsPepPage() {
  return (
    <div className="flex flex-col gap-[var(--space-100)]">
      <p className="notation text-content-secondary" data-demo-note="">
        SENTRY list refresh Tue 25 Aug 2026, 06:12 BST. OFAC SDN +41, EU
        consolidated +6, UN 1267 unchanged. 12 closed cases re-opened.
      </p>

      <section className={`${PANEL} p-[var(--space-150)]`}>
        <div className="flex flex-wrap items-center gap-[var(--space-100)]">
          <h2 className="text-h3">Karolina B. Adeyemi-Vasilenko</h2>
          <Badge tone="negative" title="Composite party risk rating">
            High risk
          </Badge>
          <Badge tone="warning" title="Re-opened by the 25 Aug list refresh">
            Re-opened
          </Badge>
          <span className="numeric text-content-secondary">
            PARTYVIEW PTY-4471902 / CASEWORKS SCR-2026-118447
          </span>
          <span className="ml-auto flex gap-[var(--space-100)]">
            <button type="button" className={BTN}>
              Party record
            </button>
            <button type="button" className={BTN}>
              Case file
            </button>
            <button type="button" className={`${BTN} border-negative-base text-negative-text`}>
              Escalate party
            </button>
          </span>
        </div>
        <dl className="mt-[var(--space-100)] flex flex-wrap gap-x-[var(--space-300)] gap-y-[var(--space-100)] border-t border-t-[var(--separator-tertiary)] pt-[var(--space-100)]">
          {CONTEXT.map(([label, value, mono]) => (
            <div key={label} className="flex flex-col gap-[var(--space-25)]">
              <dt className="notation text-content-secondary">{label}</dt>
              <dd className={mono ? "numeric text-left" : ""}>{value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <div className="grid grid-cols-[268px_minmax(0,1fr)_316px] items-start gap-[var(--space-100)]">
        <section className={PANEL}>
          <PanelHeading title="Hits on this party" note="4" />
          <ul>
            {HITS.map((hit) => (
              <li
                key={hit.id}
                aria-current={hit.selected || undefined}
                className={`flex flex-col gap-[var(--space-50)] border-l-2 p-[var(--space-100)] ${HAIRLINE} ${hit.selected ? SELECTED : "border-l-transparent"}`}
              >
                <div className="flex items-center gap-[var(--space-50)]">
                  <span className="numeric text-left text-content-secondary">{hit.id}</span>
                  <Badge tone={hit.kindTone}>{hit.kind}</Badge>
                  <span className="numeric ml-auto">{hit.score}</span>
                </div>
                <span className="font-semibold">{hit.alias}</span>
                <div className="flex items-center gap-[var(--space-50)]">
                  <span className="text-content-secondary">{hit.list}</span>
                  <Badge tone={hit.statusTone}>{hit.status}</Badge>
                  <span className="numeric ml-auto text-content-secondary">{hit.age}</span>
                </div>
              </li>
            ))}
          </ul>
          <div className="flex items-center justify-between p-[var(--space-100)] text-content-secondary">
            <span>Queue FCC-SANC-LDN-03</span>
            <span className="numeric">36 after this</span>
          </div>
        </section>

        <section className={PANEL}>
          <PanelHeading title="Match evidence" note="HIT-771204" />
          <div className={`flex items-start justify-between gap-[var(--space-200)] p-[var(--space-150)] ${HAIRLINE}`}>
            <p className="max-w-prose text-content-secondary">
              PARTYVIEW party record compared with OFAC SDN entry SDN-42117,
              screened by SENTRY v4.11 at 06:14 BST. Adjudicate row by row and
              cite the field that decides it.
            </p>
            <div className="flex items-start gap-[var(--space-200)]">
              <div className="w-[180px]">
                {SCORE_PARTS.map(([label, value]) => (
                  <div key={label} className="mb-[var(--space-50)]">
                    <div className="flex justify-between">
                      <span className="label-text font-normal">{label}</span>
                      <span className="numeric">{String(value).padStart(2, "0")}</span>
                    </div>
                    <div className="h-[3px] bg-surface-inert">
                      <div className="h-full bg-accent-500" style={{ width: `${Math.max(value, 1)}%` }} />
                    </div>
                  </div>
                ))}
              </div>
              <div className="text-center">
                <div className="numeric text-[28px] leading-none">94</div>
                <div className="notation text-content-secondary">Composite</div>
                <div className="notation text-negative-text">Threshold 85</div>
              </div>
            </div>
          </div>

          <table className="w-full table-fixed border-collapse text-left">
            <colgroup>
              <col className="w-[110px]" />
              <col />
              <col />
              <col className="w-[84px]" />
              <col className="w-[64px]" />
              <col className="w-[48px]" />
            </colgroup>
            <thead>
              <tr>
                {COMPARE_HEADERS.map(([header, note], index) => (
                  <th
                    key={header}
                    scope="col"
                    className={`label-text h-[var(--size-row)] border-b border-b-[var(--separator-secondary)] ${CELL} text-[10px] uppercase tracking-[0.08em] ${index > 3 ? "text-right" : "text-left"}`}
                  >
                    {header}
                    {note ? (
                      <span className="ml-[var(--space-50)] font-normal normal-case tracking-normal">
                        {note}
                      </span>
                    ) : null}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {COMPARISON.map((row) => (
                <tr
                  key={row.field}
                  className={`align-top ${HAIRLINE} ${rowTint(row)}`}
                >
                  <th scope="row" className={`label-text text-left ${CELL}`}>
                    {row.field}
                  </th>
                  {[
                    [row.party, row.partyNote],
                    [row.entry, row.entryNote],
                  ].map(([value, note], index) => (
                    <td key={index} className={`break-words ${CELL}`}>
                      <span className={row.mono ? "numeric text-left" : "font-semibold"}>
                        {value}
                      </span>
                      {note ? (
                        <span className="block text-content-secondary">{note}</span>
                      ) : null}
                    </td>
                  ))}
                  <td className={CELL}>
                    <Badge tone={VERDICT_TONE[row.verdict]}>{row.verdict}</Badge>
                  </td>
                  <td
                    className={`numeric ${CELL} ${row.weight === "0.0" ? "text-content-secondary" : ""}`}
                  >
                    {row.weight}
                  </td>
                  <td className={`text-right ${CELL}`}>
                    <button
                      type="button"
                      title={row.cited ? "Cited as the discriminating field" : "Cite as the discriminating field"}
                      className={`notation h-[18px] w-[18px] border ${row.cited ? CITED : "border-separator-secondary text-content-secondary"}`}
                    >
                      {row.cited ? "✓" : "+"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="grid grid-cols-2 gap-[var(--space-200)] p-[var(--space-150)]">
            {PROV_COLUMNS.map(([title, rows, remark]) => (
              <div key={title} className="flex flex-col gap-[var(--space-100)]">
                <h3 className="notation text-content-secondary">{title}</h3>
                <Kv rows={rows} />
                <p className="border-l-2 border-l-[var(--separator-tertiary)] pl-[var(--space-100)] text-content-secondary">
                  {remark}
                </p>
              </div>
            ))}
          </div>
        </section>

        <div className="flex flex-col gap-[var(--space-100)]">
          <section className={PANEL}>
            <PanelHeading title="Disposition" note="HIT-771204" />
            <div className="flex flex-col gap-[var(--space-150)] p-[var(--space-150)]">
              <div className="grid grid-cols-2 gap-[var(--space-50)]">
                {DECISIONS.map(([label, on]) => (
                  <span
                    key={label}
                    className={`action-text flex h-[var(--size-base)] items-center justify-center border px-[var(--space-50)] ${on ? CHOSEN : "border-separator-secondary text-content-secondary"}`}
                  >
                    {label}
                  </span>
                ))}
              </div>

              <div className="flex flex-col gap-[var(--space-50)]">
                <span className="label-text">Reason code, required</span>
                <span className="flex h-[var(--size-base)] items-center border border-separator-secondary px-[var(--space-100)]">
                  FP-02 Date of birth mismatch, verified
                </span>
              </div>

              <div className="flex flex-col gap-[var(--space-50)]">
                <span className="label-text">Discriminating field</span>
                <p className="border border-accent-300 bg-accent-100 p-[var(--space-100)]">
                  Cited from match evidence: <b>Date of birth</b>, PARTYVIEW{" "}
                  <span className="numeric">14 Mar 1986</span> against SDN{" "}
                  <span className="numeric">02 Nov 1971</span>. Supported by
                  place of birth, nationality and passport conflicts.
                </p>
              </div>

              <div className="flex flex-col gap-[var(--space-50)]">
                <span className="label-text">Rationale, required, 120 characters minimum</span>
                <p className="border border-separator-secondary p-[var(--space-100)]">
                  Screened party and SDN-42117 are not the same individual. Date
                  of birth differs by 14 years against a single published SDN
                  value, place of birth and nationality are inconsistent, and
                  the passport numbers are issued by different states. Name
                  similarity alone drives the 94 composite; no secondary
                  identifier corroborates it.
                </p>
                <span className="flex justify-between text-content-secondary">
                  <span className="numeric text-positive-text">318 / 120 minimum met</span>
                  <span>Seeded from FP-02</span>
                </span>
              </div>

              <p className="flex items-center gap-[var(--space-100)]">
                <Badge tone="info">3 files</Badge> Passport scan, HMPO check,
                prior FP memo 02 Jun 2026
              </p>
              <p className="flex items-center gap-[var(--space-100)]">
                <Badge tone="warning" title="Blocking programme">
                  Four eyes
                </Badge>
                Approver on rota: D. Ferreira, L2
              </p>

              <button type="button" className="action-text h-[var(--size-base)] border border-accent-700 bg-accent-600 text-surface-primary">
                Record and next hit
              </button>
              <p className="text-content-secondary" data-demo-note="">
                <span className="notation mr-[var(--space-100)] text-content-primary">
                  CASEWORKS and CONDUIT - not plumbed
                </span>
                the disposition, its reason code and the cited field would be
                written to the case and notified downstream on approval.
              </p>
            </div>
          </section>

          <section className={PANEL}>
            <PanelHeading title="Hit history and audit trail" />
            <ol className="flex flex-col">
              {TRAIL.map((event) => (
                <li
                  key={event.time}
                  className={`p-[var(--space-150)] last:border-b-0 ${HAIRLINE}`}
                >
                  <div className="flex items-baseline justify-between gap-[var(--space-100)]">
                    <span className="font-semibold">{event.heading}</span>
                    <span className="numeric text-content-secondary">{event.time}</span>
                  </div>
                  <p className="mt-[var(--space-25)] text-content-secondary">{event.body}</p>
                  {event.deltas ? (
                    <ul className="mt-[var(--space-50)] flex flex-col gap-[var(--space-25)]">
                      {event.deltas.map((delta) => (
                        <li
                          key={delta}
                          className={`notation border px-[var(--space-50)] ${delta.startsWith("+") ? ADDED : REMOVED}`}
                        >
                          {delta}
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </li>
              ))}
            </ol>
          </section>
        </div>
      </div>
    </div>
  );
}
