// app/apps/_pages/access-reviews.tsx
// Mocked first screen for the estate's access recertification tool. The screen
// is the reviewing manager's worklist read left to right: how much is left
// (deadline rail), who to work on (roster), what they hold (entitlement stack),
// why it is defensible (evidence). No KPI tile row - the manager has one
// question, so the rail is one object with the sign-off gate on its end.
//
// Hero: the linked segregation-of-duties block. A conflicting pair is drawn as
// ONE bracketed group under its policy id, not two independently flagged rows,
// offering three resolutions - revoke either side, or mitigate with an expiry
// and a second approver. Attesting both sides is not an available decision, and
// bulk attest is hard-disabled while the conflict is open, with the reason
// printed on the control rather than hidden in a tooltip.
//
// Static illustration: hand-written data, inert controls, no client component.

import { Badge } from "@/components/badge";
import type { Tone } from "@/lib/display";

export const meta = {
  title: "Access reviews and entitlements",
  subtitle:
    "Work the recertification campaign one person at a time, with the conflicts that cannot be waved through drawn where a select-all cannot reach them.",
};

// ---------------------------------------------------------------- model ----

type ReportState = "open" | "done" | "reassigned";
type Risk = "High" | "Medium" | "Low";

type DirectReport = { name: string; title: string; exceptions: number; progress: string; state: ReportState; mover?: boolean; selected?: boolean };

type Entitlement = { name: string; what: string; system: string; risk: Risk; acquired: string; lastUsed: string; dormant?: boolean; lastReview: string; decided?: string; inConflict?: boolean };

const RISK_TONES: Record<Risk, Tone> = { High: "negative", Medium: "warning", Low: "neutral" };

const REPORTS: readonly DirectReport[] = [
  { name: "Darius Achterberg", title: "Ops Engineer II", exceptions: 4, progress: "0 of 14", state: "open", mover: true },
  { name: "Callum Ferreira", title: "Snr Reconciliation Analyst", exceptions: 3, progress: "3 of 12", state: "open", selected: true },
  { name: "Rafael Sotomayor", title: "Snr Settlements Analyst", exceptions: 2, progress: "0 of 13", state: "open" },
  { name: "Priya Raghunathan", title: "Payments Ops Analyst II", exceptions: 2, progress: "4 of 11", state: "open" },
  { name: "Nadia Oyelaran", title: "Treasury Ops Lead", exceptions: 1, progress: "0 of 16", state: "open" },
  { name: "Marisol Beckett", title: "Settlements Specialist", exceptions: 1, progress: "9 of 12", state: "open" },
  { name: "Harun Adeyemi", title: "Payments Ops Analyst II", exceptions: 1, progress: "2 of 10", state: "open", mover: true },
  { name: "Ines Vukovic", title: "Fraud Ops Analyst", exceptions: 0, progress: "6 of 9", state: "open" },
  { name: "Yuki Tanabe", title: "Ops Data Analyst", exceptions: 0, progress: "0 of 8", state: "open" },
  { name: "Tobias Lindqvist", title: "Payments Ops Analyst I", exceptions: 0, progress: "6 of 6", state: "done" },
  { name: "Georgia Pell", title: "Ops Support Officer", exceptions: 0, progress: "5 of 5", state: "done" },
  { name: "Owen Marchetti", title: "Left Meridian Fri 7 Aug 2026", exceptions: 0, progress: "12 items", state: "reassigned" },
];

