import Link from "next/link";
import type { CaseStatus, RiskLevel } from "@/contracts/types";
import type { User } from "@/lib/data";
import { formatRisk, formatStatus } from "@/lib/display";
import { chipClass } from "./chip";
import { queueHref, UNASSIGNED, type QueueQuery } from "./query";

// Facets are toggle chips, not a form: one click is one URL, the server
// re-reads it, and `listCases` runs again. There is no Apply (a filter you
// picked but have not submitted is a lie about what is on screen), no Clear
// (turning the last chip off is the same gesture), and no native checkbox
// chrome, which is the only place on the page that would draw its own box.
//
// The chips are the same object as the quick views above them, because they
// are the same act: rewrite the query string.

const STATUS_OPTIONS: readonly CaseStatus[] = [
  "open",
  "in_review",
  "escalated",
  "approved",
  "rejected",
];

const RISK_OPTIONS: readonly RiskLevel[] = ["high", "medium", "low"];

/** Toggle one value in a multi-select facet, leaving the rest of the query. */
function toggle<T extends string>(selected: readonly T[], value: T): T[] {
  return selected.includes(value)
    ? selected.filter((entry) => entry !== value)
    : [...selected, value];
}

function FacetRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-[var(--space-100)]">
      <span className="notation w-[64px] shrink-0 text-content-secondary">{label}</span>
      <div className="flex flex-wrap items-center gap-[var(--space-50)]">{children}</div>
    </div>
  );
}

export function FilterPanel({ query, users }: { query: QueueQuery; users: readonly User[] }) {
  const chip = (label: string, active: boolean, href: string) => (
    <Link
      key={label}
      href={href}
      aria-current={active ? "true" : undefined}
      className={chipClass(active)}
    >
      {label}
    </Link>
  );

  return (
    <div className="flex flex-col gap-[var(--space-100)]">
      <FacetRow label="Status">
        {STATUS_OPTIONS.map((status) =>
          chip(
            formatStatus(status),
            query.status.includes(status),
            queueHref(query, { status: toggle(query.status, status), page: 1 }),
          ),
        )}
      </FacetRow>

      <FacetRow label="Risk">
        {RISK_OPTIONS.map((risk) =>
          chip(
            formatRisk(risk),
            query.riskLevel.includes(risk),
            queueHref(query, { riskLevel: toggle(query.riskLevel, risk), page: 1 }),
          ),
        )}
      </FacetRow>

      <FacetRow label="Assignee">
        {chip(
          "Unassigned",
          query.assignee === UNASSIGNED,
          queueHref(query, {
            assignee: query.assignee === UNASSIGNED ? null : UNASSIGNED,
            page: 1,
          }),
        )}
        {users.map((user) =>
          chip(
            user.name,
            query.assignee === user.id,
            queueHref(query, {
              assignee: query.assignee === user.id ? null : user.id,
              page: 1,
            }),
          ),
        )}
      </FacetRow>

      <FacetRow label="Search">
        {/*
          Free text is the one facet that cannot be a chip - it is typed, so it
          needs a submit. It carries the rest of the query in hidden fields so
          searching does not silently drop the facets around it, and the form is
          keyed on the query so a soft navigation (a chip, a preset) rebuilds
          the uncontrolled input instead of leaving stale text in it.
        */}
        <form
          key={queueHref(query, { page: 1 })}
          method="get"
          action="/queue"
          role="search"
          className="flex items-center gap-[var(--space-50)]"
        >
          {query.status.map((status) => (
            <input key={status} type="hidden" name="status" value={status} />
          ))}
          {query.riskLevel.map((risk) => (
            <input key={risk} type="hidden" name="risk" value={risk} />
          ))}
          {query.assignee ? <input type="hidden" name="assignee" value={query.assignee} /> : null}
          {query.pastSla ? <input type="hidden" name="sla" value="past" /> : null}
          <input type="hidden" name="sort" value={query.sort.field} />
          <input type="hidden" name="dir" value={query.sort.direction} />

          <label className="sr-only" htmlFor="queue-q">
            Case id or applicant
          </label>
          <input
            id="queue-q"
            name="q"
            type="search"
            defaultValue={query.query}
            placeholder="Case id or applicant"
            className="h-[var(--size-base)] w-[260px] border border-[var(--separator-secondary)] bg-surface-primary px-[var(--space-100)]"
          />
          <button type="submit" className={chipClass(false)}>
            Search
          </button>
          {query.query ? (
            <Link href={queueHref(query, { query: "", page: 1 })} className={chipClass(true)}>
              {query.query} ✕<span className="sr-only"> (clear search)</span>
            </Link>
          ) : null}
        </form>
      </FacetRow>
    </div>
  );
}
