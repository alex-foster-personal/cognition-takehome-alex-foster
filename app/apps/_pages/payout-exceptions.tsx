// app/apps/_pages/payout-exceptions.tsx // Mocked first screen: Payout exceptions (Global Payment Operations). // // The unit of work is one failed outbound payment and one decision about it, // so this is a case workbench rather than a queue. Three columns: a worklist // rail bucketed by what the operator must do next and sorted by clock, a // centre column that reads top to bottom as the decision procedure, and an // evidence rail ordered by how far operators trust each source. // // The hero is the repair canvas: the failed instruction rendered as a // field-tagged payment document, the correspondent's return reason code // pinned inside the row of the single field it condemns, a correction // prefilled from the beneficiary golden source, and a character-level diff of // what would actually go out. Above it the funds-location strip answers the // question the operator asks first - where is the money right now, and am I // still allowed to move it. No KPI tiles: every count here is a count of work. // // Static presentation only. Every value below is hand-written and fictional.

import type { ReactNode } from "react";
import { Badge } from "@/components/badge";
import type { Tone } from "@/lib/display";

export const meta = {
  title: "Payout exceptions", subtitle: "Work one returned payment at a time: where the money is sitting, which field the correspondent rejected, and exactly what a resend would change.",
};

const PANEL = "border border-separator-secondary bg-surface-primary"; const BTN = "action-text h-[var(--size-base)] border border-separator-secondary bg-surface-primary px-[var(--space-150)] text-content-accent"; const HEAD = "flex items-baseline justify-between gap-[var(--space-100)] border-b border-b-[var(--separator-tertiary)] px-[var(--space-150)] py-[var(--space-100)]"; const CELL = "px-[var(--space-100)] py-[var(--space-75)]";

const CLOCKS: readonly (readonly [string, string, string])[] = [ ["Value date", "Tue 25 Aug 2026", ""], ["EUR TARGET2 cutoff", "15:30 CET / 01h 42m", "text-warning-text"], ["GBP CHAPS", "closed 16:00", "text-content-secondary line-through"], ["USD wire cutoff", "16:00 ET / 07h 12m", ""], ["Suspense GL 71204", "EUR 2,914,780.44", "text-negative-text"], ["Oldest unresolved", "11 days", "text-negative-text"], ];

interface Item {
  id: string; amount: string; name: string; age: string; code: string; codeTone: Tone; rail?: string; overdue?: boolean; selected?: boolean;
}
interface Bucket {
  title: string; count: string; tone: Tone | null; items: readonly Item[];
}

const BUCKETS: readonly Bucket[] = [
  { title: "Return window closing today", count: "3", tone: "negative", items: [
    { id: "po_88c1f2", amount: "184,250.00", name: "Kestrel Marine Supplies BV", age: "5d",
      code: "AC04", codeTone: "negative", rail: "SEPA CT", overdue: true, selected: true },
    { id: "po_4a7d09", amount: "22,480.00", name: "Longmoor Aggregates Ltd", age: "6d",
      code: "R02", codeTone: "negative", rail: "ACH", overdue: true },
    { id: "po_e10b73", amount: "9,115.60", name: "Aurelio Sandoval Perez", age: "5d",
      code: "R03", codeTone: "negative", rail: "ACH", overdue: true },
  ] },
  { title: "Sanctions held / not actionable", count: "4", tone: "warning", items: [
    { id: "po_c3f5a8", amount: "470,000.00", name: "Nordvik Handel AS", age: "3d",
      code: "BEACON hold", codeTone: "warning", rail: "SWIFT" },
    { id: "po_1bd44e", amount: "61,300.00", name: "Talamanca Fruit Export SA", age: "2d",
      code: "BEACON hold", codeTone: "warning", rail: "SWIFT" },
  ] },
  { title: "Awaiting customer instruction", count: "7", tone: null, items: [
    { id: "po_770ac2", amount: "3,850.00", name: "Hollis Brandt Design", age: "4d",
      code: "BE01", codeTone: "negative", rail: "FPS" },
    { id: "po_59e8b1", amount: "128,900.00", name: "Quarterdeck Logistics GmbH", age: "2d",
      code: "RC01", codeTone: "negative", rail: "SWIFT" },
  ] },
  { title: "Repairable now", count: "11", tone: null, items: [
    { id: "po_2f60da", amount: "17,240.00", name: "Pellworm Kuehlhaus eG", age: "1d",
      code: "AC01", codeTone: "negative", rail: "SEPA CT" },
    { id: "po_9c3417", amount: "6,410.25", name: "Sarah Okonkwo-Fielding", age: "1d",
      code: "AC01", codeTone: "negative", rail: "FPS" },
  ] },
  { title: "Repaired / awaiting 2nd approval", count: "2", tone: null, items: [
    { id: "po_ab5512", amount: "88,000.00", name: "Vinterbro Tekniske AS", age: "0d",
      code: "Pending L. Achebe", codeTone: "info" },
  ] },
];

