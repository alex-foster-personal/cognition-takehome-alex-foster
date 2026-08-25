// Mocked first screen for the estate's feature-flag admin. Laid out as the
// flip-safely workflow, left to right: find it (facet rail), flip it (the flip
// board), prove it (approvals over change history). No KPI tile row - the
// counts that matter sit on the things they count.
//
// Hero: the flip board. Rows are flags, columns are the four environments.
// Non-production cells flip; PROD cells arm rather than flip, opening the
// confirm band on the row itself with blast radius, dependent flags, a reason
// field and a second approver. The row is where the decision is made and the
// row is where the record is written. Static illustration: hand-written data,
// inert controls, nothing wired.

import { Badge } from "@/components/badge";
import type { Tone } from "@/lib/display";

export const meta = {
  title: "Feature-flag admin",
  subtitle:
    "Flip or kill any flag in any environment without a deploy, and leave an audit row that says who, what and why.",
};

// ---------------------------------------------------------------- model ----

type FlagType = "Release" | "Operational" | "Kill-switch" | "Permission";
type RowState = "normal" | "killed" | "awaiting" | "armed";
type EnvCell = { on: boolean; pct?: string; note?: string; drift?: boolean };

type FlagRow = {
  key: string;
  type: FlagType;
  system: string;
  squad: string;
  /** Four cells, DEV first: "on", "on:25%", "off:OFF", "off:OFF!" (! = drift). */
  envs: string;
  /** "label|detail", empty where the flag carries no guard. */
  guard: string;
  actor: string;
  when: string;
  state: RowState;
};

function parseEnvironmentCells(spec: string): EnvCell[] {
  return spec.split("|").map((part) => {
    const [state, rawLabel = ""] = part.split(":");
    const drift = rawLabel.endsWith("!");
    const label = drift ? rawLabel.slice(0, -1) : rawLabel;
    if (state === "on") return { on: true, pct: label || undefined };
    return { on: false, note: label || "OFF", drift };
  });
}

const TYPE_TONES: Record<FlagType, Tone> = {
  Release: "info", Operational: "neutral", "Kill-switch": "negative", Permission: "positive",
};

const ROW_TINTS: Record<RowState, string> = {
  normal: "bg-surface-primary", killed: "bg-negative-tint",
  awaiting: "bg-warning-tint", armed: "bg-selectable-selected",
};

const FLAGS: readonly FlagRow[] = [
  { key: "payments.iso20022-pain001", type: "Release", system: "CONDUIT", squad: "Payments Platform", state: "killed",
    envs: "on|on|on:100%|off:KILLED 09:14", guard: "Revert blocked|INC-40318 open", actor: "PR", when: "14m ago" },
  { key: "queue.bulk-actions", type: "Release", system: "KEYSTONE", squad: "Servicing Tools", state: "armed",
    envs: "on|on|on:100%|on:25%", guard: "Ramp 3 of 5|Next step Wed 07:00", actor: "SV", when: "08:52" },
  { key: "ledger.dual-write-conduit", type: "Operational", system: "CONDUIT", squad: "Core Ledger", state: "awaiting",
    envs: "on|on|on:100%|off:OFF!", guard: "Awaiting 2nd|M. Kovac, 08:20", actor: "MK", when: "08:20" },
  { key: "cards.freeze-instant", type: "Kill-switch", system: "KEYSTONE", squad: "Cards", state: "normal",
    envs: "on|on|on:100%|on:100%", guard: "Drill passed|Mon 24 Aug", actor: "NT", when: "Mon 09:44" },
  { key: "alerts.keystone-webhook-fanout", type: "Operational", system: "KEYSTONE", squad: "Platform Eng", state: "normal",
    envs: "on|on|on:100%|on:100%", guard: "Temp 1h 48m|Auto-reverts 11:02", actor: "TO", when: "09:11" },
  { key: "onboarding.kyc-refresh-v2", type: "Release", system: "AGORA", squad: "Onboarding", state: "normal",
    envs: "on|on|on:50%|on:5%", guard: "Ramp 2 of 6|Manual steps", actor: "RA", when: "Mon 17:35" },
  { key: "mobile.biometric-stepup", type: "Permission", system: "AGORA", squad: "Mobile", state: "normal",
    envs: "on|on|on:100%|on:100%", guard: "", actor: "JS", when: "Fri 15:20" },
  { key: "transfers.faster-payments-limit", type: "Operational", system: "CONDUIT", squad: "Payments Platform", state: "normal",
    envs: "on|on|on:100%|off:OFF!", guard: "Scheduled|Wed 26 Aug 07:00", actor: "DI", when: "Mon 18:10" },
  { key: "search.agora-typeahead", type: "Release", system: "AGORA", squad: "Customer Data", state: "normal",
    envs: "on|on|off:OFF|off:OFF", guard: "Held|p95 regression", actor: "BS", when: "Mon 16:02" },
  { key: "statements.pdf-renderer-v3", type: "Release", system: "KEYSTONE", squad: "Documents", state: "normal",
    envs: "on|off:OFF|off:OFF|off:OFF", guard: "Stale 142d|Archive candidate", actor: "SV", when: "5 Apr 2026" },
];