// Direct grants are judged one by one; role-derived ones inherit their fate
// from the role, which is why the two stacks are separated below.
const DIRECT_GRANTS: readonly Entitlement[] = [
  { name: "ledger-adjust-write", what: "Post manual adjustments to GL sub-ledgers", system: "KEYSTONE", risk: "High", acquired: "Fri 13 Feb 2026", lastUsed: "2 days ago", lastReview: "Attested DW", inConflict: true },
  { name: "keystone-admin-impersonate", what: "Act as another KEYSTONE user in a support session", system: "KEYSTONE", risk: "High", acquired: "Wed 9 Jul 2025", lastUsed: "Dormant 210 days", dormant: true, lastReview: "Attested DW" },
  { name: "fx-rate-override", what: "Override the daily FX rate on a single settlement", system: "KEYSTONE", risk: "Medium", acquired: "Tue 21 Oct 2025", lastUsed: "Dormant 147 days", dormant: true, lastReview: "Attested DW" },
  { name: "vendor-payee-edit", what: "Amend standing payee bank details", system: "KEYSTONE", risk: "Medium", acquired: "Mon 5 Jan 2026", lastUsed: "11 days ago", lastReview: "Attested DW" },
  { name: "beacon-report-export", what: "Export case and alert extracts from BEACON", system: "BEACON", risk: "Low", acquired: "Thu 12 Mar 2026", lastUsed: "Yesterday", lastReview: "Attested DW", decided: "Attested 09:14" },
];

const ROLE_DERIVED: readonly Entitlement[] = [
  { name: "payment-release-approve", what: "Release a queued outbound payment batch", system: "KEYSTONE", risk: "High", acquired: "Mon 3 Feb 2025", lastUsed: "6 days ago", lastReview: "Attested DW", inConflict: true },
  { name: "gl-journal-post", what: "Post a balanced journal to the general ledger", system: "KEYSTONE", risk: "Medium", acquired: "Mon 3 Feb 2025", lastUsed: "Today", lastReview: "Attested DW", decided: "Attested 09:12" },
  { name: "recon-break-assign", what: "Assign a reconciliation break to an owner", system: "KEYSTONE", risk: "Low", acquired: "Mon 3 Feb 2025", lastUsed: "Today", lastReview: "Attested DW", decided: "Attested 09:12" },
  { name: "strata-customer-read", what: "Read customer reference records in STRATA", system: "STRATA", risk: "Low", acquired: "Mon 3 Feb 2025", lastUsed: "4 days ago", lastReview: "Attested DW" },
];

// ------------------------------------------------------------- fragments ----

const PANEL = "border border-separator-secondary bg-surface-primary";
const PANEL_HEAD =
  "flex min-h-[30px] items-center gap-[var(--space-100)] border-b border-separator-secondary px-[var(--space-100)]";
const BUTTON =
  "action-text border border-separator-secondary bg-surface-primary px-[var(--space-100)] py-[var(--space-50)] text-content-accent";
const ENT_NAME = "block font-mono text-[11px] text-content-primary";
const CELL =
  "border-b border-separator-tertiary px-[var(--space-100)] py-[var(--space-75)] align-top";
/** Disabled affordance: the reason is printed on the control, not in a tooltip. */
const BLOCKED_BUTTON =
  "action-text border border-[var(--gray-200)] bg-[var(--gray-100)] px-[var(--space-150)] py-[var(--space-50)] text-[var(--gray-400)]";
const HEAD_CELLS = [
  "Entitlement",
  "System",
  "Risk",
  "Acquired",
  "Last used",
  "Q2 decision",
  "Decision",
] as const;
const EVIDENCE: readonly { title: string; rows: readonly (readonly [string, string])[] }[] = [
  { title: "Provenance", rows: [["Acquired", "Direct grant"], ["Granted", "Fri 13 Feb 2026"], ["Requested by", "C. Ferreira"], ["Approved by", "D. Whitcombe"], ["Ticket", "IAM-88421"]] },
  { title: "Usage", rows: [["Last used", "Sun 23 Aug 2026"], ["Uses, 90 days", "34"], ["Dormancy", "Active"]] },
  { title: "Review history", rows: [["Q2 2026", "Attested, D. Whitcombe"], ["Q1 2026", "Attested, D. Whitcombe"]] },
];

/** Acquisition-path band inside the single entitlement table, so both groups
 *  share one set of columns. */
function GroupBand({ title, hint }: { title: string; hint: string }) {
  return (
    <tr>
      <td
        colSpan={7}
        className="border-y border-separator-secondary bg-surface-secondary px-[var(--space-100)] py-[var(--space-50)]"
      >
        <span className="notation mr-[var(--space-100)]">{title}</span>
        <span className="text-[10px] text-content-secondary">{hint}</span>
      </td>
    </tr>
  );
}

