// Mocked first screen for the estate's release and change approval desk.
//
// Laid out as the duty officer's workflow, left to right: what needs me (the
// change-desk queue) -> the decision (chain, checks, rollback, sign bar) ->
// the proof (change record and append-only trail). The freeze band spans the
// top because time constrains every column beneath it. No KPI row: a duty
// officer releases or refuses a gate, and change-volume charts do not help.
//
// Hero: the approval chain rail. Five links of a segregation-of-duties
// pipeline, each carrying the human's name and their KEYSTONE principal id.
// The implementer link is hatched and excluded by design, with the refused
// self-approval attempt stamped beneath it - because the control being
// evidenced is not "someone approved", it is "someone other than the
// implementer, holding the right entitlement, approved, and we can prove the
// identity". The arithmetic sits under the rail as a number the user can
// check rather than a green tick they must trust.
//
// Static illustration: hand-written data, inert controls, nothing wired.

import { Badge } from "@/components/badge";
import type { Tone } from "@/lib/display";

export const meta = {
  title: "Release and change approvals",
  subtitle:
    "Release or refuse one deploy gate with the approval chain, the rollback plan and the freeze position in the same view.",
};

// ---------------------------------------------------------------- model ----

type LinkState = "excluded" | "signed" | "pending" | "held";
type MarkerKind = "releasable" | "held" | "collision" | "waiver";
type ReasonTone = "bad" | "ok" | "info";

/** Hero rail: "step|role|who|principal|state|when", plus a trailing "loose"
 *  where the connector after this link is not yet established. */
const CHAIN = [
  "Link 1|Implementer|Priya Raghunathan|KS-40218|excluded|Raised Mon 24 Aug 15:08",
  "Link 2|Peer technical review|Tomas Weiss|KS-38104|signed|Tue 25 Aug 09:14",
  "Link 3|Service owner|Nkechi Obi|KS-31977|signed|Tue 25 Aug 10:02",
  "Link 4|Risk and control|Rory McAllister (you)|KS-40907|pending|Assigned Tue 25 Aug 11:20|loose",
  "Link 5|Deploy gate, AGORA|Automated|pipeline #4471|held|Opens on 3rd signature",
];

/** Deploy markers on the nine-day axis: "id|note|left|lane|kind". */
const DEPLOY_MARKERS = [
  "CHG-2148|18:30|8.6%|24px|held",
  "CHG-2149|21:00|31.9%|24px|releasable",
  "CHG-2153|collides|43.6%|46px|collision",
  "CHG-2147|waiver CAB-0912|69.2%|24px|waiver",
];

const DAYS =
  "Tue 25|Wed 26|Thu 27|Fri 28|Sat 29|Sun 30|Mon 31|Tue 1 Sep|Wed 2 Sep".split(
    "|",
  );

const QUEUE_GROUPS = [
  "Blocked",
  "Awaiting your signature",
  "Signed, scheduled",
];

/** Queue rows, grouped by what the user can do about them rather than by
 *  service or date. Encoding, with a leading "*" on the selected row:
 *  "group|id|risk:tone|type:tone|title|service|window|chain|count|tone|reason".
 *  Chain marks: x excluded, s signed, p pending, h held, o outstanding. */
const QUEUE = [
  "*0|CHG-2148|Medium:warning|Normal:neutral|Settlement batch idempotency fix|ledger-posting-api|Tue 25 Aug 18:30 to 19:15|xssph|2 of 3 signatures|bad|Held: risk and control signature outstanding",
  "0|CHG-2153|High:negative|Normal:neutral|Direct debit mandate store partition split|mandate-store|Fri 28 Aug 22:15 to 01:30|xsooh|1 of 3 signatures|bad|Blocked: window falls inside month-end ledger freeze",
  "1|CHG-2147|High:negative|Emergency:negative|FX quote staleness guard, INC-7741 remediation|fx-quote-svc|Mon 31 Aug 05:30 to 06:10|xssph|2 of 3 signatures|info|Freeze waiver CAB-0912 granted, expires Mon 31 Aug 08:00",
  "2|CHG-2149|Low:neutral|Normal:neutral|Onboarding orchestrator retry backoff|onboard-kyc-orchestrator|Thu 27 Aug 21:00 to 21:25|xssss|3 of 3 signatures|ok|Releasable, gate opens at window start",
];