const FACTS: readonly (readonly [string, string, boolean?])[] = [ ["Originating customer", "Harbourlane Ceramics Ltd"], ["Debit account", "GB00 TEST 4410 9932 0071 55", true], ["UETR", "7f2a91c4-6d03-4e18", true], ["Original value date", "Wed 19 Aug 2026", true], ["Correspondent chain", "TESTGB2LXXX to TESTNL2AXXX", true], ];

interface Stage {
  num: string; label: string; meta: readonly [string, string]; amount: string; state: "done" | "here" | "next";
}

const STAGES: readonly Stage[] = [
  { num: "01", label: "Debited from customer", state: "done", amount: "EUR 184,250.00",
    meta: ["Wed 19 Aug 09:14 BST", "Acct 4410 9932 0071 55"] },
  { num: "02", label: "Sent to correspondent", state: "done", amount: "EUR 184,250.00",
    meta: ["Wed 19 Aug 09:41 BST", "pacs.008 via TESTGB2LXXX"] },
  { num: "03", label: "Returned by beneficiary bank", state: "done", amount: "EUR 184,237.50",
    meta: ["Thu 20 Aug 14:02 UTC", "pacs.004, less EUR 12.50 charges"] },
  { num: "04", label: "Held in suspense GL 71204-EUR", state: "here", amount: "EUR 184,237.50",
    meta: ["Since Thu 20 Aug 14:26 UTC", "Unblocked, recoverable, 5 days aged"] },
  { num: "05", label: "Customer re-credited", state: "next", amount: "EUR 0.00",
    meta: ["Not done", "No credit raised against 0071 55"] },
];

const STAGE_CLASS: Record<Stage["state"], string> = {
  done: "border-separator-tertiary bg-surface-primary", here: "border-negative-base bg-negative-tint", next: "border-separator-tertiary bg-surface-secondary text-content-secondary",
};

const DECISION_CLASS: Record<Decision["tone"], string> = {
  primary: "border-accent-600 bg-accent-600 text-surface-primary", danger: "border-negative-base text-negative-text", quiet: "",
};

interface CanvasRow {
  tag: string; field: string; value: string; sub?: string; mono?: boolean; source: string;
}

const LOCKED_ABOVE: readonly CanvasRow[] = [
  { tag: "50K", field: "Ordering customer", value: "Harbourlane Ceramics Ltd",
    sub: "GB00 TEST 4410 9932 0071 55", source: "LEDGERCORE" },
  { tag: "32A", field: "Value date and amount", mono: true,
    value: "2026-08-19 / EUR 184,250.00", source: "CONDUIT" },
  { tag: "59", field: "Beneficiary name", value: "Kestrel Marine Supplies BV", source: "CONDUIT" },
];

const LOCKED_BELOW: readonly CanvasRow[] = [
  { tag: "57A", field: "Account with institution", value: "TESTNL2AXXX", mono: true, source: "CONDUIT" },
  { tag: "70", field: "Remittance information", mono: true,
    value: "INV 20260812 / HULL FITTINGS Q3", source: "CONDUIT" },
  { tag: "71A", field: "Charge bearer", value: "SHA", mono: true, source: "CONDUIT" },
];

interface Decision {
  label: string; tone: "primary" | "danger" | "quiet"; outcome: readonly string[];
}

