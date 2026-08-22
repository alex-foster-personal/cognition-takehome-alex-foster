import type { Decision } from "@/contracts/types";
import type { User } from "@/lib/data";
import { DECISION_PAST_TENSE } from "@/app/case/_lib/labels";
import { formatDateTime, instantTitle } from "@/lib/display";

/**
 * Prior decision on record, as a full-width info-tint banner under the header
 * (reference parity): it is history, stated before the reviewer reaches the
 * form that may override it. Renders NOTHING when the case is undecided - an
 * empty banner would be noise on every open case.
 *
 * The decider's name is kept next to the id (directory lookup), per the KEEP
 * list.
 */
export interface PriorDecisionProps {
  decision: Decision | null;
  /** Directory, for putting a name next to the decider's id. */
  users: readonly User[];
}

export function PriorDecision({ decision, users }: PriorDecisionProps) {
  if (decision === null) return null;

  const reason = decision.reason.trim();
  const decider =
    users.find((user) => user.id === decision.decidedByUserId) ?? null;

  return (
    <section className="border border-[var(--separator-secondary)] border-l-2 border-l-info-base bg-info-tint p-[var(--space-200)]">
      <p className="notation text-content-secondary">
        Prior decision on record
      </p>
      <p className="mt-[var(--space-50)]">
        <span className="font-semibold uppercase tracking-[0.06em]">
          {DECISION_PAST_TENSE[decision.action]}
        </span>{" "}
        by {decider === null ? null : <>{decider.name} </>}
        <span className="font-mono">{decision.decidedByUserId}</span> (
        {decision.decidedByRole}) on{" "}
        <span title={instantTitle(decision.createdAt)}>
          {formatDateTime(decision.createdAt)}
        </span>
      </p>
      {/*
        seed/ODDITIES.md: decisions predating the mandatory-reason policy carry
        reason: "". A mandatory-field rule adopted mid-flight never
        retroactively fixes the rows written before it, and saying so on screen
        is more honest than an empty line.
      */}
      {reason.length > 0 ? (
        <p className="mt-[var(--space-50)] max-w-3xl break-words text-content-secondary">
          {reason}
        </p>
      ) : (
        <p className="mt-[var(--space-50)] max-w-3xl italic text-content-secondary">
          No reason on record. This decision predates the mandatory-rationale
          rule; the rule governs new decisions and does not rewrite history.
        </p>
      )}
    </section>
  );
}
