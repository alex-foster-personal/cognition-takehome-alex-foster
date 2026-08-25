// app/apps/_pages/sar-filing.tsx
// Mocked first screen: SAR filing workbench (Financial Intelligence Unit).
//
// Downstream of monitoring and case management: the suspicion decision is
// already made, and the job here is to turn it into a legally sufficient report
// before a statutory clock expires. So the shape is a drafting surface with a
// clock on it, not a queue with KPI tiles.
//
// The statutory rail is the frame; the narrative canvas is the object of work.
// Blocks in the shape the FIU expects, each with a sufficiency gutter and
// inline evidence-citation chips, so an uncited assertion or a total that no
// longer reconciles reads as broken rather than drifting silently.
//
// Static presentation only. Every value below is hand-written and fictional.

import type { ReactNode } from "react";
import { Badge } from "@/components/badge";
import type { Tone } from "@/lib/display";

export const meta = {
  title: "SAR filing workbench",
  subtitle:
    "Draft the Part V narrative against the statutory clock, cite every material assertion to the evidence binder, and clear the blocking validations before the signing officer files.",
};

const PANEL = "border border-separator-secondary bg-surface-primary";
const HAIRLINE = "border-b border-b-[var(--separator-tertiary)]";
const ROW = `flex items-start gap-[var(--space-100)] p-[var(--space-100)] ${HAIRLINE} last:border-b-0`;
const BTN =
  "action-text h-[var(--size-base)] border border-separator-secondary bg-surface-primary px-[var(--space-150)] text-content-accent";

const CASE_META: readonly (readonly [string, string, boolean?])[] = [
  ["Report type", "STR-1 continuing activity"],
  ["Prior acknowledgement", "FIU-ACK-2026-0104412", true],
  ["Source", "CASEWORKS alert alr-31884", true],
  ["Filing entity", "Meridian Financial, Commercial Banking, MER-CB-004"],
  ["Drafter", "P. Raghunathan, FIU investigator"],
  ["Signing officer", "A. Feld-Baptiste, Deputy MLRO"],
];

//-------------------------------------------------------- statutory rail

const TODAY = 18;
const GATE = 22;
const WINDOW = 30;

function tickClass(day: number): string {
  if (day === WINDOW) return "bg-negative-base";
  if (day === GATE) return "border border-accent-500 bg-accent-200";
  if (day === TODAY) return "bg-warning-base";
  if (day < TODAY) return "bg-accent-300";
  return "bg-surface-inert";
}

const ORIGIN: readonly (readonly [string, string, string])[] = [
  ["Detection", "Fri 7 Aug 2026", "Day 0, recorded by CASEWORKS"],
  ["Statutory window", "30 calendar days", "Subject identified, so 30 not 60"],
];

const LEGEND: readonly (readonly [string, string])[] = [
  ["bg-warning-base", "Today, day 18"],
  ["border border-accent-500 bg-accent-200", "Internal QC gate, day 22"],
  ["bg-negative-base", "Statutory deadline, day 30"],
];

//---------------------------------------------------- left rail: packet

const PACKET: readonly (readonly [string, string, string, Tone])[] = [
  ["Part I subjects", "2 subjects, 1 identifier missing", "1 open", "warning"],
  ["Part II activity and amounts", "Category, dates, aggregate", "Blocked", "negative"],
  ["Part III activity location", "11 branches, 4 cities", "Complete", "positive"],
  ["Part IV filing institution", "Autofilled from PARTYVIEW", "Complete", "positive"],
  ["Part V narrative", "5 blocks, 3 clear", "In drafting", "info"],
  ["Evidence binder", "6 documents, 1 assertion uncited", "1 open", "warning"],
  ["QC review", "Gate Fri 28 Aug 2026", "Not started", "neutral"],
  ["Sign and file", "Deputy MLRO attestation", "Locked", "neutral"],
];

//----------------------------------------------- centre: narrative canvas

function Cite({ id, missing }: { id: string; missing?: boolean }) {
  const hint = missing ? "No evidence bound to this assertion" : `Binder item ${id}`;
  const tint = missing ? UNCITED : CITED;
  return (
    <span title={hint} className={`notation mx-[var(--space-25)] inline-block border px-[var(--space-25)] ${tint}`}>
      {id}
    </span>
  );
}

