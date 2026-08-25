// app/apps/_pages/customer-360.tsx
// Mocked first screen: Customer 360 lookup (Business and Commercial Service Desk).
//
// A service associate opens this with a caller already on the line, so it is a
// lookup rather than a dashboard. The hero is a persistent rail of ranked PARTYVIEW
// candidates resolving into a pinned entity header whose right half is the ownership
// and control mini-tree: the two questions that open a commercial call ("is this the
// right entity", "may I discuss it with this person") answered in one object. The
// freshness strip under it is the provenance line for everything else. No KPI tiles.
//
// Static presentation only. Every value below is hand-written and fictional.

import { Badge } from "@/components/badge";
import type { Tone } from "@/lib/display";

export const meta = {
  title: "Customer 360 lookup",
  subtitle:
    "Resolve a caller to one legal entity, read who owns and controls it, then see what they hold and what is currently wrong with it, with the age of every source shown.",
};

const PANEL = "border border-separator-secondary bg-surface-primary";
const CELL = "px-[var(--space-100)] py-[var(--space-100)]";
const HAIRLINE = "border-b border-b-[var(--separator-tertiary)]";
const CHIP = "notation h-[var(--size-base)] border border-separator-tertiary bg-surface-primary px-[var(--space-100)] text-content-secondary";
const CHIP_ON = "notation h-[var(--size-base)] border border-accent-600 bg-selectable-selected px-[var(--space-100)] text-content-accent";
const BTN = "action-text h-[var(--size-base)] border border-separator-secondary bg-surface-primary px-[var(--space-150)] text-content-accent";
const HEAD = "flex items-center gap-[var(--space-100)] px-[var(--space-150)] py-[var(--space-100)]";
const FOOT = "px-[var(--space-150)] py-[var(--space-100)] text-content-secondary";
const MONO = "numeric text-left";
const REF = "numeric text-left text-content-accent underline";
const TH = "label-text h-[var(--size-row)] border-b border-b-[var(--separator-secondary)]";

const SCOPES = ["All", "Name", "Cust ref", "Account", "Reg no", "Tax ID", "Phone"];

/** name, customer ref, match score, one-line context, matched-on field. */
type Candidate = readonly [string, string, number, string, string];

const CANDIDATES: readonly Candidate[] = [
  ["Halloway Grain and Logistics Ltd", "cus_20481", 98, "Private limited company, Peterborough GB, Active", "Matched on legal name"],
  ["Halloway Holdings (Jersey) Ltd", "cus_20179", 91, "Holding company, St Helier JE, Active, parent of cus_20481", "Matched on legal name"],
  ["Halloway Grain Storage Ltd", "cus_20482", 74, "Private limited company, Boston GB, Dormant, same group", "Matched on legal name"],
  ["Marianne Halloway", "cus_11326", 69, "Individual, Stamford GB, Active, UBO of cus_20481", "Matched on surname"],
  ["Halloway Family Trust", "cus_20180", 52, "Trust, St Helier JE, Active", "Matched on legal name"],
  ["Holloway Feed Merchants Ltd", "cus_18844", 41, "Private limited company, Sleaford GB, Closed 2024", "Fuzzy name match, edit distance 1"],
];

const RECENT: readonly (readonly [string, string])[] = [
  ["Kestrel Agri Partners LLP", "10:51"], ["Thornbury Cold Chain Ltd", "10:22"],
  ["P. Nsofor (individual)", "09:47"], ["Ravensmere Milling Co Ltd", "Mon 24 Aug"],
];

const HEADER_CHIPS: readonly (readonly [string, Tone])[] = [
  ["Active client", "positive"], ["Risk rating medium", "warning"],
  ["KYC refresh due Fri 27 Nov 2026", "info"], ["Sanctions clear", "positive"],
  ["No PEP link", "neutral"],
];

