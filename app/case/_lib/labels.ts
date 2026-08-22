// Case-lane labels ported from the reference build. lib/display.ts is frozen
// (its formatEventType is present-tense, shared with the audit grid), so the
// case timeline's user-facing record labels live here per the lane-helper rule.

import type { AuditEvent, DecisionAction } from "@/contracts/types";

/**
 * Past tense, stated rather than derived. `${action}d` is correct for approve
 * and escalate and produces "rejectd" - a table is cheaper than clever
 * concatenation.
 */
export const DECISION_PAST_TENSE: Record<DecisionAction, string> = {
  approve: "approved",
  reject: "rejected",
  escalate: "escalated",
};

/** Parallel past-tense activity labels - the user-facing record, not the event type. */
export const EVENT_TYPE_LABEL: Record<AuditEvent["eventType"], string> = {
  case_viewed: "Viewed case",
  decision_made: "Recorded decision",
  case_assigned: "Assigned case",
  role_switched: "Changed role",
};