function Fig({ children, broken }: { children: ReactNode; broken?: boolean }) {
  const hint = broken
    ? "Derived figure no longer reconciles to the transaction schedule"
    : "Derived from the transaction schedule";
  const tint = broken ? "bg-negative-tint text-negative-text underline decoration-wavy" : "";
  return <span title={hint} className={`font-mono ${tint}`}>{children}</span>;
}

function Subj({ children }: { children: ReactNode }) {
  return (
    <span title="Bound to the Part I subject record" className="border-b border-b-[var(--accent-500)] font-semibold">
      {children}
    </span>
  );
}

interface Block {
  name: string;
  status: string;
  tone: Tone;
  gutter: string;
  body: ReactNode;
}

const BLOCKS: readonly Block[] = [
  {
    name: "Introduction", status: "Clear", tone: "positive", gutter: "bg-positive-base",
    body: (
      <p>
        Meridian Financial, Commercial Banking, is reporting suspected trade based money
        laundering and structured cash deposits by <Subj>Halvard Trading Ltd</Subj> and its
        controlling director <Subj>Marisol Adeyemi-Kwan</Subj>, over the period{" "}
        <Fig>02 Jun 2026</Fig> to <Fig>31 Jul 2026</Fig>, in the aggregate amount of{" "}
        <Fig broken>GBP 1,284,600.00</Fig>. This report continues activity previously reported
        under acknowledgement <span className="font-mono">FIU-ACK-2026-0104412</span>.
        <Cite id="E1" />
      </p>
    ),
  },
  {
    name: "Who", status: "Uncited assertion", tone: "warning", gutter: "bg-warning-base",
    body: (
      <>
        <p>
          Halvard Trading Ltd, incorporated <Fig>14 Mar 2023</Fig>, registered number{" "}
          <span className="font-mono">HT-4471902</span>, stated business activity wholesale of
          industrial fasteners. Business current account{" "}
          <span className="font-mono">0000-4419</span> opened <Fig>02 Apr 2023</Fig>.
          <Cite id="E2" />
          <Cite id="E3" />
        </p>
        <p className="mt-[var(--space-100)]">
          Marisol Adeyemi-Kwan, date of birth <Fig>11 Sep 1984</Fig>, sole director and 92
          percent beneficial owner, resident at an address held in bank records since{" "}
          <Fig>2021</Fig>. Identification document on file.
          <Cite id="E?" missing />
        </p>
      </>
    ),
  },
  {
    name: "What and amounts", status: "Does not reconcile", tone: "negative", gutter: "bg-negative-base",
    body: (
      <>
        <p>
          Between <Fig>02 Jun 2026</Fig> and <Fig>31 Jul 2026</Fig> the account received{" "}
          <Fig>61</Fig> cash deposits totalling <Fig broken>GBP 1,284,600.00</Fig>, each between
          GBP 8,400 and GBP 9,700, placed across <Fig>11</Fig> branches in 4 cities on{" "}
          <Fig>34</Fig> separate days, clustered on Friday and Saturday afternoons. Funds were
          consolidated within 48 hours and remitted to <Fig>3</Fig> beneficiaries in two
          jurisdictions.
          <Cite id="E4" />
          <Cite id="E5" />
        </p>
        <p className="mt-[var(--space-100)] text-negative-text">
          Narrative figure GBP 1,284,600.00 does not match the transaction schedule total GBP
          1,297,150.00. Resolve before filing.
        </p>
      </>
    ),
  },
  {
    name: "Why suspicious", status: "Clear", tone: "positive", gutter: "bg-positive-base",
    body: (
      <p>
        Deposit values sit consistently below the GBP 10,000 counter reporting threshold, which
        is inconsistent with the stated wholesale trade and with the declared annual turnover of{" "}
        <Fig>GBP 340,000</Fig>. No branch used is within 40 miles of the registered office.
        Invoices supplied on request describe goods that do not correspond to any shipping record
        obtained from the named counterparty. TBML typologies apply.
        <Cite id="E6" />
      </p>
    ),
  },
  {
    name: "Conclusion and action taken", status: "Empty", tone: "negative", gutter: "bg-negative-base",
    body: (
      <p className="text-content-secondary">
        No text. The FIU requires a closing statement naming the action the bank has taken and
        whether the relationship continues.
      </p>
    ),
  },
];