const IDENTITY: readonly (readonly [string, string, boolean?])[] = [
  ["Customer ref", "cus_20481", true], ["PARTYVIEW ID", "pv_4419072", true],
  ["Registered no", "09824417", true], ["LEI", "2138004QGXZ1LM7HK819", true],
  ["Tax reference", "GB 411 8827 03", true], ["Incorporated", "Thu 11 Feb 2016"],
  ["Segment", "Commercial, mid market"], ["Client since", "Mon 6 Jun 2016"],
  ["Relationship mgr", "D. Ferreira-Kwan"], ["Golden record", "3 sources merged"],
];

interface OwnerNode {
  name: string;
  ref: string;
  pct?: string;
  chips?: readonly (readonly [string, Tone])[];
  children?: readonly OwnerNode[];
}

const OWNERSHIP: OwnerNode = {
  name: "Halloway Grain and Logistics Ltd", ref: "cus_20481",
  children: [
    { name: "Halloway Holdings (Jersey) Ltd", ref: "cus_20179", pct: "74.0", children: [
      { name: "Marianne Halloway", ref: "cus_11326", pct: "85.0",
        chips: [["UBO 62.9 pct effective", "negative"], ["ID verified", "positive"]] },
      { name: "Halloway Family Trust", ref: "cus_20180", pct: "15.0",
        chips: [["11.1 pct effective", "neutral"], ["Trustee list unconfirmed", "warning"]] },
    ] },
    { name: "Kestrel Agri Partners LLP", ref: "cus_20344", pct: "21.0" },
    { name: "Halloway EBT 2019", ref: "not a client", pct: "5.0" },
  ],
};

const TREE_SUMMARY: readonly (readonly [string, Tone])[] = [
  ["3 directors", "neutral"], ["2 signatories", "neutral"],
  ["1 UBO above 25 pct", "info"], ["Chain depth 2", "neutral"],
];

const CONTROL: readonly (readonly [string, string, string, Tone])[] = [
  ["Marianne Halloway", "Director", "Signatory A", "positive"],
  ["Peter Nsofor", "Finance director", "Signatory B", "positive"],
  ["Ola Brightwater", "Company secretary", "No mandate", "neutral"],
];

/** system, sync state, tone, last sync, what it contributes. */
type Source = readonly [string, string, Tone, string, string];

const SOURCES: readonly Source[] = [
  ["PARTYVIEW", "Synced", "positive", "Today 09:41 (1h 23m ago)", "Identity, ownership, control, 3 source records merged"],
  ["LEDGERCORE", "Live", "info", "Today 11:04 (4s ago)", "6 accounts, 2 facilities, balances read on demand"],
  ["CASEWORKS", "Synced", "positive", "Today 08:15 (2h 49m ago)", "2 open cases, 14 closed, 31 interactions"],
  ["VAULTHOUSE", "Stale 4d", "warning", "Fri 21 Aug 2026, 18:30", "9 documents, nightly feed failed Sat 22 Aug"],
];

const RESTRICTIONS: readonly string[] = [
  "Debit restriction on acc_90114 commercial term loan, covenant review open since Mon 10 Aug 2026. Refer to the relationship manager before discussing repayment changes.",
  "Beneficial ownership declaration doc_44120 expires Sat 12 Sep 2026. Renewal not yet received.",
  "Halloway Family Trust trustee list unconfirmed in PARTYVIEW since Wed 5 Aug 2026, so the 11.1 pct effective branch is unverified.",
];

/** account ref, product, currency, balance, available, status, tone. */
type Account = readonly [string, string, string, string, string, string, Tone];

const ACCOUNTS: readonly Account[] = [
  ["acc_88214", "Business current account", "GBP", "4,218,904.55", "4,218,904.55", "Active", "positive"],
  ["acc_88215", "Notice deposit, 95 day", "GBP", "1,750,000.00", "0.00", "Active", "positive"],
  ["acc_88301", "FX current account", "EUR", "612,443.10", "612,443.10", "Active", "positive"],
  ["acc_90114", "Commercial term loan", "GBP", "-2,400,000.00", "0.00", "Restricted", "warning"],
  ["acc_90552", "Corporate card facility", "GBP", "-48,221.90", "201,778.10", "Active", "positive"],
  ["acc_77410", "Business current, legacy", "GBP", "0.00", "0.00", "Dormant", "neutral"],
];