/** "label|count", prefixed with * where the view or facet is active. */
const SAVED_VIEWS = [
  "*All active flags|10", "My squad|4", "On in PROD|5",
  "Drift PROD vs PRE-PROD|3", "Kill-switch type|1", "Changed today|3",
];

const FACETS: readonly { title: string; items: readonly string[] }[] = [
  { title: "Upstream system", items: ["*KEYSTONE|4", "*CONDUIT|3", "*AGORA|3"] },
  { title: "Flag type", items: ["*Release|5", "*Operational|3", "*Kill-switch|1", "*Permission|1"] },
  { title: "Owner squad", items: ["Payments Platform|2", "Servicing Tools|1", "Core Ledger|1", "Cards|1", "Onboarding|1", "Platform Eng|1"] },
];

const APPROVALS = [
  { key: "ledger.dual-write-conduit", change: "PROD off to on", who: "Marta Kovac", when: "08:20 today",
    reason: "“Cutover rehearsal, CONDUIT shadow writes verified clean for 72h. CR-2291.”" },
  { key: "transfers.faster-payments-limit", change: "PROD off to on, scheduled Wed 26 Aug 07:00", who: "Dan Ilyich", when: "Mon 24 Aug 18:10",
    reason: "“Raises single-payment ceiling to the new scheme limit. CR-2288.”" },
];

/** diff is "environment|before|after". */
const HISTORY = [
  { time: "09:14", key: "payments.iso20022-pain001", diff: "PROD|on 100%|off", bad: true, tag: "",
    why: "Priya Raghunathan - “pain.001 ack latency p99 above 8s on CONDUIT, killing pending root cause” - INC-40318" },
  { time: "09:11", key: "alerts.keystone-webhook-fanout", diff: "PROD|off|on 100%", bad: false, tag: "2h temp",
    why: "Tom Okonkwo - “restoring fanout for triage, auto-reverts 11:02” - INC-40318" },
  { time: "08:52", key: "queue.bulk-actions", diff: "PROD|10%|25%", bad: false, tag: "",
    why: "Sasha Verhoeven - “ramp step 3 of 5, error budget clean overnight” - approved by N. Torvald" },
  { time: "08:20", key: "ledger.dual-write-conduit", diff: "PROD|off|on", bad: false, tag: "requested",
    why: "Marta Kovac - awaiting second approver - CR-2291" },
  { time: "Mon 17:35", key: "onboarding.kyc-refresh-v2", diff: "PROD|1%|5%", bad: false, tag: "",
    why: "Rachel Amankwah - “AGORA refresh backlog clear, holding at 5% for 48h”" },
  { time: "Mon 16:02", key: "search.agora-typeahead", diff: "PRE-PROD|on|off", bad: true, tag: "",
    why: "Ben Straker - “typeahead p95 regression against AGORA, holding before PROD”" },
];