/** "state|check|source|evidence". */
const GATE_CHECKS = [
  "Pass|Rollback plan attached and rehearsed|AGORA|Stage rehearsal Mon 24 Aug 16:40, restored in 4m 12s",
  "Pass|Freeze window clearance|MERIDIAN|Next freeze opens Fri 28 Aug 20:00, clear by 72h 45m",
  "Warn|Config diff reviewed|CONDUIT|CDT-9832, 7 keys changed, 2 unreviewed",
  "Warn|Blast radius acknowledged|MERIDIAN|4 consumers, recon-engine owner has not acknowledged",
];

/** "label|value" pairs. */
const ROLLBACK = [
  "Rollback method|Pipeline revert to v4.10.3",
  "Time to restore|4m 12s measured",
];

const CHANGE_RECORD = [
  "Service|ledger-posting-api, tier 1",
  "Planned window|Tue 25 Aug 18:30 to 19:15 UTC",
  "Held at stage|prod-release / approval-gate",
];

/** "time|verb|detail", prefixed "!" where the event records a refusal. */
const TRAIL = [
  "25 Aug 11:20|Assigned|risk and control link to KS-40907 R. McAllister by rotation policy",
  "25 Aug 09:14|Signed|peer technical review link, KS-38104 T. Weiss",
  "!25 Aug 08:51|Refused|self-approval attempt, KS-40218 P. Raghunathan on link 2, SOD exclusion",
  "24 Aug 15:08|Raised|CHG-2148 by KS-40218 P. Raghunathan, risk scored MEDIUM by policy CP-14",
];

// ---------------------------------------------------------------- tokens ----

const LINK_LABELS: Record<LinkState, string> = {
  excluded: "Excluded by SOD",
  signed: "Signed",
  pending: "Pending your signature",
  held: "Held",
};

const LINK_TONES: Record<LinkState, Tone> = {
  excluded: "negative",
  signed: "positive",
  pending: "info",
  held: "warning",
};

const LINK_SURFACES: Record<LinkState, string> = {
  excluded: "border-negative-base",
  signed: "border-positive-base bg-positive-tint",
  pending:
    "border-accent-500 bg-accent-100 shadow-[inset_0_0_0_1px_var(--accent-500)]",
  held: "border-warning-base bg-warning-tint",
};

const MARKER_CLASSES: Record<MarkerKind, string> = {
  releasable: "border-positive-base bg-positive-tint",
  held: "border-warning-base bg-warning-tint",
  collision: "border-negative-base bg-negative-base",
  waiver: "border-accent-500 bg-accent-200",
};

const MINI_LINK_CLASSES: Record<string, string> = {
  x: "border-negative-base bg-negative-tint",
  s: "border-positive-base bg-positive-base",
  p: "border-accent-500 bg-accent-200",
  h: "border-warning-base bg-warning-tint",
  o: "border-separator-secondary bg-surface-inert",
};

const REASON_CLASSES: Record<ReasonTone, string> = {
  bad: "text-negative-text",
  ok: "text-positive-text",
  info: "text-content-accent",
};

/** 45-degree hatching: the excluded chain link and the freeze block. */
const HATCH_NEGATIVE = {
  backgroundImage:
    "repeating-linear-gradient(45deg,var(--negative-tint),var(--negative-tint) 7px,#fbdad6 7px,#fbdad6 14px)",
};
const HATCH_WARNING = {
  backgroundImage:
    "repeating-linear-gradient(45deg,var(--warning-tint),var(--warning-tint) 6px,#ffe0c2 6px,#ffe0c2 12px)",
};

const PANEL = "border border-separator-secondary bg-surface-primary";
const PANEL_HEAD =
  "flex min-h-[30px] items-center gap-[var(--space-100)] border-b border-separator-secondary px-[var(--space-100)]";