const ACCOUNT_COLS: readonly (readonly [string, string, boolean?])[] = [
  ["Account", "w-[92px]"], ["Product", ""], ["Ccy", "w-[44px]"],
  ["Balance", "w-[116px]", true], ["Available", "w-[116px]", true], ["Status", "w-[104px]"],
];

const INTERACTIONS: readonly (readonly [string, string, string, string, string])[] = [
  ["Mon 24 Aug, 10:12", "Inbound call", "EUR supplier payment missing", "R. Adeyemi-Clark", "case_31877"],
  ["Fri 21 Aug, 16:38", "Secure message", "Card statement copy", "Self service", ""],
  ["Wed 19 Aug, 09:05", "Outbound call", "KYC review, documents requested", "T. Villanueva", "case_31702"],
  ["Mon 10 Aug, 14:20", "Email", "Covenant review notice", "D. Ferreira-Kwan", ""],
];

const CALLER: readonly (readonly [string, string, boolean?])[] = [
  ["Caller states", "Peter Nsofor"], ["Claimed role", "Finance director"],
  ["Calling from", "+44 1733 496 0**", true], ["Control match", "Listed, signatory B"],
];

const CHECKS: readonly (readonly [string, Tone, string, string])[] = [
  ["Pass", "positive", "Registered office postcode", "Given PE7 3QL, matches PARTYVIEW"],
  ["Pass", "positive", "Last three of the main account", "Given 214, matches acc_88214"],
  ["Pending", "neutral", "Value of the most recent card settlement", "Not yet asked"],
];

/** case ref, SLA state, tone, subject, ownership line, last update. */
type CaseItem = readonly [string, string, Tone, string, string, string];

const CASES: readonly CaseItem[] = [
  ["case_31877", "SLA due today", "warning", "Payment investigation, EUR 84,200 to Ostmark Handels GmbH",
    "Opened Mon 24 Aug 2026, owner R. Adeyemi-Clark, Payments Ops", "Last update today 08:02, tracer raised with the correspondent bank"],
  ["case_31702", "In progress", "info", "Periodic KYC review, 3 year cycle",
    "Opened Wed 19 Aug 2026, owner T. Villanueva, Financial Crime", "Waiting on a refreshed beneficial ownership declaration"],
];

const DOCUMENTS: readonly (readonly [string, string, Tone, string, string])[] = [
  ["Beneficial ownership declaration", "Expires 18d", "warning", "doc_44120, v3, held since Thu 14 Sep 2023", "Expires Sat 12 Sep 2026"],
  ["Bank mandate and board resolution", "Current", "positive", "doc_43877, v5, held since Mon 22 Jan 2024", "No expiry"],
  ["Certificate of incorporation", "Current", "positive", "doc_20114, v1, held since Mon 6 Jun 2016", "No expiry"],
  ["Trust deed, Halloway Family Trust", "Not held", "negative", "Requested Wed 5 Aug 2026 under case_31702", "Blocks verification of the 11.1 pct effective branch"],
];

function confidenceFill(score: number): string {
  if (score >= 85) return "bg-positive-base";
  if (score >= 60) return "bg-warning-base";
  return "bg-neutral-base";
}

function PanelHeading({ title, source, note }: { title: string; source?: string; note?: string }) {
  return (
    <div className={`${HEAD} ${HAIRLINE}`}>
      <h2 className="text-h4">{title}</h2>
      {source ? <span className="notation text-content-secondary">{source}</span> : null}
      {note ? <span className="numeric ml-auto text-content-secondary">{note}</span> : null}
    </div>
  );
}