const DEPENDENT_FLAGS = ["queue.bulk-actions.export", "queue.bulk-actions.undo-window", "servicing.audit-trail-v2"];

const PROD_TARGETING = [
  "Cohort|servicing-agents-uk", "Rollout|25% sticky by session", "Blast radius|~1,840 sessions",
  "Evaluations|3.1k / min", "Rollback restores|10% (Mon 24 Aug)",
];

// ------------------------------------------------------------ fragments ----

const PANEL = "border border-separator-secondary bg-surface-primary";
const PANEL_HEAD = "flex min-h-[30px] items-center gap-[var(--space-100)] border-b border-separator-secondary px-[var(--space-100)]";
const BUTTON = "action-text border border-separator-secondary bg-surface-primary px-[var(--space-100)] py-[var(--space-50)] text-content-accent";
const KEY_TEXT = "block truncate font-mono text-[11px] text-content-primary";
const CELL = "h-[40px] border-b border-separator-tertiary px-[var(--space-100)]";
const MUTED = "text-[10px] text-content-secondary";
const DOTTED_ROW = "border-b border-dotted border-separator-tertiary py-[2px]";
const HEAD_CELL = "notation h-[32px] border-b border-separator-secondary px-[var(--space-100)] text-left align-middle text-content-secondary";

/** Sharp-cornered two-state track. PROD tracks carry the arm affordance. */
function Switch({ on, prod }: { on: boolean; prod?: boolean }) {
  const track = on
    ? prod ? "justify-end border-accent-700 bg-accent-600" : "justify-end border-accent-500 bg-accent-500"
    : prod ? "justify-start border-dashed border-warning-base bg-[var(--gray-200)]"
           : "justify-start border-[var(--gray-300)] bg-[var(--gray-300)]";
  return (
    <span aria-hidden className={`inline-flex h-[14px] w-[26px] items-center border px-[2px] ${track}`}>
      <span className="h-[10px] w-[10px] bg-surface-primary" />
    </span>
  );
}

function EnvironmentCell({ cell, prod }: { cell: EnvCell; prod?: boolean }) {
  return (
    <span className="flex flex-col items-center gap-[2px]">
      <Switch on={cell.on} prod={prod} />
      {cell.pct ? <span className={`font-mono ${MUTED}`}>{cell.pct}</span> : null}
      {cell.note ? (
        <span className="notation flex items-center gap-[var(--space-50)] text-[var(--gray-400)]">
          {cell.note}
          {cell.drift ? <span title="Drift: PROD differs from PRE-PROD" className="inline-block h-0 w-0 border-x-[4px] border-b-[7px] border-x-transparent border-b-warning-base" /> : null}
        </span>
      ) : null}
    </span>
  );
}

/** One saved view (strong, accent tick rail) or one facet checkbox. */
function FacetLine({ spec, strong }: { spec: string; strong?: boolean }) {
  const active = spec.startsWith("*");
  const [label, count] = (active ? spec.slice(1) : spec).split("|");
  const marker = strong
    ? `h-[11px] w-[2px] ${active ? "bg-accent-500" : ""}`
    : `h-[11px] w-[11px] border ${active ? "border-accent-500 bg-accent-500" : "border-separator-secondary bg-surface-primary"}`;
  return (
    <div className={`flex items-center gap-[var(--space-75)] py-[3px] text-[11px] ${
      active && strong ? "font-semibold text-content-primary" : "text-content-secondary"}`}>
      <span className={`shrink-0 ${marker}`} />
      <span className="truncate">{label}</span>
      <span className={`ml-auto font-mono ${MUTED}`}>{count}</span>
    </div>
  );
}

