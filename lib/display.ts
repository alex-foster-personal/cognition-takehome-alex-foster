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

const RISK_TONES: Record<RiskLevel, Tone> = {
  low: "positive",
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

/** `2026-03-22`. Date-only values carry no offset and are not shifted. */
export function formatDate(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return parsed.toISOString().slice(0, 10);
}

/** `unassigned` rather than an empty cell, so a null reads as deliberate. */
export function formatAssignee(assignedTo: string | null): string {
  return assignedTo ?? "Unassigned";
}

/**
 * A case is stale when its SLA has elapsed and it is still in flight.
 * `now` is injected so callers control the clock (tests, server rendering).
 */
export function isStale(kycCase: Pick<KycCase, "status" | "slaDueAt">, now: Date): boolean {
  if (kycCase.status !== "open" && kycCase.status !== "in_review") return false;
  const due = new Date(kycCase.slaDueAt);
  if (Number.isNaN(due.getTime())) return false;
  return now.getTime() > due.getTime();
}