/** Nested boxes with a left-border connector, so the tree needs no SVG and no client JS. */
function OwnerBranch({ node, root }: { node: OwnerNode; root?: boolean }) {
  return (
    <div className={root ? "" : "border-l border-l-[var(--separator-tertiary)] pl-[var(--space-150)]"}>
      <div className="flex items-baseline gap-[var(--space-100)]">
        <span className={`${MONO} w-[46px] shrink-0 text-right ${node.pct ? "" : "text-content-secondary"}`}>{node.pct ? `${node.pct}%` : "subject"}</span>
        <span className={root ? "font-semibold" : ""}>{node.name}</span>
        <span className={`${MONO} ml-auto text-content-secondary`}>{node.ref}</span>
      </div>
      {node.chips ? (
        <div className="ml-[54px] mt-[var(--space-25)] flex flex-wrap gap-[var(--space-50)]">{node.chips.map(([label, tone]) => <Badge key={label} tone={tone}>{label}</Badge>)}</div>
      ) : null}
      {node.children ? (
        <div className="ml-[54px] mt-[var(--space-50)] flex flex-col gap-[var(--space-75)]">{node.children.map((child) => <OwnerBranch key={child.ref} node={child} />)}</div>
      ) : null}
    </div>
  );
}

export default function Customer360Page() {
  return (
    <div className="grid grid-cols-[296px_minmax(0,1fr)] items-start gap-[var(--space-100)]">
      {/* HERO part 1: the persistent search and candidate resolution rail. */}
      <aside className={`${PANEL} sticky top-[var(--space-100)]`}>
        <div className={`flex flex-col gap-[var(--space-100)] p-[var(--space-150)] ${HAIRLINE}`}>
          <input
            type="text" readOnly defaultValue="halloway" aria-label="Search parties"
            className="h-[var(--size-base)] w-full border border-separator-secondary bg-surface-primary px-[var(--space-100)]"
          />
          <div className="flex flex-wrap gap-[var(--space-50)]">
            {SCOPES.map((scope, i) => <button key={scope} type="button" className={i === 0 ? CHIP_ON : CHIP}>{scope}</button>)}
          </div>
        </div>
        <div className={`flex items-baseline justify-between px-[var(--space-150)] py-[var(--space-100)] ${HAIRLINE}`}>
          <span className="notation text-content-secondary">Candidates</span><span className="numeric text-content-secondary">6 in PARTYVIEW</span>
        </div>
        <ul>
          {CANDIDATES.map(([name, ref, score, context, matched], index) => (
            <li
              key={ref}
              aria-current={index === 0 || undefined}
              className={`flex flex-col gap-[var(--space-50)] border-l-2 p-[var(--space-100)] ${HAIRLINE} ${index === 0 ? "border-l-accent-500 bg-selectable-selected" : "border-l-transparent"}`}
            >
              <div className="flex items-baseline gap-[var(--space-50)]">
                <span className="font-semibold">{name}</span><span className={`${MONO} ml-auto text-content-secondary`}>{ref}</span>
              </div>
              <span className="text-content-secondary">{context}</span>
              <div className="flex items-center gap-[var(--space-50)]">
                <span className="h-[3px] flex-1 bg-surface-inert">
                  <span className={`block h-full ${confidenceFill(score)}`} style={{ width: `${score}%` }} />
                </span>
                <span className="numeric w-[24px]">{score}</span>
              </div>
              <span className="text-content-secondary">{matched}</span>
            </li>
          ))}
        </ul>
        <div className={`px-[var(--space-150)] py-[var(--space-100)] ${HAIRLINE}`}>
          <span className="notation text-content-secondary">Recently viewed</span>
        </div>
        <ul className="p-[var(--space-100)]">
          {RECENT.map(([name, when]) => (
            <li key={name} className="flex items-baseline justify-between gap-[var(--space-100)] py-[var(--space-25)]">
              <span className="text-content-accent">{name}</span><span className="numeric text-content-secondary">{when}</span>
            </li>
          ))}
        </ul>
      </aside>

      <div className="flex flex-col gap-[var(--space-100)]">
        {/* HERO part 2: pinned entity header. Identity left, ownership and control right. */}
        <section className={`${PANEL} grid grid-cols-[minmax(0,1fr)_minmax(0,380px)] gap-[var(--space-200)] p-[var(--space-150)]`}>
          <div>
            <h2 className="text-h2">Halloway Grain and Logistics Ltd</h2>
            <p className="text-content-secondary">Trading as Halloway Grain, private limited company, England and Wales.</p>
            <div className="mt-[var(--space-100)] flex flex-wrap gap-[var(--space-50)]">{HEADER_CHIPS.map(([label, tone]) => <Badge key={label} tone={tone}>{label}</Badge>)}</div>
            <dl className="mt-[var(--space-150)] grid grid-cols-2 gap-x-[var(--space-200)] gap-y-[var(--space-50)] border-t border-t-[var(--separator-tertiary)] pt-[var(--space-100)]">
              {IDENTITY.map(([label, value, mono]) => (
                <div key={label} className="flex items-baseline justify-between gap-[var(--space-100)]">
                  <dt className="label-text font-normal">{label}</dt><dd className={mono ? MONO : ""}>{value}</dd>
                </div>
              ))}
              <div className="col-span-2 flex items-baseline gap-[var(--space-100)]">
                <dt className="label-text font-normal">Registered office</dt><dd>Unit 9, Fenmarket Distribution Park, Peterborough PE7 3QL, United Kingdom</dd>
              </div>
            </dl>
          </div>

          <div className="border-l border-l-[var(--separator-tertiary)] pl-[var(--space-200)]">
            <h3 className="notation text-content-secondary">Ownership and control</h3>
            <div className="mt-[var(--space-100)]"><OwnerBranch node={OWNERSHIP} root /></div>
            <div className="mt-[var(--space-150)] flex flex-wrap gap-[var(--space-50)] border-t border-t-[var(--separator-tertiary)] pt-[var(--space-100)]">{TREE_SUMMARY.map(([label, tone]) => <Badge key={label} tone={tone}>{label}</Badge>)}</div>
            <ul className="mt-[var(--space-100)] flex flex-col gap-[var(--space-50)]">
              {CONTROL.map(([who, role, mandate, tone]) => (
                <li key={who} className="flex items-center gap-[var(--space-100)]">
                  <span className="font-semibold">{who}</span><span className="text-content-secondary">{role}</span>
                  <span className="ml-auto"><Badge tone={tone}>{mandate}</Badge></span>
                </li>
              ))}
            </ul>
            <p className="mt-[var(--space-100)] text-content-secondary">Mandate: any two signatories above GBP 250,000.</p>
          </div>
        </section>

        {/* Provenance for everything above and below, stated once rather than per panel. */}
        <div className={`${PANEL} grid grid-cols-[auto_repeat(4,minmax(0,1fr))] items-start gap-[var(--space-200)] p-[var(--space-150)]`}>
          <span className="notation text-content-secondary">Source freshness</span>
          {SOURCES.map(([system, state, tone, when, detail]) => (
            <div key={system} className="flex flex-col gap-[var(--space-25)]">
              <div className="flex items-center gap-[var(--space-50)]">
                <span className="notation">{system}</span><Badge tone={tone}>{state}</Badge>
              </div>
              <span className={`${MONO} text-content-secondary`}>{when}</span>
              <span className="text-content-secondary">{detail}</span>
            </div>
          ))}
        </div>

        {/* Interrupt band. It renders at all only because it is non-empty. */}
        <div className="border border-warning-base bg-warning-tint p-[var(--space-150)]">
          <div className="flex items-center gap-[var(--space-100)]">
            <Badge tone="warning" emphasis="loud">3</Badge>
            <h2 className="text-h4">Restrictions and markers</h2>
          </div>
          <ul className="mt-[var(--space-100)] flex flex-col gap-[var(--space-50)]">
            {RESTRICTIONS.map((item) => <li key={item}>{item}</li>)}<li className="text-content-secondary">No deceased, vulnerability or litigation marker recorded.</li>
          </ul>
        </div>

        <div className="grid grid-cols-[minmax(0,1fr)_336px] items-start gap-[var(--space-100)]">
          <div className="flex flex-col gap-[var(--space-100)]">
            <section className={PANEL}>
              <div className={`${HEAD} ${HAIRLINE}`}>
                <h2 className="text-h4">Accounts and products</h2>
                <span className="notation text-content-secondary">LEDGERCORE</span>
                <span className="ml-auto flex gap-[var(--space-50)]">
                  <button type="button" className={CHIP_ON}>All 6</button><button type="button" className={CHIP}>Open 5</button>
                  <button type="button" className={CHIP}>Closed and dormant 1</button>
                </span>
              </div>
              <table className="w-full table-fixed border-collapse text-left">
                <colgroup>
                  {ACCOUNT_COLS.map(([header, width]) => <col key={header} className={width} />)}
                </colgroup>
                <thead>
                  <tr>
                    {ACCOUNT_COLS.map(([header, , right]) => (
                      <th key={header} scope="col" className={`${TH} ${CELL} ${right ? "text-right" : "text-left"}`}>{header}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {ACCOUNTS.map(([ref, product, ccy, balance, available, status, tone]) => (
                    <tr
                      key={ref}
                      className={`h-[var(--size-row)] ${HAIRLINE} ${tone === "warning" ? "bg-warning-tint" : ""} ${tone === "neutral" ? "text-content-secondary" : ""}`}
                    >
                      <td className={CELL}><span className={REF}>{ref}</span></td><td className={CELL}>{product}</td>
                      <td className={CELL}><span className={MONO}>{ccy}</span></td>
                      <td className={`${CELL} numeric ${balance.startsWith("-") ? "text-negative-text" : ""}`}>{balance}</td>
                      <td className={`${CELL} numeric`}>{available}</td><td className={CELL}><Badge tone={tone}>{status}</Badge></td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="h-[var(--size-row)]">
                    <td className={`${CELL} label-text`} colSpan={3}>Relationship position, GBP</td>
                    <td className={`${CELL} numeric`}>3,520,682.65</td><td className={`${CELL} numeric`}>4,420,682.65</td>
                    <td className={`${CELL} text-content-secondary`}>EUR separate</td>
                  </tr>
                </tfoot>
              </table>
              <p className={FOOT}>Balances read live from LEDGERCORE at 11:04:22. Read only, no amendment from this view.</p>
            </section>

            <section className={PANEL}>
              <PanelHeading title="Recent interactions" source="CASEWORKS" note="4 of 31" />
              <table className="w-full table-fixed border-collapse text-left">
                <colgroup>
                  <col className="w-[128px]" /><col className="w-[112px]" /><col />
                  <col className="w-[124px]" /><col className="w-[96px]" />
                </colgroup>
                <thead>
                  <tr>
                    {["When (2026)", "Channel", "Subject", "Handler", "Case"].map((header) => (
                      <th key={header} scope="col" className={`${TH} ${CELL}`}>{header}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {INTERACTIONS.map(([when, channel, subject, handler, caseRef]) => (
                    <tr key={when} className={`h-[var(--size-row)] ${HAIRLINE}`}>
                      <td className={CELL}>{when}</td><td className={CELL}>{channel}</td><td className={CELL}>{subject}</td>
                      <td className={CELL}>{handler}</td>
                      <td className={CELL}>{caseRef ? <span className={REF}>{caseRef}</span> : null}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          </div>

          <div className="flex flex-col gap-[var(--space-100)]">
            <section className={PANEL}>
              <div className={`${HEAD} ${HAIRLINE}`}>
                <h2 className="text-h4">Caller verification</h2>
                <span className="ml-auto"><Badge tone="warning">Not verified</Badge></span>
              </div>
              <div className="flex flex-col gap-[var(--space-100)] p-[var(--space-150)]">
                <dl className="flex flex-col gap-[var(--space-25)]">
                  {CALLER.map(([label, value, mono]) => (
                    <div key={label} className="flex items-baseline justify-between gap-[var(--space-100)]">
                      <dt className="label-text font-normal">{label}</dt><dd className={mono ? MONO : "font-semibold"}>{value}</dd>
                    </div>
                  ))}
                </dl>
                <ul className="flex flex-col gap-[var(--space-75)] border-t border-t-[var(--separator-tertiary)] pt-[var(--space-100)]">
                  {CHECKS.map(([state, tone, question, detail]) => (
                    <li key={question} className="flex gap-[var(--space-100)]">
                      <span className="shrink-0"><Badge tone={tone}>{state}</Badge></span>
                      <span className="flex flex-col">
                        <span>{question}</span><span className="text-content-secondary">{detail}</span>
                      </span>
                    </li>
                  ))}
                </ul>
                <div className="border border-separator-tertiary bg-surface-tertiary p-[var(--space-100)]">
                  <span className="notation text-content-secondary">Mandate rule</span>
                  <p className="mt-[var(--space-25)]">Payment instructions above GBP 250,000 need a second signatory. P. Nsofor alone cannot instruct at that level.</p>
                </div>
                <div className="flex gap-[var(--space-100)]">
                  <button type="button" className={`${BTN} flex-1`}>Mark verified</button><button type="button" className={`${BTN} flex-1`}>Fail and refer</button>
                </div>
              </div>
            </section>

            <section className={PANEL}>
              <PanelHeading title="Open cases" source="CASEWORKS" note="2 open" />
              <ul>
                {CASES.map(([ref, state, tone, subject, meta, update]) => (
                  <li key={ref} className={`flex flex-col gap-[var(--space-25)] p-[var(--space-150)] ${HAIRLINE}`}>
                    <div className="flex items-center gap-[var(--space-100)]">
                      <span className={REF}>{ref}</span><span className="ml-auto"><Badge tone={tone}>{state}</Badge></span>
                    </div>
                    <span className="font-semibold">{subject}</span>
                    <span className="text-content-secondary">{meta}</span>
                    <span className="text-content-secondary">{update}</span>
                  </li>
                ))}
              </ul>
              <p className={FOOT}>14 closed cases in the last 24 months. Read only, raise new cases in CASEWORKS.</p>
            </section>

            <section className={PANEL}>
              <PanelHeading title="Documents held" source="VAULTHOUSE" note="4 of 9" />
              <ul>
                {DOCUMENTS.map(([title, state, tone, meta, expiry]) => (
                  <li key={title} className={`flex flex-col gap-[var(--space-25)] p-[var(--space-150)] ${HAIRLINE}`}>
                    <div className="flex items-center gap-[var(--space-100)]">
                      <span className="font-semibold">{title}</span><span className="ml-auto"><Badge tone={tone}>{state}</Badge></span>
                    </div>
                    <span className={`${MONO} text-content-secondary`}>{meta}</span>
                    <span className="text-content-secondary">{expiry}</span>
                  </li>
                ))}
              </ul>
              <p className={FOOT}>Last successful feed Fri 21 Aug 2026, 18:30. The nightly feed has failed 4 times.</p>
            </section>
          </div>
        </div>

        <p className="notation text-content-secondary" data-demo-note="">
          Read only view assembled from PARTYVIEW, LEDGERCORE, CASEWORKS and VAULTHOUSE. All entities, people, references and figures are fictional.
        </p>
      </div>
    </div>
  );
}
