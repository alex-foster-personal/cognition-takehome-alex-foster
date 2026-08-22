// lib/display.ts
// Shared presentation helpers. FROZEN after S1: every lane formats domain
// values through this module so the queue, the case view, and the audit log
// cannot disagree about what "in_review" or a timestamp looks like.
//
// Timestamps: seed/ODDITIES.md carries ISO 8601 values with arbitrary UTC
// offsets (`+05:45`, `+14:00`, `-12:00`). Formatting normalises to UTC and
// says so, rather than rendering in the viewer's local zone - the server and
// the client must agree or React hydration mismatches, and a compliance log
// that silently shifts times is worse than one that is explicit.

import type {
  AuditEvent,
  CaseStatus,
  DecisionAction,
  KycCase,
  RiskLevel,
  Role,
} from "@/contracts/types";

/** Semantic tone shared by badges and whole-row grid tints. */
export type Tone = "positive" | "negative" | "warning" | "info" | "neutral";

const STATUS_LABELS: Record<CaseStatus, string> = {
  open: "Open",
  in_review: "In review",
  approved: "Approved",
  rejected: "Rejected",
  escalated: "Escalated",
};

const STATUS_TONES: Record<CaseStatus, Tone> = {
  open: "neutral",
  in_review: "info",
  approved: "positive",
  rejected: "negative",
  escalated: "warning",
};

const RISK_LABELS: Record<RiskLevel, string> = {
  low: "Low",
  medium: "Medium",
  high: "High",
};

// Low risk is unremarkable, not good news: it renders in the muted neutral
// grey, matching the reference. Green is reserved for approvals.
const RISK_TONES: Record<RiskLevel, Tone> = {
  low: "neutral",
  medium: "warning",
  high: "negative",
};

const ACTION_LABELS: Record<DecisionAction, string> = {
  approve: "Approve",
  reject: "Reject",
  escalate: "Escalate",
};

const ACTION_TONES: Record<DecisionAction, Tone> = {
  approve: "positive",
  reject: "negative",
  escalate: "warning",
};

const ROLE_LABELS: Record<Role, string> = {
  analyst: "Analyst",
  supervisor: "Supervisor",
  admin: "Admin",
};

const EVENT_TYPE_LABELS: Record<AuditEvent["eventType"], string> = {
  case_viewed: "Case viewed",
  decision_made: "Decision made",
  case_assigned: "Case assigned",
  role_switched: "Role switched",
};

export function formatStatus(status: CaseStatus): string {
  return STATUS_LABELS[status];
}

export function statusTone(status: CaseStatus): Tone {
  return STATUS_TONES[status];
}

export function formatRisk(riskLevel: RiskLevel): string {
  return RISK_LABELS[riskLevel];
}

export function riskTone(riskLevel: RiskLevel): Tone {
  return RISK_TONES[riskLevel];
}

export function formatAction(action: DecisionAction): string {
  return ACTION_LABELS[action];
}

export function actionTone(action: DecisionAction): Tone {
  return ACTION_TONES[action];
}

export function formatRole(role: Role): string {
  return ROLE_LABELS[role];
}

export function formatEventType(eventType: AuditEvent["eventType"]): string {
  return EVENT_TYPE_LABELS[eventType];
}

/** `2026-03-22 02:15 UTC`. Returns the raw input when it is not parseable. */
export function formatTimestamp(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  const [date, time] = parsed.toISOString().split("T");
  return `${date} ${time.slice(0, 5)} UTC`;
}

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

/**
 * `21 Aug 2026`. Fixed UTC rendering, identical on server and client, so no
 * hydration drift and no locale surprise between an analyst and a supervisor.
 * The named month is deliberate: a numeric-only date is ambiguous to a
 * first-time international viewer. Returns the raw input when unparseable.
 */
export function formatDate(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return `${parsed.getUTCDate()} ${MONTHS[parsed.getUTCMonth()]} ${parsed.getUTCFullYear()}`;
}

/** `21 Aug 2026, 14:32 UTC`. The zone stays visible wherever time matters. */
export function formatDateTime(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return `${formatDate(iso)}, ${parsed.toISOString().slice(11, 16)} UTC`;
}

/**
 * Exact instant for a `title` attribute on a rendered date, in readable form:
 * `21 Aug 2026 at 14:32:08 UTC`. formatDate and formatDateTime are both lossy
 * on purpose (a queue row has no room for seconds) - the title is where the
 * exact instant lives, one hover away. Raw ISO stays in logs, not hovers.
 */
export function instantTitle(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return `${formatDate(iso)} at ${parsed.toISOString().slice(11, 19)} UTC`;
}