const SEGMENTS: readonly { label: string; count: number; fill: string }[] = [
  { label: "Attested", count: 46, fill: "bg-positive-base" },
  { label: "Revoked", count: 16, fill: "bg-[var(--gray-600)]" },
  { label: "Blocked by conflict", count: 8, fill: "bg-negative-base" },
  { label: "Remaining", count: 78, fill: "bg-[var(--gray-200)]" },
];

function StateChip({ report }: { report: DirectReport }) {
  if (report.state === "done") return <Badge tone="positive">Done</Badge>;
  if (report.state === "reassigned")
    return <Badge tone="neutral">Reassigned</Badge>;
  if (report.exceptions > 0)
    return <Badge tone="negative">{report.exceptions} exceptions</Badge>;
  return <Badge tone="info">Clean</Badge>;
}

/** One entitlement line inside the conflict bracket. Deliberately not a row of
 *  the table below: inside the bracket the pair is a single object. */
function ConflictSide({
  name,
  system,
  privileged,
  path,
}: {
  name: string;
  system: string;
  privileged?: boolean;
  path: string;
}) {
  return (
    <div className="flex min-h-[28px] flex-wrap items-center gap-x-[var(--space-100)] gap-y-[var(--space-25)]">
      <span className="font-mono text-[12px] font-semibold">{name}</span>
      <span className="notation border border-separator-tertiary px-[var(--space-50)] font-normal text-content-secondary">
        {system}
      </span>
      {privileged ? <Badge tone="negative">Privileged</Badge> : null}
      <span className="text-[10px] text-content-secondary">{path}</span>
    </div>
  );
}

function EntitlementRow({ entitlement }: { entitlement: Entitlement }) {
  return (
    <tr className={entitlement.inConflict ? "bg-negative-tint" : undefined}>
      <td className={CELL}>
        <span className={ENT_NAME}>{entitlement.name}</span>
        <span className="text-[10px] text-content-secondary">
          {entitlement.what}
        </span>
      </td>
      <td className={CELL}>
        <span className="notation border border-separator-tertiary px-[var(--space-50)] font-normal text-content-secondary">
          {entitlement.system}
        </span>
      </td>
      <td className={CELL}>
        <Badge tone={RISK_TONES[entitlement.risk]}>{entitlement.risk}</Badge>
      </td>
      <td className={`${CELL} font-mono text-[10px] text-content-secondary`}>
        {entitlement.acquired}
      </td>
      <td
        className={`${CELL} font-mono text-[10px] ${
          entitlement.dormant ? "text-warning-text" : "text-content-secondary"
        }`}
      >
        {entitlement.lastUsed}
      </td>
      <td className={`${CELL} text-[10px] text-content-secondary`}>
        {entitlement.lastReview}
      </td>
      <td className={CELL}>
        {entitlement.decided ? (
          <span className="notation text-positive-text">
            {entitlement.decided}
          </span>
        ) : entitlement.inConflict ? (
          <span className="text-[10px] text-negative-text">
            Decide in conflict KS-SOD-014
          </span>
        ) : (
          <span className="flex gap-[var(--space-50)]">
            <button
              type="button"
              className="action-text border border-positive-base bg-surface-primary px-[var(--space-100)] py-[3px] text-positive-text"
            >
              Attest
            </button>
            <button
              type="button"
              className="action-text border border-negative-base bg-surface-primary px-[var(--space-100)] py-[3px] text-negative-text"
            >
              Revoke
            </button>
          </span>
        )}
      </td>
    </tr>
  );
}

function EvidenceLine({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-[var(--space-100)] border-b border-dotted border-separator-tertiary py-[3px]">
      <span className="shrink-0 text-[11px] text-content-secondary">
        {label}
      </span>
      <span className="text-right text-[11px]">{value}</span>
    </div>
  );
}

// ------------------------------------------------------------------ page ----

