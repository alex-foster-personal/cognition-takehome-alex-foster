import type { KycCase } from "@/contracts/types";
import { isStale } from "@/lib/display";

// One time column instead of three. Created/Updated/SLA due as absolute
// stamps answered "when" three times and "is this late" never; the queue is
// worked by urgency, so the grid states the posture in words and keeps the
// exact instants for the case view.
//
// `lib/display` is frozen and formats absolute stamps only, so the relative
// arithmetic lives here, in the lane that needs it.

export type AgeUrgency = "overdue" | "due" | "settled";

export interface Age {
  urgency: AgeUrgency;
  /** `Overdue 152d`, `Due in 3d`, `Updated 12d ago`. */
  label: string;
  /** The absolute instant the label is derived from, for the cell tooltip. */
  iso: string;
}

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

/** `152d`, `7h`, `41m` - the largest whole unit, so a cell stays one glance. */
function elapsed(ms: number): string {
  const absolute = Math.abs(ms);
  if (absolute >= DAY) return `${Math.floor(absolute / DAY)}d`;
  if (absolute >= HOUR) return `${Math.floor(absolute / HOUR)}h`;
  return `${Math.max(Math.floor(absolute / 60_000), 1)}m`;
}

export function caseAge(kycCase: KycCase, now: Date): Age {
  const live = kycCase.status === "open" || kycCase.status === "in_review";

  if (!live) {
    const updated = new Date(kycCase.updatedAt).getTime();
    return {
      urgency: "settled",
      label: Number.isNaN(updated)
        ? "Updated"
        : `Updated ${elapsed(now.getTime() - updated)} ago`,
      iso: kycCase.updatedAt,
    };
  }

  const due = new Date(kycCase.slaDueAt).getTime();
  if (Number.isNaN(due)) return { urgency: "due", label: "No SLA", iso: kycCase.slaDueAt };

  const remaining = due - now.getTime();
  return {
    urgency: isStale(kycCase, now) ? "overdue" : "due",
    label:
      remaining < 0 ? `Overdue ${elapsed(remaining)}` : `Due in ${elapsed(remaining)}`,
    iso: kycCase.slaDueAt,
  };
}
