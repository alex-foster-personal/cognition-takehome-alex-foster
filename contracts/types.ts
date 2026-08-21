// contracts/types.ts
// Shared type contract for the KYC review queue. Frozen after P1 iteration 1
// (see BUILD-PLAN.md section 4). All phases import from here - no duplicate
// shape definitions in app code, fixtures, or the db schema.

export type Role = "analyst" | "supervisor" | "admin";

export type CaseStatus =
  | "open"
  | "in_review"
  | "approved"
  | "rejected"
  | "escalated";

export type RiskLevel = "low" | "medium" | "high";

export type DecisionAction = "approve" | "reject" | "escalate";

export interface Applicant {
  id: string;
  fullName: string;
  dateOfBirth: string; // ISO 8601 date, e.g. "1990-04-12"
  nationality: string; // ISO 3166-1 alpha-2, e.g. "GB"
  email: string;
}

export interface KycCase {
  id: string;
  applicantId: string;
  status: CaseStatus;
  riskLevel: RiskLevel;
  assignedTo: string | null; // user id of the analyst/supervisor assigned, or null if unassigned
  documentCount: number; // metadata only, no real files (see BUILD-PLAN.md section 1)
  createdAt: string; // ISO 8601 datetime
  updatedAt: string; // ISO 8601 datetime
  slaDueAt: string; // ISO 8601 datetime; a case is "stale" if now > slaDueAt and status is still open/in_review
}

export interface Decision {
  id: string;
  caseId: string;
  action: DecisionAction;
  reason: string; // mandatory, non-empty (see CONTRACT.md acceptance criteria)
  decidedByUserId: string;
  decidedByRole: Role;
  createdAt: string; // ISO 8601 datetime
}

export interface AuditEvent {
  id: string;
  caseId: string;
  actorUserId: string;
  actorRole: Role;
  eventType: "case_viewed" | "decision_made" | "case_assigned" | "role_switched";
  detail: string; // human-readable summary, e.g. "approved with reason: ..."
  createdAt: string; // ISO 8601 datetime; audit_events is append-only, ordered by this field
}

export interface CaseFilters {
  status?: CaseStatus[];
  riskLevel?: RiskLevel[];
  assignedTo?: string;
  query?: string; // matches applicant name or case id
}