export default function AccessReviewsPage() {
  const headCell =
    "notation h-[32px] border-b border-separator-secondary px-[var(--space-100)] text-left align-middle text-content-secondary";
  const total = SEGMENTS.reduce((sum, segment) => sum + segment.count, 0);
  return (
    <div className="flex flex-col gap-[var(--space-150)]">
      {/* Deadline rail. One object, one question, sign-off gate on its end. */}
      <section
        className={`${PANEL} flex flex-col gap-[var(--space-100)] px-[var(--space-150)] py-[var(--space-100)]`}
      >
        <div className="flex flex-wrap items-baseline gap-x-[var(--space-200)] gap-y-[var(--space-50)]">
          <h2 className="text-h3">Q3 2026 KEYSTONE user access review</h2>
          <span className="font-mono text-[10px] text-content-secondary">
            UAR-2026-Q3-KEYSTONE
          </span>
          <span className="text-[11px] text-content-secondary">
            Opened Mon 17 Aug 2026 - closes Fri 11 Sep 2026, 17:00 GMT - 11
            direct reports, {total} line items
          </span>
        </div>
        <div className="flex items-stretch gap-[var(--space-200)]">
          <div className="flex flex-1 flex-col gap-[var(--space-75)]">
            <div className="flex h-[18px] w-full border border-separator-secondary">
              {SEGMENTS.map((segment) => (
                <div
                  key={segment.label}
                  title={`${segment.label}: ${segment.count} of ${total}`}
                  style={{ width: `${(segment.count / total) * 100}%` }}
                  className={`h-full border-r border-r-surface-primary last:border-r-0 ${segment.fill}`}
                />
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-x-[var(--space-200)] gap-y-[var(--space-25)] text-[11px]">
              {SEGMENTS.map((segment) => (
                <span
                  key={segment.label}
                  className="flex items-center gap-[var(--space-50)]"
                >
                  <span className={`h-[8px] w-[8px] ${segment.fill}`} />
                  <span className="text-content-secondary">
                    {segment.label}
                  </span>
                  <span className="font-mono">{segment.count}</span>
                </span>
              ))}
              <span className="text-[10px] text-content-secondary">
                Decisions save as you go. Sign-off is a single act at the end.
              </span>
            </div>
          </div>
          <div className="flex shrink-0 flex-col items-end justify-between gap-[var(--space-50)] border-l border-separator-tertiary pl-[var(--space-200)]">
            <span className="font-mono text-[18px] leading-none text-warning-text">
              17 days left
            </span>
            <button type="button" disabled className={BLOCKED_BUTTON}>
              Sign off campaign - locked, 78 undecided and 4 conflicts open
            </button>
          </div>
        </div>
      </section>

      <div className="grid items-start gap-[var(--space-150)] xl:grid-cols-[210px_minmax(0,1fr)_290px]">
        {/* Roster rail: navigation and progress meter at once. */}
        <aside className={PANEL}>
          <div className={PANEL_HEAD}>
            <span className="notation text-content-secondary">My reports</span>
            <span className="ml-auto font-mono text-[10px] text-content-secondary">
              11
            </span>
          </div>
          <div className="border-b border-separator-tertiary px-[var(--space-100)] py-[var(--space-50)] text-[10px] text-content-secondary">
            Sorted exceptions first
          </div>
          {REPORTS.map((report) => (
            <div
              key={report.name}
              className={`flex flex-col gap-[var(--space-25)] border-b border-separator-tertiary px-[var(--space-100)] py-[var(--space-75)] last:border-b-0 ${
                report.selected ? "bg-selectable-selected" : ""
              }`}
            >
              <div className="flex items-center gap-[var(--space-75)]">
                <span
                  className={`h-[12px] w-[2px] shrink-0 ${
                    report.selected ? "bg-accent-600" : ""
                  }`}
                />
                <span className="truncate text-[12px] font-semibold">
                  {report.name}
                </span>
                <span className="ml-auto shrink-0">
                  <StateChip report={report} />
                </span>
              </div>
              <span className="truncate pl-[var(--space-100)] text-[10px] text-content-secondary">
                {report.title}
                {report.mover ? " - mover" : ""}
              </span>
              <span className="pl-[var(--space-100)] font-mono text-[10px] text-content-secondary">
                {report.progress}
              </span>
            </div>
          ))}
        </aside>

        {/* Centre: the person, the conflict hero, then the entitlement stack. */}
        <section className="flex flex-col gap-[var(--space-150)]">
          <div className={`${PANEL} p-[var(--space-150)]`}>
            <div className="flex flex-wrap items-baseline gap-x-[var(--space-150)] gap-y-[var(--space-50)]">
              <h2 className="text-h2">Callum Ferreira</h2>
              <span className="text-[11px] text-content-secondary">
                Snr Reconciliation Analyst - job code OPS-RECON-L3 - your report
                since Mon 3 Feb 2025
              </span>
              <span className="ml-auto font-mono text-[10px] text-content-secondary">
                MF-40118
              </span>
            </div>
            <div className="mt-[var(--space-100)] flex flex-wrap items-center gap-[var(--space-100)]">
              <span className="font-mono text-[11px]">
                12 entitlements - 3 decided - 9 remaining
              </span>
              <Badge tone="negative" emphasis="loud">
                1 SoD conflict open
              </Badge>
              <Badge tone="warning">2 dormant over 90 days</Badge>
              <Badge tone="info">2 privileged</Badge>
            </div>
          </div>

          {/* HERO: the linked conflict block. The pair is one object. */}
          <article className="border-2 border-negative-base bg-negative-tint">
            <div className="flex flex-wrap items-center gap-[var(--space-100)] border-b border-negative-base px-[var(--space-150)] py-[var(--space-75)]">
              <span className="notation text-negative-text">
                Segregation of duties conflict
              </span>
              <span className="font-mono text-[12px] font-semibold text-negative-text">
                KS-SOD-014
              </span>
              <span className="text-[11px] text-negative-text">
                Post and release
              </span>
              <span className="ml-auto">
                <Badge tone="negative">Blocks bulk attest</Badge>
              </span>
            </div>
            <div className="px-[var(--space-150)] py-[var(--space-100)]">
              <p className="mb-[var(--space-100)] max-w-[68ch] text-[11px] text-content-primary">
                The same person can post a manual ledger adjustment and release
                the payment that settles it, with no second pair of eyes.
                Detected Mon 17 Aug 2026 at campaign open. Held together for 194
                days.
              </p>
              {/* The bracket: one rule linking the two conflicting grants. */}
              <div className="flex gap-[var(--space-100)]">
                <div className="relative w-[12px] shrink-0">
                  <div className="absolute top-[14px] bottom-[14px] left-0 border-l-2 border-l-negative-base" />
                  <div className="absolute top-[14px] left-0 w-[12px] border-t-2 border-t-negative-base" />
                  <div className="absolute bottom-[14px] left-0 w-[12px] border-t-2 border-t-negative-base" />
                </div>
                <div className="flex-1 border border-separator-tertiary bg-surface-primary px-[var(--space-100)] py-[var(--space-50)]">
                  <ConflictSide
                    name="ledger-adjust-write"
                    system="KEYSTONE"
                    privileged
                    path="Direct grant, Fri 13 Feb 2026 - last used 2 days ago"
                  />
                  <ConflictSide
                    name="payment-release-approve"
                    system="KEYSTONE"
                    path="Via role RECON-ANALYST-L3 - last used 6 days ago"
                  />
                </div>
              </div>
              <div className="mt-[var(--space-100)] flex flex-wrap items-center gap-[var(--space-75)]">
                <button
                  type="button"
                  className="action-text border border-negative-base bg-negative-base px-[var(--space-150)] py-[var(--space-50)] text-surface-primary"
                >
                  Revoke ledger-adjust-write
                </button>
                <button
                  type="button"
                  className="action-text border border-negative-base bg-surface-primary px-[var(--space-150)] py-[var(--space-50)] text-negative-text"
                >
                  Revoke payment-release-approve
                </button>
                <button
                  type="button"
                  className="action-text border border-warning-base bg-surface-primary px-[var(--space-150)] py-[var(--space-50)] text-warning-text"
                >
                  Apply mitigating control
                </button>
              </div>
              <p className="mt-[var(--space-75)] text-[10px] text-content-secondary">
                Attesting both sides is not an available decision. A mitigating
                control needs an expiry date and a named second approver, and
                the rows stay amber afterwards.
              </p>
            </div>
          </article>

          <div className={PANEL}>
            <div className={PANEL_HEAD}>
              <span className="notation text-content-secondary">
                Entitlements held
              </span>
              <span className="text-[10px] text-content-secondary">
                Grouped by how the access was acquired. Decisions sit at one
                fixed column all the way down.
              </span>
              <span className="ml-auto font-mono text-[10px] text-content-secondary">
                12
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse">
                <caption className="sr-only">
                  Entitlements held by Callum Ferreira, by acquisition path
                </caption>
                <thead>
                  <tr>
                    {HEAD_CELLS.map((label) => (
                      <th key={label} scope="col" className={headCell}>
                        {label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  <GroupBand
                    title="Direct grants - 5"
                    hint="Requested individually. Judge each one."
                  />
                  {DIRECT_GRANTS.map((entitlement) => (
                    <EntitlementRow
                      key={entitlement.name}
                      entitlement={entitlement}
                    />
                  ))}
                  <GroupBand
                    title="Role-derived - 7"
                    hint="From role RECON-ANALYST-L3. Revoking one strips the role."
                  />
                  {ROLE_DERIVED.map((entitlement) => (
                    <EntitlementRow
                      key={entitlement.name}
                      entitlement={entitlement}
                    />
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex flex-wrap items-center gap-[var(--space-100)] p-[var(--space-100)]">
              <button type="button" disabled className={BLOCKED_BUTTON}>
                Attest remaining 9 - blocked, KS-SOD-014 is unresolved
              </button>
              <button type="button" className={BUTTON}>
                Next report: Rafael Sotomayor
              </button>
              <span className="ml-auto text-[10px] text-content-secondary">
                A revoke needs a reason. An attest does not.
              </span>
            </div>
          </div>
        </section>

        {/* Evidence, not filters. What does this permission actually do. */}
        <aside className={PANEL}>
          <div className={PANEL_HEAD}>
            <span className="notation text-content-secondary">Evidence</span>
            <span className="ml-auto">
              <Badge tone="negative">In conflict</Badge>
            </span>
          </div>
          <div className="border-b border-separator-tertiary p-[var(--space-100)]">
            <span className="block font-mono text-[12px] font-semibold">
              ledger-adjust-write
            </span>
            <p className="mt-[var(--space-50)] text-[11px] text-content-secondary">
              Posts a manual adjustment to any GL sub-ledger without a matching
              source transaction. Adjustments above 50,000 GBP settle same day.
            </p>
          </div>
          {EVIDENCE.map((group) => (
            <div
              key={group.title}
              className="border-b border-separator-tertiary p-[var(--space-100)]"
            >
              <h3 className="notation mb-[var(--space-50)] text-content-secondary">
                {group.title}
              </h3>
              {group.rows.map(([label, value]) => (
                <EvidenceLine key={label} label={label} value={value} />
              ))}
            </div>
          ))}
          <div className="bg-negative-tint p-[var(--space-100)] text-[11px] text-negative-text">
            <span className="notation block">Policy KS-SOD-014</span>
            Cannot be held with payment-release-approve. Resolve in the conflict
            block above.
          </div>
        </aside>
      </div>

      <p className="flex flex-wrap items-center gap-x-[var(--space-200)] gap-y-[var(--space-50)] border-t border-separator-secondary pt-[var(--space-100)] text-[10px] text-content-secondary">
        <span>
          Reviewer Dana Whitcombe, VP Payments Operations. Every decision is
          attributed to you and retained for seven years.
        </span>
        <span className="font-mono">Evidence pack exported at sign-off</span>
        <span className="ml-auto">
          Runbook: pick a person, clear exceptions, attest the rest, sign once
        </span>
      </p>
    </div>
  );
}