/**
 * Coarse relative age for activity timelines: "just now", "35m ago",
 * "6h ago", "12d ago". Deliberately lossy - the exact instant lives in the
 * adjacent absolute timestamp and its `title`, per the instantTitle
 * convention. `now` is injected so callers control the clock.
 */
export function formatRelative(iso: string, now: Date = new Date()): string {
  const ms = Math.max(0, now.getTime() - new Date(iso).getTime());
  const minutes = Math.floor(ms / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

const MS_PER_DAY = 86_400_000;

/** Whole days between an ISO timestamp and now, floored at zero. */
export function ageInDays(iso: string, now: Date = new Date()): number {
  return Math.max(
    0,
    Math.floor((now.getTime() - new Date(iso).getTime()) / MS_PER_DAY),
  );
}

/** `12d`. Compact age for the queue's age column. */
export function formatAge(iso: string, now: Date = new Date()): string {
  return `${ageInDays(iso, now)}d`;
}

/**
 * Fixed "en-US" grouping (thousands commas), not `toLocaleString()` with no
 * locale argument - the same reasoning as formatDate's fixed UTC rendering:
 * identical output on server and client regardless of either one's locale.
 */
const COUNT_FORMAT = new Intl.NumberFormat("en-US");
export function formatCount(value: number): string {
  return COUNT_FORMAT.format(value);
}

/** `unassigned` rather than an empty cell, so a null reads as deliberate. */
export function formatAssignee(assignedTo: string | null): string {
  return assignedTo ?? "Unassigned";
}

/**
 * A case is stale when its SLA has elapsed and it is still in flight.
 * `now` is injected so callers control the clock (tests, server rendering).
 */
export function isStale(
  kycCase: Pick<KycCase, "status" | "slaDueAt">,
  now: Date,
): boolean {
  if (kycCase.status !== "open" && kycCase.status !== "in_review") return false;
  const due = new Date(kycCase.slaDueAt);
  if (Number.isNaN(due.getTime())) return false;
  return now.getTime() > due.getTime();
}

/* ---------------------------------------------------------------------------
 * Hover explanations, ported from the reference build. A badge names a state;
 * the title says what the state means for the person working the queue. Kept
 * factual: the risk explanations say where the rating would come from in
 * production because pretending it was derived here would be the
 * invented-data failure the whole build avoids.
 * ------------------------------------------------------------------------ */

/**
 * The review SLA window, stated once. The seed sets every case's slaDueAt to
 * createdAt + 3 days; this constant exists so the UI can SAY that instead of
 * leaving "SLA" as jargon. If the seed's window ever changes, this line is
 * the second edit.
 */
export const SLA_DAYS = 3;

/** One sentence, reused verbatim wherever "Overdue" appears on screen. */
export const SLA_EXPLANATION = `Overdue: reviews not completed by the SLA due date, ${SLA_DAYS} days after opening.`;

export const STATUS_EXPLANATION: Record<CaseStatus, string> = {
  open: "Open: in the queue awaiting review; no analyst has started work.",
  in_review: "In review: an analyst is actively working this case.",
  approved: "Approved: decision recorded with a rationale; the case is closed.",
  rejected: "Rejected: decision recorded with a rationale; the case is closed.",
  escalated: "Escalated: referred up for a supervisor or admin decision.",
};

const RISK_BASIS =
  "Rating is seeded in this environment; in production it derives from screening and the client's account footprint.";

export const RISK_EXPLANATION: Record<RiskLevel, string> = {
  low: `Low risk: standard due diligence applies. ${RISK_BASIS}`,
  medium: `Medium risk: heightened review before a decision. ${RISK_BASIS}`,
  high: `High risk: enhanced due diligence; live high-risk rows are tinted in the queue. ${RISK_BASIS}`,
};

/** Hover copy for role badges. One sentence per role, reused verbatim. */
export const ROLE_EXPLANATION: Record<Role, string> = {
  analyst:
    "Analyst: works cases and records first decisions; cannot override or assign.",
  supervisor:
    "Supervisor: everything an analyst can, plus overriding analyst decisions, assigning cases, and reading the global audit log.",
  admin:
    "Admin: full access, including overriding supervisor decisions. Enforced server-side, not by hiding buttons.",
};

/** Hover copy for event-type labels wherever the audit trail renders them. */
export const EVENT_TYPE_EXPLANATION: Record<AuditEvent["eventType"], string> = {
  case_viewed:
    "A user opened this case file. Recorded because access to a KYC file is itself auditable.",
  decision_made:
    "A decision (approve, reject or escalate) was recorded with its mandatory rationale. A later decision on the same case is an override, not an edit.",
  case_assigned:
    "The case was assigned or reassigned by a supervisor or admin.",
  role_switched:
    "The demo role switcher changed the acting identity. A demo control, recorded honestly.",
};
