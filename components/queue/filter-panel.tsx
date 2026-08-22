"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import type { CaseStatus, RiskLevel } from "@/contracts/types";
import { formatRisk, formatStatus } from "@/lib/display";
import { chipClass } from "./chip";
import { ALL_STATUSES, type QueueQuery } from "./query";

// Filter state lives in the URL, not in component state: a filtered queue is
// a link an analyst can paste to a supervisor. The server component reads the
// same params and does the filtering, so what you see is what listCases()
// returned - there is no second, client-side filter to drift out of sync.
//
// Search is a debounced live input rather than a form with a submit button:
// the 200ms timer below writes the term into the URL via router.replace, so
// typing narrows the grid without a Search click and without dropping the
// facets around it.

const STATUS_OPTIONS: readonly CaseStatus[] = [
  "open",
  "in_review",
  "approved",
  "rejected",
  "escalated",
];

const RISK_OPTIONS: readonly RiskLevel[] = ["low", "medium", "high"];

interface Props {
  query: QueueQuery;
  /** Raw user ids: the same identifier the assignee column renders. */
  assignees: readonly string[];
  /**
   * Server-rendered quick-view row (label + preset links), slotted in as the
   * grid's first row so presets and facets share one panel, one label column
   * and one rhythm - they answer the same question ("which cases?"), so they
   * are one control, not two stacked cards.
   */
  quickViews?: ReactNode;
}

function toParam(values: readonly string[]): string | null {
  return values.length ? values.join(",") : null;
}

export function FilterPanel({ query, assignees, quickViews }: Props) {
  const router = useRouter();
  const [text, setText] = useState(query.query);
  const [lastQuery, setLastQuery] = useState(query.query);

  // Re-sync the input when the URL changes underneath it (back button, or the
  // Clear link). React's documented adjust-state-during-render pattern, not
  // an effect - an effect here cascades renders.
  if (lastQuery !== query.query) {
    setLastQuery(query.query);
    setText(query.query);
  }

  const push = useCallback(
    (next: {
      status?: string | null;
      risk?: string | null;
      assignee?: string | null;
      q?: string | null;
    }) => {
      const params = new URLSearchParams();
      const merged = {
        // Status is always stated (comma-joined or the `all` sentinel), so a
        // risk or assignee change never snaps an all-statuses view back to
        // the landing default.
        status:
          next.status !== undefined
            ? next.status
            : (toParam(query.status) ?? ALL_STATUSES),
        risk: next.risk !== undefined ? next.risk : toParam(query.riskLevel),
        assignee: next.assignee !== undefined ? next.assignee : query.assignee,
        q: next.q !== undefined ? next.q : query.query || null,
      };
      for (const [key, value] of Object.entries(merged))
        if (value) params.set(key, value);
      const qs = params.toString();
      router.replace(qs ? `/queue?${qs}` : "/queue", { scroll: false });
    },
    [router, query.status, query.riskLevel, query.assignee, query.query],
  );

  useEffect(() => {
    if (text === query.query) return;
    const timer = setTimeout(() => push({ q: text || null }), 200);
    return () => clearTimeout(timer);
  }, [text, query.query, push]);

  const toggle = <T extends string>(
    values: readonly T[],
    value: T,
  ): string | null =>
    toParam(
      values.includes(value)
        ? values.filter((entry) => entry !== value)
        : [...values, value],
    );

  // Toggling the LAST status chip off writes the explicit "all" sentinel
  // rather than dropping the param: a bare /queue re-applies the open+in_review
  // landing default, which would snap the chip straight back on. parseQueueQuery
  // reads "all" as no status constraint.
  const toggleStatus = (option: CaseStatus): string =>
    toggle(query.status, option) ?? ALL_STATUSES;

  return (
    // Chrome (border, padding) belongs to the parent panel; this component is
    // just the facet grid, with the server's quick-view row slotted on top.
    <div className="grid grid-cols-[5.5rem_minmax(0,1fr)] items-center gap-x-[var(--space-200)] gap-y-[var(--space-100)]">
      {quickViews}

      <span className="notation text-content-secondary">Status</span>
      <div className="flex flex-wrap gap-[var(--space-50)]">
        {STATUS_OPTIONS.map((option) => (
          <FilterChip
            key={option}
            label={formatStatus(option)}
            active={query.status.includes(option)}
            onClick={() => push({ status: toggleStatus(option) })}
          />
        ))}
      </div>

      <span className="notation text-content-secondary">Risk</span>
      <div className="flex flex-wrap gap-[var(--space-50)]">
        {RISK_OPTIONS.map((option) => (
          <FilterChip
            key={option}
            label={formatRisk(option)}
            active={query.riskLevel.includes(option)}
            onClick={() => push({ risk: toggle(query.riskLevel, option) })}
          />
        ))}
      </div>

      <span className="notation text-content-secondary">Assignee</span>
      <div className="relative w-44">
        <select
          value={query.assignee ?? ""}
          onChange={(event) => push({ assignee: event.target.value || null })}
          aria-label="Filter by assignee"
          className="numeric h-[var(--size-base)] w-full appearance-none border border-[var(--separator-secondary)] bg-surface-primary pl-[var(--space-100)] pr-[var(--space-400)] text-[11px] text-content-primary"
        >
          <option value="">Any assignee</option>
          {assignees.map((id) => (
            <option key={id} value={id}>
              {id}
            </option>
          ))}
        </select>
        {/* Own caret: the native one is the only browser-default chrome in the app. */}
        <svg
          viewBox="0 0 10 6"
          aria-hidden="true"
          className="pointer-events-none absolute right-2.5 top-1/2 h-1.5 w-2.5 -translate-y-1/2 text-content-secondary"
        >
          <polyline
            points="1,1 5,5 9,1"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.4"
          />
        </svg>
      </div>

      <span className="notation text-content-secondary">Search</span>
      {/*
        No second clear control here: the quick-view row above carries the one
        "Clear" for the whole panel, gated on the URL actually differing from
        the landing default.
      */}
      <div role="search">
        <label className="sr-only" htmlFor="queue-q">
          Search by applicant name or case id
        </label>
        <input
          id="queue-q"
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder="Applicant name or case id"
          className="h-[var(--size-base)] w-80 border border-[var(--separator-secondary)] bg-surface-primary px-[var(--space-100)] text-[12px] text-content-primary placeholder:text-content-secondary"
        />
      </div>
    </div>
  );
}

function FilterChip({
  label,
  active,
  onClick,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={chipClass(active)}
    >
      {label}
    </button>
  );
}
