import type { Decision } from "@/contracts/types";
import { Badge } from "@/components/badge";
import { Field, FieldGrid } from "@/components/case/section";
import { actionTone, formatAction, formatRole, formatTimestamp } from "@/lib/display";

// seed/ODDITIES.md: decisions predating the mandatory-reason policy carry an
// empty reason. The row is real, so it is shown and marked rather than blanked.
const LEGACY_EMPTY_REASON = "no reason on record (pre-policy decision)";

export function PriorDecision({ decision }: { decision: Decision | null }) {
  if (decision === null) {
    return <p className="text-content-secondary">No decision has been recorded on this case.</p>;
  }

  const reason = decision.reason.trim();

  return (
    <div className="flex flex-col gap-[var(--space-150)] bg-surface-secondary p-[var(--space-150)]">
      <FieldGrid>
        <Field label="Latest decision">
          <Badge tone={actionTone(decision.action)}>{formatAction(decision.action)}</Badge>
        </Field>
        <Field label="Decided by">
          <span className="font-mono">{decision.decidedByUserId}</span>
          <span className="text-content-secondary"> · {formatRole(decision.decidedByRole)}</span>
        </Field>
        <Field label="Decided at">
          <span className="font-mono">{formatTimestamp(decision.createdAt)}</span>
        </Field>
      </FieldGrid>
      <Field label="Reason">
        {reason.length === 0 ? (
          <span className="text-content-secondary italic">{LEGACY_EMPTY_REASON}</span>
        ) : (
          reason
        )}
      </Field>
    </div>
  );
}