/** The inline confirm band, rendered already open on the armed row. */
function ConfirmBand() {
  return (
    <tr>
      <td colSpan={7} className="border-y border-separator-secondary bg-surface-tertiary p-[var(--space-150)]">
        <div className="grid gap-[var(--space-200)] xl:grid-cols-[1fr_1fr_1.2fr]">
          <div>
            <h3 className="notation mb-[var(--space-50)] text-content-secondary">Targeting, PROD</h3>
            {PROD_TARGETING.map((entry) => {
              const [label, value] = entry.split("|");
              return (
                <div key={label} className={`flex justify-between gap-[var(--space-100)] text-[11px] ${DOTTED_ROW}`}>
                  <span className="text-content-secondary">{label}</span>
                  <span className="font-mono">{value}</span>
                </div>
              );
            })}
          </div>
          <div>
            <h3 className="notation mb-[var(--space-50)] text-content-secondary">Dependent flags</h3>
            <ul>
              {DEPENDENT_FLAGS.map((dependent) => (
                <li key={dependent} className={`font-mono text-[10px] ${DOTTED_ROW}`}>{dependent}</li>
              ))}
            </ul>
            <p className={`mt-[var(--space-75)] ${MUTED}`}>3 flags stop evaluating if this is turned off in PROD.</p>
          </div>
          <div className="border border-warning-base bg-warning-tint p-[var(--space-100)]">
            <h3 className="notation mb-[var(--space-50)] text-warning-text">Change PROD state</h3>
            <p className="mb-[var(--space-75)] text-[11px] text-warning-text">
              Production is armed, not live. A second approver from a different squad is required before this applies.
            </p>
            <span className="mb-[var(--space-75)] flex h-[24px] items-center border border-separator-secondary bg-surface-primary px-[var(--space-75)] text-[11px] text-[var(--gray-400)]">Reason, required (ticket or incident reference)</span>
            <div className="flex flex-wrap items-center gap-[var(--space-75)]">
              <button type="button" className="action-text border border-negative-base bg-negative-base px-[var(--space-100)] py-[var(--space-50)] text-surface-primary">Arm kill</button>
              <button type="button" className={BUTTON}>Ramp to 50%</button>
              <button type="button" className={BUTTON}>Schedule</button>
              <span className={`ml-auto ${MUTED}`}>Approver: T. Okonkwo</span>
            </div>
          </div>
        </div>
      </td>
    </tr>
  );
}

function FlipBoardRow({ flag }: { flag: FlagRow }) {
  const cells = parseEnvironmentCells(flag.envs);
  const [guardLabel, guardDetail] = flag.guard.split("|");
  return (
    <tr className={ROW_TINTS[flag.state]}>
      <td className={CELL}>
        <span className={KEY_TEXT}>{flag.key}</span>
        <span className={`mt-[2px] flex items-center gap-[var(--space-75)] ${MUTED}`}>
          <Badge tone={TYPE_TONES[flag.type]}>{flag.type}</Badge>
          <span className="notation border border-separator-tertiary px-[var(--space-50)] font-normal">{flag.system}</span>
          <span className="truncate">{flag.squad}</span>
        </span>
      </td>
      {cells.slice(0, 3).map((cell, index) => (
        <td key={index} className={`${CELL} text-center`}><EnvironmentCell cell={cell} /></td>
      ))}
      <td className={`${CELL} border-x border-x-separator-tertiary text-center ${flag.state === "normal" ? "bg-accent-100" : ""}`}>
        <EnvironmentCell cell={cells[3]} prod />
      </td>
      <td className={CELL}>
        {flag.guard ? (
          <span className={`${MUTED} leading-tight`}>
            <span className="block font-mono text-[10px] text-warning-text">{guardLabel}</span>
            {guardDetail}
          </span>
        ) : (
          <span className="text-[10px] text-[var(--gray-400)]">No guard</span>
        )}
      </td>
      <td className={CELL}>
        <span className="flex items-center gap-[var(--space-50)]">
          <span className="inline-flex h-[18px] w-[18px] items-center justify-center border border-separator-tertiary bg-[var(--gray-100)] text-[9px] font-semibold text-content-secondary">{flag.actor}</span>
          <span className={MUTED}>{flag.when}</span>
        </span>
      </td>
    </tr>
  );
}