const LINT: readonly (readonly [Tone, string, string, string])[] = [
  ["negative", "Fail", "Aggregate figure in the narrative must reconcile to the transaction schedule total.", "What and amounts"],
  ["negative", "Fail", "Conclusion must name the action taken and the status of the relationship.", "Conclusion"],
  ["warning", "Warn", "Every monetary figure and every date must carry an evidence citation.", "Who"],
  ["warning", "Warn", "Expand every acronym on first use. TBML is not expanded.", "Why suspicious"],
  ["positive", "Pass", "Narrative must not state or imply that a report exists or has been filed.", "All blocks"],
];

//---------------------------------------------------- right rail: proof

const TAB =
  "action-text flex h-[var(--size-row)] flex-1 items-center justify-center border-b-2 px-[var(--space-50)]";
const TAB_OPEN = "border-b-accent-500 bg-surface-primary text-content-primary";
const TAB_INERT = "border-b-transparent bg-surface-secondary text-content-secondary";

const TABS: readonly (readonly [string, boolean])[] = [
  ["Evidence binder", true],
  ["Discrete fields", false],
  ["Audit trail", false],
];

const CITED = "border-accent-500 bg-accent-100 text-content-accent";
const UNCITED = "border-negative-base bg-negative-tint text-negative-text";

const DOCS: readonly (readonly [string, string, string, string, boolean])[] = [
  ["E1", "Prior filing", "VLT-88102", "4 pp, 27 May 2026", true],
  ["E2", "Company record", "VLT-90441", "9 pp, 14 Mar 2023", true],
  ["E3", "Account opening", "VLT-90447", "12 pp, 02 Apr 2023", true],
  ["E4", "Statements", "VLT-91880", "61 pp, Jun to Jul 2026", true],
  ["E5", "Remittance advices", "VLT-91884", "3 pp, 18 Jul 2026", true],
  ["E6", "Invoices supplied", "VLT-91902", "7 pp, 04 Aug 2026", true],
  ["E7", "Passport scan", "Not attached", "Requested from PARTYVIEW", false],
];

const RECONCILE: readonly (readonly [string, string, boolean?])[] = [
  ["Rows, 02 Jun to 31 Jul 2026", "61"],
  ["Schedule total, GBP", "1,297,150.00"],
  ["Asserted in narrative, GBP", "1,284,600.00", true],
  ["Variance, GBP", "12,550.00", true],
];

//------------------------------------------------------------------ page

function PanelHeading({ title, note }: { title: string; note?: ReactNode }) {
  return (
    <div className={`flex min-h-[var(--size-row)] items-center justify-between gap-[var(--space-100)] px-[var(--space-150)] ${HAIRLINE}`}>
      <h3 className="text-h4">{title}</h3>
      {note ? <span className="notation text-content-secondary">{note}</span> : null}
    </div>
  );
}