const DECISIONS: readonly Decision[] = [
  { label: "Repair and resend", tone: "primary", outcome: [
    "New UETR, value date Tue 25 Aug 2026 if released before the 15:30 CET cutoff.", "Sends EUR 184,250.00 in full. EUR 12.50 of charges absorbed to GL 71330.",
  ] },
  { label: "Return funds to originator", tone: "danger", outcome: [
    "Credits GB00 TEST 4410 9932 0071 55 with EUR 184,237.50, value Tue 25 Aug 2026.", "EUR 12.50 short of the debit. Invoice stays unpaid and the customer re-instructs.",
  ] },
  { label: "Park: await customer", tone: "quiet", outcome: [
    "Funds stay in suspense 71204-EUR and the age clock keeps running.",
  ] },
  { label: "Route to sanctions desk", tone: "quiet", outcome: [
    "Not applicable: BEACON returned no match on this item.",
  ] },
];

const PRIORS: readonly (readonly [string, string, string, string, Tone])[] = [ ["po_66d2c9", "Mon 17 Aug", "AC04", "Parked", "neutral"], ["po_31fa47", "Mon 13 Jul", "AC01", "Repaired", "positive"], ];

const RETURN_MESSAGE = [ "pacs.004.001.09 PAYMENT RETURN", "RcvdAt    2026-08-20T14:02:11Z", "From      TESTNL2AXXX", "OrgnlUETR 7f2a91c4-6d03-4e18", "RtrdAmt   EUR 184237.50", "ChrgsAmt  EUR 12.50 (BearerSHA)", "RtrRsn    AC04", "AddtlInf  CLOSED ACCOUNT NUMBER. ACCT", "          CLOSED 2026-06-30 AT REQUEST", "          OF HOLDER. FUNDS RETURNED IN", "          FULL LESS CHRGS. BENE NAME ON", "          FILE MATCHES.", ].join("\n");

function LockedRow({ row }: { row: CanvasRow }) {
  return (
    <tr className="border-b border-b-[var(--separator-tertiary)] align-top text-content-secondary">
      <td className={`numeric text-left ${CELL}`}>{row.tag}</td>
      <td className={`label-text font-normal ${CELL}`}>{row.field}</td>
      <td className={`break-words ${CELL}`}>
        <span className={row.mono ? "numeric text-left" : ""}>{row.value}</span>
        {row.sub ? <span className="numeric block text-left">{row.sub}</span> : null}
      </td>
      <td className={`notation ${CELL}`}>{row.source}</td>
    </tr>
  );
}

function Evidence({ title, stamp, children }: { title: string; stamp: string; children: ReactNode }) {
  return (
    <section className={PANEL}>
      <div className={HEAD}>
        <h2 className="text-h4">{title}</h2>
        <span className="notation text-content-secondary">{stamp}</span>
      </div>
      <div className="flex flex-col gap-[var(--space-75)] p-[var(--space-150)]">{children}</div>
    </section>
  );
}