const BUTTON =
  "action-text border border-separator-secondary bg-surface-primary px-[var(--space-150)] py-[var(--space-50)] text-content-accent";
const MUTED = "text-[10px] text-content-secondary";
const HEAD_CELL =
  "h-[32px] border-b border-separator-secondary px-[var(--space-100)] text-left text-[11px] font-semibold text-content-secondary";
const KV_ROW =
  "flex items-baseline gap-[var(--space-100)] border-b border-separator-tertiary px-[var(--space-100)] py-[var(--space-50)] last:border-b-0";

// ------------------------------------------------------------ fragments ----

/** One link of the hero rail. Excluded links carry the hatch, not just a tint. */
function ChainNode({ spec }: { spec: string }) {
  const [step, role, who, principal, rawState, when] = spec.split("|");
  const state = rawState as LinkState;
  return (
    <div
      style={state === "excluded" ? HATCH_NEGATIVE : undefined}
      className={`flex flex-col gap-[3px] border p-[var(--space-100)] ${LINK_SURFACES[state]}`}
    >
      <span className={MUTED}>{step}</span>
      <span className="notation text-content-secondary">{role}</span>
      <span className="text-[12px] font-semibold">{who}</span>
      <span className={`font-mono ${MUTED}`}>{principal}</span>
      <span className="mt-auto pt-[var(--space-50)]">
        <Badge tone={LINK_TONES[state]}>{LINK_LABELS[state]}</Badge>
      </span>
      <span className={MUTED}>{when}</span>
    </div>
  );
}

/** Stateful connector: solid where the chain is established, dotted where not. */
function ChainConnector({ loose }: { loose: boolean }) {
  return (
    <span aria-hidden className="flex items-center justify-center">
      <span
        className={`block w-full border-t-2 ${loose ? "border-dotted border-[var(--gray-500)]" : "border-solid border-content-secondary"}`}
      />
    </span>
  );
}

function QueueCard({ spec }: { spec: string }) {
  const selected = spec.startsWith("*");
  const [, id, risk, type, title, service, window, chain, count, tone, reason] =
    (selected ? spec.slice(1) : spec).split("|");
  const [riskLabel, riskTone] = risk.split(":");
  const [typeLabel, typeTone] = type.split(":");
  return (
    <article
      className={`border-b border-separator-tertiary p-[var(--space-100)] ${selected ? "border-y border-y-accent-500 bg-selectable-selected" : ""}`}
    >
      <div className="flex flex-wrap items-center gap-[var(--space-75)]">
        <span className="font-mono text-[12px] font-semibold">{id}</span>
        <Badge tone={riskTone as Tone}>{riskLabel}</Badge>
        <Badge tone={typeTone as Tone}>{typeLabel}</Badge>
      </div>
      <p className="mt-[3px] text-[12px]">{title}</p>
      <p className={`flex flex-wrap gap-x-[var(--space-100)] ${MUTED}`}>
        <span>{service}</span>
        <span>{window}</span>
      </p>
      <div className="mt-[var(--space-50)] flex items-center gap-[2px]">
        {chain.split("").map((mark, index) => (
          <span
            key={index}
            aria-hidden
            style={mark === "x" ? HATCH_NEGATIVE : undefined}
            className={`block h-[6px] w-[22px] border ${MINI_LINK_CLASSES[mark]}`}
          />
        ))}
        <span className={`ml-[var(--space-50)] ${MUTED}`}>{count}</span>
      </div>
      <p
        className={`mt-[var(--space-50)] text-[10px] font-semibold ${REASON_CLASSES[tone as ReasonTone]}`}
      >
        {reason}
      </p>
    </article>
  );
}

function KeyValueRow({ spec }: { spec: string }) {
  const [label, value] = spec.split("|");
  return (
    <div className={KV_ROW}>
      <dt className="notation w-[100px] shrink-0 text-content-secondary">
        {label}
      </dt>
      <dd className="flex-1 text-[11px]">{value}</dd>
    </div>
  );
}