// ----------------------------------------------------------------- page ----

export default function FeatureFlagsPage() {
  return (
    <div className="flex flex-col gap-[var(--space-150)]">
      <div className={`${PANEL} flex flex-wrap items-center gap-x-[var(--space-200)] gap-y-[var(--space-100)] px-[var(--space-150)] py-[var(--space-100)]`}>
        <nav className="flex items-center gap-[var(--space-200)]">
          <span className="action-text border-b-2 border-b-accent-500 pb-[var(--space-50)]">Flip board</span>
          {["Flags", "Segments", "Audit", "Archived"].map((view) => (
            <span key={view} className="action-text text-content-secondary">{view}</span>
          ))}
          <span className="action-text flex items-center gap-[var(--space-50)] text-content-secondary">
            Approvals
            <Badge tone="negative" emphasis="loud" title="Awaiting your review">2</Badge>
          </span>
        </nav>
        <div className="flex min-w-[260px] flex-1 items-center">
          <span className="flex h-[24px] flex-1 items-center border border-separator-secondary px-[var(--space-100)] text-[11px] text-[var(--gray-400)]">Flag key, squad, upstream system, change reason</span>
          <button type="button" className={`${BUTTON} h-[24px] border-l-0 py-0`}>Find</button>
        </div>
        <div className="flex items-center gap-[var(--space-150)] text-[11px] text-content-secondary">
          <span className="notation">SDK last seen</span>
          <span>KEYSTONE 2s</span>
          <span>CONDUIT 3s</span>
          <span className="text-warning-text">AGORA 41s</span>
        </div>
      </div>

      <div className="grid items-start gap-[var(--space-150)] xl:grid-cols-[188px_minmax(0,1fr)_300px]">
        {/* Find it. */}
        <aside className={PANEL}>
          <div className={PANEL_HEAD}><span className="notation text-content-secondary">Saved views</span></div>
          <div className="border-b border-separator-tertiary p-[var(--space-100)]">
            {SAVED_VIEWS.map((spec) => <FacetLine key={spec} spec={spec} strong />)}
          </div>
          {FACETS.map((facet) => (
            <div key={facet.title} className="border-b border-separator-tertiary p-[var(--space-100)]">
              <h3 className="notation mb-[var(--space-75)] text-content-secondary">{facet.title}</h3>
              {facet.items.map((spec) => <FacetLine key={spec} spec={spec} />)}
            </div>
          ))}
          <div className="border-t border-warning-base bg-warning-tint p-[var(--space-100)] text-[11px] text-warning-text">
            <span className="notation block">2 stale flags</span>
            No change in 90 days. Open the cleanup list.
          </div>
        </aside>

        {/* Flip it: the hero. */}
        <section className={PANEL}>
          <div className={PANEL_HEAD}>
            <span className="notation text-content-secondary">Flip board</span>
            <span className={MUTED}>4 environments - no deploy required - PROD cells arm before they flip</span>
            <span className={`ml-auto font-mono ${MUTED}`}>10 flags</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full table-fixed border-collapse">
              <caption className="sr-only">Feature flags by environment, with guard state and last change</caption>
              <thead>
                <tr>
                  <th scope="col" className={HEAD_CELL}>Flag</th>
                  {["Dev", "UAT", "Pre-prod"].map((environment) => (
                    <th key={environment} scope="col" className={`${HEAD_CELL} w-[72px] text-center`}>{environment}</th>
                  ))}
                  <th scope="col" className={`${HEAD_CELL} w-[108px] bg-accent-100 text-center text-accent-700`}>Prod</th>
                  <th scope="col" className={`${HEAD_CELL} w-[108px]`}>Guard</th>
                  <th scope="col" className={`${HEAD_CELL} w-[96px]`}>Last change</th>
                </tr>
              </thead>
              <tbody>
                {FLAGS.flatMap((flag) => [
                  <FlipBoardRow key={flag.key} flag={flag} />,
                  flag.state === "armed" ? <ConfirmBand key={`${flag.key}-band`} /> : null,
                ])}
              </tbody>
            </table>
          </div>
        </section>

        {/* Prove it. */}
        <div className="flex flex-col gap-[var(--space-150)]">
          <section className={PANEL}>
            <div className={PANEL_HEAD}>
              <span className="notation text-content-secondary">Pending approvals</span>
              <span className={`ml-auto font-mono ${MUTED}`}>2</span>
            </div>
            {APPROVALS.map((approval) => (
              <div key={approval.key} className="border-b border-separator-tertiary bg-warning-tint p-[var(--space-100)] last:border-b-0">
                <span className={KEY_TEXT}>{approval.key}</span>
                <p className={`my-[var(--space-50)] ${MUTED}`}>
                  {approval.change} - {approval.who} - {approval.when}
                  <br />
                  {approval.reason}
                </p>
                <div className="flex gap-[var(--space-75)]">
                  <button type="button" className="action-text border border-accent-500 bg-accent-500 px-[var(--space-100)] py-[3px] text-surface-primary">Approve</button>
                  <button type="button" className={`${BUTTON} py-[3px]`}>Decline</button>
                  <button type="button" className={`${BUTTON} py-[3px]`}>View diff</button>
                </div>
              </div>
            ))}
          </section>

          <section className={PANEL}>
            <div className={PANEL_HEAD}>
              <span className="notation text-content-secondary">Change history</span>
              <span className={`ml-auto ${MUTED}`}>Tue 25 Aug 2026</span>
            </div>
            {HISTORY.map((event) => {
              const [environment, before, after] = event.diff.split("|");
              return (
                <article key={`${event.time}-${event.key}`} className="border-b border-separator-tertiary p-[var(--space-100)] last:border-b-0">
                  <div className="flex items-baseline gap-[var(--space-75)]">
                    <time className={`shrink-0 font-mono ${MUTED}`}>{event.time}</time>
                    <span className={KEY_TEXT}>{event.key}</span>
                  </div>
                  <div className="my-[3px] flex flex-wrap items-center gap-[var(--space-50)] font-mono text-[10px]">
                    <span className="border border-separator-tertiary bg-[var(--gray-100)] px-[var(--space-50)] text-content-secondary">{environment}</span>
                    <span className="border border-separator-tertiary px-[var(--space-50)] text-content-secondary line-through">{before}</span>
                    <span className={`border px-[var(--space-50)] ${event.bad
                      ? "border-negative-base bg-negative-tint text-negative-text"
                      : "border-positive-base bg-positive-tint text-positive-text"}`}>{after}</span>
                    {event.tag ? <span className="text-content-secondary">{event.tag}</span> : null}
                  </div>
                  <p className={MUTED}>{event.why}</p>
                </article>
              );
            })}
          </section>
        </div>
      </div>

      <p className={`flex flex-wrap items-center gap-x-[var(--space-200)] gap-y-[var(--space-50)] border-t border-separator-secondary pt-[var(--space-100)] ${MUTED}`}>
        <span>Engineer-only tool. No customer data is rendered on this screen.</span>
        <span className="font-mono">Evaluations 214k / min</span>
        <span className="font-mono">Audit exported to CONDUIT-GRC 06:00 Tue 25 Aug 2026</span>
        <span className="ml-auto">Runbook: flip, arm, confirm, verify</span>
      </p>
    </div>
  );
}
