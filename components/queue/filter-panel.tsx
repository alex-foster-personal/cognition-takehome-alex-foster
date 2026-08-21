import type { CaseStatus, RiskLevel } from "@/contracts/types";
import type { User } from "@/lib/data";
import { formatRisk, formatStatus } from "@/lib/display";
import { queueHref, UNASSIGNED, type QueueQuery } from "./query";

// Filters are a plain GET form: submitting rewrites the URL, the server
// re-reads it, and `listCases` runs again with the new filters. There is no
// client copy of the filter state to keep in sync, which is also why this lane
// needs no prop-to-state effect.
//
// The inputs are uncontrolled, so a soft navigation that changes the query
// without remounting them (clicking a preset) would leave the browser's own
// input state showing the previous filters, and the next Apply would submit
// them. Keying the form on the query it was rendered from makes React discard
// and rebuild the inputs whenever that query changes - the reconciliation
// equivalent of the reload that already fixes it, and not a state sync.

const STATUS_OPTIONS: readonly CaseStatus[] = [
  "open",
  "in_review",
  "escalated",
  "approved",
  "rejected",
];

const RISK_OPTIONS: readonly RiskLevel[] = ["high", "medium", "low"];

const fieldClass =
  "h-[var(--size-base)] w-full border border-[var(--separator-secondary)] bg-surface-primary px-[var(--space-100)]";

export function FilterPanel({ query, users }: { query: QueueQuery; users: readonly User[] }) {
  return (
    <form
      key={queueHref(query, { page: 1 })}
      method="get"
      action="/queue"
      className="surface-panel flex flex-wrap items-end gap-[var(--space-200)]"
    >
      <fieldset className="border-0 p-0">
        <legend className="label-text">Status</legend>
        <div className="mt-[var(--space-50)] flex gap-[var(--space-150)]">
          {STATUS_OPTIONS.map((status) => (
            <label key={status} className="flex items-center gap-[var(--space-50)]">
              <input
                type="checkbox"
                name="status"
                value={status}
                defaultChecked={query.status.includes(status)}
              />
              {formatStatus(status)}
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="border-0 p-0">
        <legend className="label-text">Risk</legend>
        <div className="mt-[var(--space-50)] flex gap-[var(--space-150)]">
          {RISK_OPTIONS.map((risk) => (
            <label key={risk} className="flex items-center gap-[var(--space-50)]">
              <input
                type="checkbox"
                name="risk"
                value={risk}
                defaultChecked={query.riskLevel.includes(risk)}
              />
              {formatRisk(risk)}
            </label>
          ))}
        </div>
      </fieldset>

      <div className="w-[200px]">
        <label className="label-text block" htmlFor="queue-assignee">
          Assignee
        </label>
        <select
          id="queue-assignee"
          name="assignee"
          defaultValue={query.assignee ?? ""}
          className={`${fieldClass} mt-[var(--space-50)]`}
        >
          <option value="">Anyone</option>
          <option value={UNASSIGNED}>Unassigned</option>
          {users.map((user) => (
            <option key={user.id} value={user.id}>
              {user.name}
            </option>
          ))}
        </select>
      </div>

      <div className="w-[240px]">
        <label className="label-text block" htmlFor="queue-q">
          Case id or applicant
        </label>
        <input
          id="queue-q"
          name="q"
          type="search"
          defaultValue={query.query}
          placeholder="case-… or a name"
          className={`${fieldClass} mt-[var(--space-50)]`}
        />
      </div>

      {/* Sort and SLA survive a filter submit; page deliberately does not. */}
      {query.pastSla ? <input type="hidden" name="sla" value="past" /> : null}
      <input type="hidden" name="sort" value={query.sort.field} />
      <input type="hidden" name="dir" value={query.sort.direction} />

      <div className="flex gap-[var(--space-100)]">
        <button
          type="submit"
          className="action-text h-[var(--size-base)] border border-[var(--accent-600)] bg-[var(--accent-600)] px-[var(--space-200)] text-surface-primary"
        >
          Apply
        </button>
        <a
          href="/queue"
          className="action-text flex h-[var(--size-base)] items-center border border-[var(--separator-secondary)] px-[var(--space-200)] text-content-secondary no-underline"
        >
          Clear
        </a>
      </div>
    </form>
  );
}