// ---------------------------------------------------------------- screen ----

export default function ReleaseApprovalsPage() {
  return (
    <div className="flex flex-col gap-[var(--space-150)]">
      {/* Time constrains every column below, so the band spans the page. */}
      <section
        className={`${PANEL} flex gap-[var(--space-200)] p-[var(--space-100)]`}
      >
        <div className="w-[188px] shrink-0 border-r border-separator-tertiary pr-[var(--space-150)]">
          <h2 className="notation text-content-secondary">
            Freeze and deploy schedule
          </h2>
          <p className={`mt-[3px] ${MUTED}`}>
            Tue 25 Aug to Wed 2 Sep 2026, UTC. Freeze authority Group Financial
            Control.
          </p>
          <div className="mt-[var(--space-75)] flex flex-wrap gap-x-[var(--space-100)] gap-y-[var(--space-50)]">
            {"releasable:Releasable|held:Held|collision:Freeze collision|waiver:Waiver"
              .split("|")
              .map((entry) => {
                const [kind, label] = entry.split(":");
                return (
                  <span
                    key={kind}
                    className={`flex items-center gap-[var(--space-50)] ${MUTED}`}
                  >
                    <span
                      aria-hidden
                      className={`inline-block h-[8px] w-[8px] border ${MARKER_CLASSES[kind as MarkerKind]}`}
                    />
                    {label}
                  </span>
                );
              })}
          </div>
        </div>

        <div className="relative h-[76px] min-w-0 flex-1">
          <div className="absolute inset-0 flex">
            {DAYS.map((day, index) => (
              <div
                key={day}
                className={`relative flex-1 border-l border-separator-tertiary ${index > 3 && index < 6 ? "bg-surface-secondary" : ""}`}
              >
                <span className="notation absolute top-0 left-[4px] text-content-secondary">
                  {day}
                </span>
              </div>
            ))}
          </div>
          <div className="absolute inset-x-0 top-[16px] bottom-0 border-t border-separator-tertiary">
            {/* Month-end freeze, hatched, with the markers colliding on top. */}
            <div
              style={{ ...HATCH_WARNING, left: "42.6%", width: "38.0%" }}
              className="absolute inset-y-0 border-x-2 border-x-warning-base"
            >
              <span className="notation absolute top-[3px] left-[6px] text-warning-text">
                Month-end ledger freeze, Fri 28 Aug 20:00 to Tue 1 Sep 06:00
              </span>
            </div>
            <div className="absolute inset-y-0 left-[5.4%] w-[2px] bg-accent-700">
              <span className="notation absolute top-[34px] left-[4px] whitespace-nowrap text-accent-700">
                Now 11:42
              </span>
            </div>
            {DEPLOY_MARKERS.map((marker) => {
              const [id, note, left, lane, kind] = marker.split("|");
              return (
                <span
                  key={id}
                  style={{ left, top: lane }}
                  className="absolute flex items-center gap-[3px] whitespace-nowrap"
                >
                  <span
                    aria-hidden
                    className={`block h-[9px] w-[9px] shrink-0 border ${MARKER_CLASSES[kind as MarkerKind]}`}
                  />
                  <span className="font-mono text-[10px]">{id}</span>
                  <span
                    className={
                      kind === "collision"
                        ? "text-[10px] font-semibold text-negative-text"
                        : MUTED
                    }
                  >
                    {note}
                  </span>
                </span>
              );
            })}
          </div>
        </div>
      </section>

      <div className="grid items-start gap-[var(--space-150)] xl:grid-cols-[300px_minmax(0,1fr)_280px]">
        {/* What needs me. */}
        <aside className={PANEL}>
          <div className={PANEL_HEAD}>
            <span className="notation text-content-secondary">
              Awaiting the change desk
            </span>
            <span className="ml-auto">
              <Badge
                tone="negative"
                emphasis="loud"
                title="Gates that will not open"
              >
                3 blocked
              </Badge>
            </span>
          </div>
          {QUEUE_GROUPS.map((group, index) => {
            const rows = QUEUE.filter((spec) =>
              spec.replace("*", "").startsWith(`${index}|`),
            );
            return (
              <div key={group}>
                <h3 className="notation flex border-y border-separator-tertiary bg-surface-secondary px-[var(--space-100)] py-[var(--space-50)] text-content-secondary">
                  {group}
                  <span className="ml-auto font-mono">{rows.length}</span>
                </h3>
                {rows.map((spec) => (
                  <QueueCard key={spec.slice(0, 12)} spec={spec} />
                ))}
              </div>
            );
          })}
        </aside>

        {/* The decision. */}
        <section className={PANEL}>
          <header className="p-[var(--space-150)]">
            <div className="flex flex-wrap items-center gap-[var(--space-75)]">
              <span className="font-mono text-[12px] font-semibold text-content-secondary">
                CHG-2148
              </span>
              <Badge tone="warning">Risk medium</Badge>
              <Badge tone="info">Service tier 1</Badge>
            </div>
            <h2 className="my-[var(--space-75)] text-h2">
              Settlement batch idempotency fix, ledger-posting-api v4.11.0
            </h2>
          </header>

          <div className="flex items-center gap-[var(--space-100)] border-y border-warning-base bg-warning-tint p-[var(--space-100)]">
            <Badge tone="warning">Gate held</Badge>
            <p className="text-[12px] text-warning-text">
              AGORA is holding{" "}
              <strong className="font-semibold">prod-release</strong> for{" "}
              <strong className="font-semibold">ledger-posting-api</strong>.
              Reason: the risk and control signature is outstanding and the
              implementer identity is excluded from every approval role.
            </p>
          </div>

          {/* HERO: the approval chain rail. */}
          <div className="grid grid-cols-[1fr_16px_1fr_16px_1fr_16px_1fr_16px_1fr] items-stretch p-[var(--space-150)] pb-0">
            {CHAIN.flatMap((spec, index) => [
              <ChainNode key={spec} spec={spec} />,
              index < CHAIN.length - 1 ? (
                <ChainConnector
                  key={`${index}-connector`}
                  loose={spec.endsWith("|loose")}
                />
              ) : null,
            ])}
          </div>

          <div className="m-[var(--space-150)] border border-separator-secondary border-l-[3px] border-l-accent-700 bg-surface-secondary p-[var(--space-100)]">
            <h3 className="notation text-content-secondary">
              Segregation of duties
            </h3>
            <p className="mt-[var(--space-50)] text-[12px]">
              <strong className="font-semibold">3</strong> distinct approver
              identities required for a tier 1, medium risk normal change.{" "}
              <strong className="font-semibold">2</strong> recorded.{" "}
              <strong className="font-semibold">1</strong> outstanding.
            </p>
            <p className="mt-[var(--space-50)] text-[11px] text-content-secondary">
              Excluded identities:{" "}
              <strong className="font-semibold text-content-primary">
                KS-40218 Priya Raghunathan
              </strong>
              , authored 6 of 6 commits in this release and is therefore barred
              from links 2, 3 and 4. Exclusion sourced from KEYSTONE role
              membership plus AGORA commit authorship.
            </p>
            <p className="mt-[var(--space-50)] text-[11px] font-semibold text-negative-text">
              Self-approval attempt refused Tue 25 Aug 08:51, KS-40218 on link
              2. Recorded in the audit trail, no notification suppressed.
            </p>
          </div>

          <table className="w-full border-collapse">
            <thead>
              <tr>
                <th scope="col" className={`${HEAD_CELL} w-[64px]`}>
                  State
                </th>
                <th scope="col" className={`${HEAD_CELL} w-[200px]`}>
                  Pre-deploy gate check
                </th>
                <th scope="col" className={HEAD_CELL}>
                  Evidence
                </th>
                <th scope="col" className={`${HEAD_CELL} w-[80px]`}>
                  Source
                </th>
              </tr>
            </thead>
            <tbody>
              {GATE_CHECKS.map((row) => {
                const [state, check, source, evidence] = row.split("|");
                return (
                  <tr
                    key={check}
                    className={`border-b border-separator-tertiary ${state === "Warn" ? "bg-warning-tint" : ""}`}
                  >
                    <td className="px-[var(--space-100)] py-[var(--space-75)]">
                      <Badge tone={state === "Warn" ? "warning" : "positive"}>
                        {state}
                      </Badge>
                    </td>
                    <td className="px-[var(--space-100)] py-[var(--space-75)] text-[12px]">
                      {check}
                    </td>
                    <td className="px-[var(--space-100)] py-[var(--space-75)] text-[11px] text-content-secondary">
                      {evidence}
                    </td>
                    <td className="px-[var(--space-100)] py-[var(--space-75)] font-mono text-[11px] text-content-secondary">
                      {source}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          {/* Rollback sits above the sign bar, at the same altitude, on purpose. */}
          <dl className="grid grid-cols-2 gap-[1px] border-t border-separator-secondary bg-separator-tertiary sm:grid-cols-4">
            {ROLLBACK.map((entry) => {
              const [label, value] = entry.split("|");
              return (
                <div
                  key={label}
                  className="bg-surface-primary p-[var(--space-100)]"
                >
                  <dt className="notation text-content-secondary">{label}</dt>
                  <dd className="mt-[3px] text-[12px]">{value}</dd>
                </div>
              );
            })}
          </dl>

          <div className="border-t border-separator-primary bg-surface-secondary p-[var(--space-150)]">
            <div className="flex flex-wrap gap-[var(--space-100)]">
              <button
                type="button"
                disabled
                title="Held: 1 signature outstanding on this chain"
                className="action-text border border-separator-tertiary bg-surface-inert px-[var(--space-150)] py-[var(--space-50)] text-[var(--gray-500)]"
              >
                Approve as risk and control
              </button>
              <button
                type="button"
                className="action-text border border-negative-base bg-surface-primary px-[var(--space-150)] py-[var(--space-50)] text-negative-text"
              >
                Block and return
              </button>
              <button type="button" className={BUTTON}>
                Request evidence
              </button>
            </div>
            <p className={`mt-[var(--space-100)] ${MUTED}`}>
              Signing as{" "}
              <strong className="font-semibold text-content-primary">
                Rory McAllister
              </strong>{" "}
              <span className="font-mono">KS-40907</span>, role Risk and
              Control.
              <br />
              Your signature completes link 4 of 5 and releases the AGORA hold.
              It is written to the SOX change evidence set and cannot be
              withdrawn after the deploy starts.
            </p>
          </div>
        </section>

        {/* The proof. */}
        <div className="flex flex-col gap-[var(--space-150)]">
          <section className={PANEL}>
            <div className={PANEL_HEAD}>
              <span className="notation text-content-secondary">
                Change record
              </span>
            </div>
            <dl>
              {CHANGE_RECORD.map((entry) => (
                <KeyValueRow key={entry} spec={entry} />
              ))}
            </dl>
          </section>

          <section className={PANEL}>
            <div className={PANEL_HEAD}>
              <span className="notation text-content-secondary">
                Audit trail
              </span>
              <span className="ml-auto">
                <Badge tone="neutral">Append only</Badge>
              </span>
            </div>
            <ol className="p-[var(--space-100)]">
              {TRAIL.map((entry) => {
                const refused = entry.startsWith("!");
                const [time, verb, detail] = (
                  refused ? entry.slice(1) : entry
                ).split("|");
                return (
                  <li
                    key={time}
                    className="flex gap-[var(--space-100)] border-b border-separator-tertiary py-[var(--space-50)] last:border-b-0"
                  >
                    <time className={`w-[64px] shrink-0 font-mono ${MUTED}`}>
                      {time}
                    </time>
                    <span
                      className={`text-[11px] ${refused ? "text-negative-text" : ""}`}
                    >
                      <strong className="font-semibold">{verb}</strong> {detail}
                    </span>
                  </li>
                );
              })}
            </ol>
          </section>
        </div>
      </div>

    </div>
  );
}