export default function PayoutExceptionsPage() {
  return (
    <div className="flex flex-col gap-[var(--space-100)]">
      <section className={`${PANEL} flex flex-wrap items-center gap-x-[var(--space-300)] gap-y-[var(--space-100)] p-[var(--space-150)]`}>
        {CLOCKS.map(([label, value, tone]) => (
          <div key={label} className="flex flex-col gap-[var(--space-25)]">
            <span className="notation text-content-secondary">{label}</span>
            <span className={`numeric text-left ${tone}`}>{value}</span>
          </div>
        ))}
        <span className="notation ml-auto text-content-secondary" data-demo-note="">
          LEDGERCORE 14:12 / CONDUIT 14:12 / BEACON 14:09
        </span>
      </section>

      <div className="grid grid-cols-[236px_minmax(0,1fr)_316px] items-start gap-[var(--space-100)]">
        <nav className={PANEL}>
          <div className={HEAD}>
            <h2 className="text-h4">My exceptions</h2>
            <span className="numeric text-content-secondary">47 open</span>
          </div>
          {BUCKETS.map((bucket) => (
            <section key={bucket.title}>
              <div className="flex items-center justify-between gap-[var(--space-50)] border-b border-b-[var(--separator-tertiary)] bg-surface-secondary px-[var(--space-100)] py-[var(--space-50)]">
                <span className="label-text">{bucket.title}</span>
                {bucket.tone ? (
                  <Badge tone={bucket.tone}>{bucket.count}</Badge>
                ) : (
                  <span className="numeric text-content-secondary">{bucket.count}</span>
                )}
              </div>
              <ul>
                {bucket.items.map((item) => (
                  <li
                    key={item.id}
                    aria-current={item.selected || undefined}
                    className={`flex flex-col gap-[var(--space-25)] border-b border-b-[var(--separator-tertiary)] border-l-2 p-[var(--space-100)] ${
                      item.selected ? "border-l-accent-500 bg-selectable-selected" : "border-l-transparent"
                    }`}
                  >
                    <div className="flex items-baseline justify-between gap-[var(--space-50)]">
                      <span className="numeric text-left text-content-secondary">{item.id}</span>
                      <span className="numeric">{item.amount}</span>
                    </div>
                    <div className="flex items-baseline justify-between gap-[var(--space-50)]">
                      <span className="truncate font-semibold">{item.name}</span>
                      <span className={`numeric ${item.overdue ? "text-negative-text" : "text-content-secondary"}`}>
                        {item.age}
                      </span>
                    </div>
                    <div className="flex items-center gap-[var(--space-50)]">
                      <Badge tone={item.codeTone}>{item.code}</Badge>
                      {item.rail ? <Badge tone="neutral">{item.rail}</Badge> : null}
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </nav>

        <main className="flex min-w-0 flex-col gap-[var(--space-100)]">
          <section className={`${PANEL} p-[var(--space-150)]`}>
            <div className="flex flex-wrap items-start justify-between gap-[var(--space-150)]">
              <div className="flex flex-col gap-[var(--space-50)]">
                <h2 className="numeric text-h3 text-left">po_88c1f2</h2>
                <div className="flex flex-wrap items-center gap-[var(--space-50)]">
                  <span className="text-content-secondary">Returned by beneficiary bank</span>
                  <Badge tone="negative" title="ISO 20022 return reason code">
                    AC04 closed account
                  </Badge>
                  <Badge tone="neutral">SEPA credit transfer</Badge>
                  <Badge tone="warning">Return window closes 15:30 CET</Badge>
                </div>
              </div>
              <div>
                <div className="numeric text-h2">EUR 184,250.00</div>
                <div className="notation text-right text-content-secondary">
                  Original instructed amount
                </div>
              </div>
            </div>
            <dl className="mt-[var(--space-100)] flex flex-wrap gap-x-[var(--space-300)] gap-y-[var(--space-100)] border-t border-t-[var(--separator-tertiary)] pt-[var(--space-100)]">
              {FACTS.map(([label, value, mono]) => (
                <div key={label} className="flex flex-col gap-[var(--space-25)]">
                  <dt className="notation text-content-secondary">{label}</dt>
                  <dd className={mono ? "numeric text-left" : ""}>{value}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section className={PANEL}>
            <div className={HEAD}>
              <h2 className="text-h4">Where the money is right now</h2>
              <span className="notation text-content-secondary">LEDGERCORE + CONDUIT / read 14:12</span>
            </div>
            <ol className="grid grid-cols-5 gap-[var(--space-50)] p-[var(--space-150)]">
              {STAGES.map((stage) => (
                <li
                  key={stage.num}
                  className={`flex flex-col gap-[var(--space-25)] border border-t-2 p-[var(--space-100)] ${STAGE_CLASS[stage.state]}`}
                >
                  <div className="flex items-baseline justify-between">
                    <span className="numeric text-left text-content-secondary">{stage.num}</span>
                    {stage.state === "here" ? (
                      <Badge tone="negative" emphasis="loud">Here now</Badge>
                    ) : null}
                  </div>
                  <span className="label-text">{stage.label}</span>
                  {stage.meta.map((line) => (
                    <span key={line} className="text-[10px] text-content-secondary">{line}</span>
                  ))}
                  <span className="numeric mt-auto pt-[var(--space-50)]">{stage.amount}</span>
                </li>
              ))}
            </ol>
            <p className="border-t border-t-[var(--separator-tertiary)] bg-negative-tint p-[var(--space-100)] text-negative-text">
              The customer has been out of funds for 5 working days and has not been made whole. BEACON re-screened the returned funds on Thu 20 Aug 14:27 UTC with no match, so the money is unblocked and both repair-and-resend and return are available. The EUR 12.50 correspondent charge must be posted either way.
            </p>
          </section>

          <section className={`${PANEL} border-t-2 border-t-[var(--content-primary)]`}>
            <div className={HEAD}>
              <h2 className="text-h3">Repair canvas</h2>
              <span className="notation text-content-secondary">
                pacs.008 as sent / 1 field objected to, all others locked
              </span>
            </div>
            <table className="w-full table-fixed border-collapse text-left">
              <colgroup>
                <col className="w-[52px]" />
                <col className="w-[168px]" />
                <col />
                <col className="w-[104px]" />
              </colgroup>
              <thead>
                <tr>
                  {["Tag", "Field", "Value as sent", "Source"].map((header) => (
                    <th
                      key={header}
                      scope="col"
                      className="label-text h-[var(--size-row)] border-b border-b-[var(--separator-secondary)] px-[var(--space-100)] text-left text-[10px] uppercase tracking-[0.08em]"
                    >
                      {header}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {LOCKED_ABOVE.map((row) => (
                  <LockedRow key={row.tag + row.field} row={row} />
                ))}

                <tr className="border-y-2 border-y-negative-base bg-negative-tint align-top">
                  <td className="numeric px-[var(--space-100)] py-[var(--space-100)] text-left">59</td>
                  <td className="label-text px-[var(--space-100)] py-[var(--space-100)] text-negative-text">
                    Beneficiary account
                  </td>
                  <td className="px-[var(--space-100)] py-[var(--space-100)] break-words">
                    <span className="numeric text-left font-semibold line-through">
                      NL00 TEST 8820 1174 0093 21
                    </span>
                    <span className="mt-[var(--space-50)] flex flex-wrap items-baseline gap-[var(--space-50)]">
                      <Badge tone="negative" emphasis="loud" title="ISO 20022 return reason code">
                        AC04
                      </Badge>
                      <span className="flex-1 text-negative-text">
                        {
                          '"Closed account number. Account closed 2026-06-30 at request of holder. Funds returned in full less charges. Bene name on file matches."'
                        }
                      </span>
                    </span>
                    <span className="mt-[var(--space-100)] block border border-positive-base bg-surface-primary p-[var(--space-100)]">
                      <span className="notation text-positive-text">Proposed correction</span>
                      <span className="numeric block text-left text-h4">
                        NL00 TEST 8820 1174 0446 08
                      </span>
                      <span className="mt-[var(--space-25)] block text-content-secondary">
                        Beneficiary golden source, verified Fri 21 Aug 2026 by K. Marsden on a call-back to the Kestrel Marine finance contact. Name and account agree, IBAN check digits valid, same institution TESTNL2AXXX so no routing change.
                      </span>
                    </span>
                  </td>
                  <td className="notation px-[var(--space-100)] py-[var(--space-100)] text-negative-text">
                    Correspondent pacs.004
                  </td>
                </tr>

                {LOCKED_BELOW.map((row) => (
                  <LockedRow key={row.tag + row.field} row={row} />
                ))}
              </tbody>
            </table>
            <div className="flex flex-wrap items-baseline gap-x-[var(--space-150)] gap-y-[var(--space-50)] border-t border-t-[var(--separator-secondary)] bg-surface-secondary p-[var(--space-100)]">
              <span className="notation">Diff on resend</span>
              <span className="numeric text-left">
                <span className="text-content-secondary">NL00 TEST 8820 1174 </span>
                <span className="bg-negative-tint text-negative-text line-through">0093 21</span>
                <span className="px-[var(--space-50)]">{"->"}</span>
                <span className="text-content-secondary">NL00 TEST 8820 1174 </span>
                <span className="bg-positive-tint text-positive-text">0446 08</span>
              </span>
              <span className="text-content-secondary">
                1 field, 6 characters. Everything else goes out byte-identical.
              </span>
            </div>
            <p className="border-t border-t-[var(--separator-tertiary)] p-[var(--space-100)] text-content-secondary">
              Locked fields cannot be edited here. To change the amount, currency or ordering party, cancel the exception and raise a new instruction in CONDUIT.
            </p>
          </section>

          <section className={PANEL}>
            <div className={HEAD}>
              <h2 className="text-h4">Decision</h2>
              <span className="notation text-content-secondary">
                Outcomes modelled, nothing committed
              </span>
            </div>
            <ul className="p-[var(--space-150)]">
              {DECISIONS.map((decision) => (
                <li
                  key={decision.label}
                  className="flex items-start gap-[var(--space-150)] border-b border-b-[var(--separator-tertiary)] py-[var(--space-100)]"
                >
                  <button type="button" className={`${BTN} w-[220px] shrink-0 ${DECISION_CLASS[decision.tone]}`}>
                    {decision.label}
                  </button>
                  <span className="flex flex-col gap-[var(--space-25)] text-content-secondary">
                    {decision.outcome.map((line) => (
                      <span key={line}>{line}</span>
                    ))}
                  </span>
                </li>
              ))}
            </ul>
            <p className="border-t border-t-[var(--separator-tertiary)] bg-warning-tint p-[var(--space-100)] text-warning-text">
              <span className="notation">Second approval required</span> EUR 184,250.00 exceeds your single-approver limit of EUR 50,000. Submitting sends the repaired instruction to a different approver in Global Payment Operations. You cannot release it yourself.
            </p>
          </section>
        </main>

        <aside className="flex flex-col gap-[var(--space-100)]">
          <Evidence title="Correspondent message" stamp="CONDUIT / verbatim">
            <pre className="numeric overflow-x-auto border border-separator-tertiary bg-surface-secondary p-[var(--space-100)] text-left text-[10px] whitespace-pre-wrap">
              {RETURN_MESSAGE}
            </pre>
          </Evidence>

          <Evidence title="Beneficiary golden source" stamp="LEDGERCORE">
            <span className="font-semibold">Kestrel Marine Supplies BV</span>
            <span className="text-content-secondary">
              Rotterdam, NL / counterparty ref{" "}
              <span className="numeric text-left">cp_4b19e0</span>
            </span>
            <span className="numeric text-left">NL00 TEST 8820 1174 0446 08</span>
            <span className="text-content-secondary">
              Last verified Fri 21 Aug 2026 by K. Marsden, call-back to a known contact.
            </span>
            <span className="notation mt-[var(--space-50)] text-content-secondary">
              Name and account match confidence
            </span>
            <span className="block h-[4px] bg-surface-inert">
              <span className="block h-full w-[96%] bg-positive-base" />
            </span>
            <span className="notation text-positive-text">
              96 percent / exact legal name, same institution
            </span>
          </Evidence>

          <Evidence title="Prior exceptions" stamp="This beneficiary">
            <table className="w-full border-collapse text-left">
              <tbody>
                {PRIORS.map(([id, date, code, outcome, tone]) => (
                  <tr key={id} className="border-b border-b-[var(--separator-tertiary)]">
                    <td className="numeric py-[var(--space-50)] text-left">{id}</td>
                    <td className="numeric py-[var(--space-50)] text-left text-content-secondary">
                      {date}
                    </td>
                    <td className="py-[var(--space-50)]">{code}</td>
                    <td className="py-[var(--space-50)] text-right">
                      <Badge tone={tone}>{outcome}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <span className="border border-warning-base bg-warning-tint p-[var(--space-100)] text-warning-text">
              Second AC04 on this beneficiary in 9 days. The Mon 17 Aug item was parked, not repaired, so the stale IBAN was never corrected at source. Repairing here should also update the counterparty record.
            </span>
          </Evidence>
        </aside>
      </div>
    </div>
  );
}