export default function SarFilingPage() {
  return (
    <div className="flex flex-col gap-[var(--space-100)]">
      <p className="notation text-content-secondary" data-demo-note="">
        Supporting documents are retained for five years and produced on request. They are not
        transmitted with the filing, so the narrative has to stand on its own.
      </p>

      <section className={`${PANEL} p-[var(--space-150)]`}>
        <div className="flex flex-wrap items-center gap-[var(--space-100)]">
          <h2 className="text-h3">Halvard Trading Ltd</h2>
          <Badge tone="info" title="Draft state">In drafting, v4</Badge>
          <Badge tone="warning" title="Continues a report already filed">Continuing activity</Badge>
          <span className="numeric text-content-secondary">case-0861 / SAR-2026-0142</span>
          <span className="ml-auto flex gap-[var(--space-100)]">
            <button type="button" className={BTN}>Case file</button>
            <button type="button" className={BTN}>Prior filing</button>
          </span>
        </div>
        <dl className="mt-[var(--space-100)] flex flex-wrap gap-x-[var(--space-300)] gap-y-[var(--space-100)] border-t border-t-[var(--separator-tertiary)] pt-[var(--space-100)]">
          {CASE_META.map(([label, value, mono]) => (
            <div key={label} className="flex flex-col gap-[var(--space-25)]">
              <dt className="notation text-content-secondary">{label}</dt>
              <dd className={mono ? "numeric text-left" : ""}>{value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className={`${PANEL} flex items-stretch`} aria-label="Statutory filing clock">
        {ORIGIN.map(([label, value, note]) => (
          <div key={label} className="w-[164px] border-r border-r-[var(--separator-tertiary)] p-[var(--space-150)]">
            <div className="notation text-content-secondary">{label}</div>
            <div className="mt-[var(--space-25)] text-h3">{value}</div>
            <div className="label-text mt-[var(--space-25)] font-normal">{note}</div>
          </div>
        ))}

        <div className="flex-1 p-[var(--space-150)]">
          <div className="flex items-baseline justify-between gap-[var(--space-200)]">
            <div>
              <span className="font-mono text-[24px] leading-none">18</span>
              <span className="font-mono ml-[var(--space-50)] text-content-secondary">/ 30 days elapsed</span>
            </div>
            <span className="label-text font-normal">
              Internal QC gate <strong>Fri 28 Aug 2026</strong>, day 22, three days from today
            </span>
          </div>

          <div
            role="img"
            aria-label="Day 18 of a 30 day statutory window, internal QC gate at day 22, statutory deadline at day 30"
            className="mt-[var(--space-100)] flex gap-[2px]"
          >
            {Array.from({ length: WINDOW }, (unused, index) => index + 1).map((day) => (
              <span key={day} className={`h-[14px] flex-1 ${tickClass(day)}`} />
            ))}
          </div>

          <div className="mt-[var(--space-50)] flex justify-between">
            <span className="numeric text-left text-content-secondary">Day 0, Fri 7 Aug</span>
            <span className="numeric text-warning-text">Today, Tue 25 Aug</span>
            <span className="numeric text-negative-text">Day 30, Sun 6 Sep</span>
          </div>

          <div className="mt-[var(--space-100)] flex flex-wrap items-center gap-x-[var(--space-200)] gap-y-[var(--space-50)] text-content-secondary">
            {LEGEND.map(([swatch, label]) => (
              <span key={label} className="flex items-center gap-[var(--space-50)]">
                <i className={`inline-block h-[8px] w-[8px] ${swatch}`} />
                {label}
              </span>
            ))}
            <span>
              Deadline falls on a Sunday, so transmission must clear by{" "}
              <strong>Fri 4 Sep 2026, 17:00</strong>.
            </span>
          </div>
        </div>

        <div className="w-[132px] border-l border-l-[var(--separator-tertiary)] p-[var(--space-150)] text-right">
          <div className="notation text-content-secondary">Days remaining</div>
          <div className="font-mono mt-[var(--space-50)] text-[24px] leading-none text-warning-text">12</div>
          <div className="mt-[var(--space-100)]">
            <Badge tone="warning" title="Between 60 and 85 percent of the window elapsed">At risk</Badge>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-[236px_minmax(0,1fr)_332px] items-start gap-[var(--space-100)]">
        {/* left: the report read as parts of a packet, which is how she thinks */}
        <section className={PANEL}>
          <PanelHeading title="Filing packet" note="68 pct complete" />
          <ul>
            {PACKET.map(([name, detail, state, tone]) => (
              <li key={name} className={`flex flex-col gap-[var(--space-25)] p-[var(--space-100)] ${HAIRLINE} last:border-b-0`}>
                <div className="flex items-center justify-between gap-[var(--space-50)]">
                  <span className="font-semibold">{name}</span>
                  <Badge tone={tone}>{state}</Badge>
                </div>
                <span className="text-content-secondary">{detail}</span>
              </li>
            ))}
          </ul>
        </section>

        {/* centre: the narrative canvas, the thing actually being worked on */}
        <div className="flex flex-col gap-[var(--space-100)]">
          <section className={PANEL}>
            <PanelHeading title="Part V narrative" note={<span className="font-mono normal-case">4,182 / 17,000 chars</span>} />
            <div className={`flex flex-wrap items-center gap-[var(--space-100)] p-[var(--space-100)] ${HAIRLINE}`}>
              <button type="button" className={BTN}>Cite evidence</button>
              <button type="button" className={BTN}>Insert derived figure</button>
              <button type="button" className={BTN}>Subject reference</button>
              <button type="button" className={BTN}>Glossary code</button>
              <span className="notation ml-auto text-content-secondary">Plain text only, no formatting is transmitted</span>
            </div>

            {BLOCKS.map((block) => (
              <article key={block.name} className={`flex gap-[var(--space-150)] p-[var(--space-150)] ${HAIRLINE} last:border-b-0`}>
                <i className={`w-[3px] shrink-0 ${block.gutter}`} aria-hidden="true" />
                <div className="w-[128px] shrink-0">
                  <div className="font-semibold">{block.name}</div>
                  <div className="mt-[var(--space-50)]"><Badge tone={block.tone}>{block.status}</Badge></div>
                </div>
                <div className="min-w-0 flex-1">{block.body}</div>
              </article>
            ))}
          </section>

          <section className={PANEL}>
            <PanelHeading title="Sufficiency checks" note={<span className="text-negative-text">2 failing</span>} />
            <ul>
              {LINT.map(([tone, verdict, rule, where]) => (
                <li key={rule} className={ROW}>
                  <Badge tone={tone}>{verdict}</Badge>
                  <span className="flex-1">{rule}</span>
                  <span className="label-text shrink-0 font-normal text-content-accent">{where}</span>
                </li>
              ))}
            </ul>
            <p className="p-[var(--space-100)] text-content-secondary">
              Last saved Tue 25 Aug 2026, 11:42 BST by P. Raghunathan. Autosave every 30 seconds.
            </p>
          </section>
        </div>

        {/* right: proof, tabbed because she needs one of these at a time */}
        <section className={PANEL}>
          <div className={`flex ${HAIRLINE}`}>
            {TABS.map(([label, open]) => (
              <span key={label} aria-current={open || undefined} className={`${TAB} ${open ? TAB_OPEN : TAB_INERT}`}>
                {label}
              </span>
            ))}
          </div>

          <ul>
            {DOCS.map(([id, kind, ref, detail, cited]) => (
              <li key={id} className={`${ROW} last:border-b`}>
                <span className={`notation shrink-0 border px-[var(--space-50)] ${cited ? CITED : UNCITED}`}>
                  {id}
                </span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="font-semibold">{kind}</span>
                  <span className="text-content-secondary">{detail}</span>
                </span>
                <span className="numeric shrink-0 text-content-secondary">{ref}</span>
              </li>
            ))}
          </ul>

          <div className="flex flex-col gap-[var(--space-50)] p-[var(--space-150)]">
            <span className="notation text-content-secondary">Transaction schedule, VAULTHOUSE</span>
            {RECONCILE.map(([label, value, bad]) => (
              <div key={label} className={`flex justify-between ${bad ? "text-negative-text" : ""}`}>
                <span>{label}</span>
                <span className="numeric">{value}</span>
              </div>
            ))}
            <span className="label-text mt-[var(--space-50)] font-normal">
              Retained five years, produced on request, not transmitted with the filing.
            </span>
          </div>
        </section>
      </div>

      <section className={`${PANEL} flex flex-wrap items-center gap-[var(--space-150)] p-[var(--space-150)]`}>
        <Badge tone="negative" emphasis="loud" title="Validations that prevent transmission">3 blocking</Badge>
        <span className="max-w-prose text-content-secondary">
          Two narrative sufficiency failures and one missing Part I identifier. Signing stays
          locked until all three clear. Transmission routes through the AGORA gateway, and the
          acknowledgement returns a filing identifier against this case.
        </span>
        <span className="ml-auto flex gap-[var(--space-100)]">
          <button type="button" className={BTN}>Save draft</button>
          <button type="button" className={BTN}>Send to QC</button>
          <button
            type="button"
            disabled
            title="Disabled while blocking validations exist"
            className="action-text h-[var(--size-base)] cursor-not-allowed border border-separator-tertiary bg-surface-inert px-[var(--space-150)] text-content-secondary"
          >
            Sign and file
          </button>
        </span>
      </section>
    </div>
  );
}
