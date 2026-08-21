import type { Decision } from "@/contracts/types";
import type { User } from "@/lib/data";
import { Badge } from "@/components/badge";
import { actionTone, formatAction, formatRole, formatTimestamp } from "@/lib/display";

// seed/ODDITIES.md: decisions predating the mandatory-reason policy carry an
// empty reason. The row is real, so it is shown and marked rather than blanked.
const LEGACY_EMPTY_REASON = "no reason on record (pre-policy decision)";

export interface PriorDecisionProps {
  decision: Decision | null;
  /** Directory, for putting a name next to the decider's id. */
  users: readonly User[];
}

/**
 * The standing decision, stated above the form rather than inside it: it is
 * what the next reviewer is about to override, and it decides whether they may.
 */
export function PriorDecision({ decision, users }: PriorDecisionProps) {
  if (decision === null) {
    return (
      <p className="text-content-secondary">
        No decision has been recorded on this case. The next one stands on its own.
      </p>
    );
  }

  const reason = decision.reason.trim();
  const decider = users.find((user) => user.id === decision.decidedByUserId) ?? null;

  return (
    <div className="flex flex-col gap-[var(--space-75)]">
      <p className="flex flex-wrap items-center gap-[var(--space-100)]">
        <Badge tone={actionTone(decision.action)}>{formatAction(decision.action)}</Badge>
        <span>
          by {decider === null ? null : `${decider.name} · `}
          <span className="font-mono">{decision.decidedByUserId}</span>
          <span className="text-content-secondary"> · {formatRole(decision.decidedByRole)}</span>
          <span className="text-content-secondary"> on </span>
          <span className="font-mono">{formatTimestamp(decision.createdAt)}</span>
        </span>
      </p>
      <p className="break-words">
        {reason.length === 0 ? (
          <span className="text-content-secondary italic">{LEGACY_EMPTY_REASON}</span>
        ) : (
          reason
        )}
      </p>
    </div>
  );
}
