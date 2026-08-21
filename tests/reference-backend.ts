// tests/reference-backend.ts
// In-memory reference implementation of contracts/harness.ts's KycBackend.
// Exists so the P2b acceptance suite is green tonight without depending on
// P2a (real Drizzle/SQLite layer) or P3 (server actions). Honest
// implementation: real role-rank checks, real reason validation, real
// append-only audit log (no update/delete method exists on the returned
// object at all - see tests/acceptance/audit.test.ts criterion 5). P3
// registers the real backend in contracts/harness-resolver.ts and this
// suite must pass unchanged against it (BUILD-PLAN.md section 5-P2b).

import type {
  Applicant,
  AuditEvent,
  CaseFilters,
  CaseStatus,
  Decision,
  DecisionAction,
  KycCase,
  Role,
} from "../contracts/types";
import type { DecideCaseInput, KycBackend } from "../contracts/harness";

// Higher rank overrides lower rank's most recent decision; a role cannot
// override a decision made by an equal-or-higher rank. Matches CONTRACT.md
// criteria 2 (analyst blocked by supervisor) and 3 (supervisor overrides
// analyst), generalized to admin so criterion 7's broader "role the action
// does not permit" statement has a third data point beyond the two pairs
// CONTRACT.md names explicitly.
const ROLE_RANK: Record<Role, number> = { analyst: 1, supervisor: 2, admin: 3 };

const STATUS_CYCLE: CaseStatus[] = ["open", "in_review", "approved", "rejected", "escalated"];
const RISK_CYCLE = ["low", "medium", "high"] as const;
const ASSIGNEE_CYCLE: (string | null)[] = ["analyst-1", "analyst-2", "supervisor-1", null];

let idCounter = 0;
function nextId(prefix: string): string {
  idCounter += 1;
  return `${prefix}-${idCounter.toString().padStart(6, "0")}`;
}

function isoAt(dayOffset: number): string {
  const base = Date.UTC(2026, 6, 1, 9, 0, 0); // 2026-07-01T09:00:00Z
  return new Date(base + dayOffset * 86_400_000).toISOString();
}

export function createReferenceBackend(): KycBackend {
  const applicants = new Map<string, Applicant>();
  const cases = new Map<string, KycCase>();
  const caseOrder: string[] = [];
  const decisionsByCase = new Map<string, Decision[]>();
  const auditEvents: AuditEvent[] = [];

  function addApplicant(fullName: string, nationality: string): Applicant {
    const applicant: Applicant = {
      id: nextId("app"),
      fullName,
      dateOfBirth: "1990-01-01",
      nationality,
      email: `${fullName.toLowerCase().replace(/[^a-z]+/g, ".")}@example.com`,
    };
    applicants.set(applicant.id, applicant);
    return applicant;
  }

  function addCase(overrides: Partial<KycCase> & { applicantId: string }): KycCase {
    const id = overrides.id ?? nextId("case");
    const kycCase: KycCase = {
      id,
      applicantId: overrides.applicantId,
      status: overrides.status ?? "open",
      riskLevel: overrides.riskLevel ?? "low",
      assignedTo: overrides.assignedTo ?? null,
      documentCount: overrides.documentCount ?? 2,
      createdAt: overrides.createdAt ?? isoAt(0),
      updatedAt: overrides.updatedAt ?? overrides.createdAt ?? isoAt(0),
      slaDueAt: overrides.slaDueAt ?? isoAt(3),
    };
    cases.set(id, kycCase);
    caseOrder.push(id);
    return kycCase;
  }

  function recordDecision(caseId: string, decision: Decision): void {
    const history = decisionsByCase.get(caseId) ?? [];
    history.push(decision);
    decisionsByCase.set(caseId, history);
  }

  function recordAudit(event: AuditEvent): void {
    auditEvents.push(event);
  }

  function seedDecisionHistory(
    kycCase: KycCase,
    action: DecisionAction,
    role: Role,
    userId: string,
    reason: string,
    createdAt: string,
  ): void {
    const decision: Decision = {
      id: nextId("dec"),
      caseId: kycCase.id,
      action,
      reason,
      decidedByUserId: userId,
      decidedByRole: role,
      createdAt,
    };
    recordDecision(kycCase.id, decision);
    recordAudit({
      id: nextId("audit"),
      caseId: kycCase.id,
      actorUserId: userId,
      actorRole: role,
      eventType: "decision_made",
      detail: `${action} with reason: ${reason}`,
      createdAt,
    });
  }

  // --- Fixed cases the acceptance tests reference by id --------------------

  const freshApplicant = addApplicant("Reference Freshcase", "GB");
  addCase({ id: "case-fresh-open", applicantId: freshApplicant.id, status: "open", riskLevel: "low" });

  const supervisorApplicant = addApplicant("Reference Supervised", "US");
  const supervisorCase = addCase({
    id: "case-supervisor-decided",
    applicantId: supervisorApplicant.id,
    status: "escalated",
    riskLevel: "high",
  });
  seedDecisionHistory(supervisorCase, "escalate", "supervisor", "supervisor-1", "needs a second look", isoAt(1));

  const analystApplicant = addApplicant("Reference Analyzed", "US");
  const analystCase = addCase({
    id: "case-analyst-decided",
    applicantId: analystApplicant.id,
    status: "in_review",
    riskLevel: "medium",
  });
  seedDecisionHistory(analystCase, "escalate", "analyst", "analyst-1", "flagged for supervisor review", isoAt(1));

  const adminApplicant = addApplicant("Reference Adminned", "US");
  const adminCase = addCase({
    id: "case-admin-decided",
    applicantId: adminApplicant.id,
    status: "escalated",
    riskLevel: "high",
  });
  seedDecisionHistory(adminCase, "escalate", "admin", "admin-1", "policy exception review", isoAt(1));

  const approvedApplicant = addApplicant("Reference Approved", "GB");
  addCase({ id: "case-approved-1", applicantId: approvedApplicant.id, status: "approved", riskLevel: "low" });

  const queryApplicant = addApplicant("Unique Testperson", "GB");
  addCase({
    id: "case-query-target",
    applicantId: queryApplicant.id,
    status: "open",
    riskLevel: "high",
    assignedTo: "analyst-1",
  });

  // --- Bulk fill to exactly 1,200 total kyc_cases rows ----------------------
  // Deterministic (no Math.random): status, risk, and assignee cycle by
  // index so the suite is reproducible run to run.
  while (cases.size < 1200) {
    const i = cases.size;
    const applicant = addApplicant(`Bulk Applicant ${i}`, "GB");
    addCase({
      applicantId: applicant.id,
      status: STATUS_CYCLE[i % STATUS_CYCLE.length],
      riskLevel: RISK_CYCLE[i % RISK_CYCLE.length],
      assignedTo: ASSIGNEE_CYCLE[i % ASSIGNEE_CYCLE.length],
      documentCount: (i % 5) + 1,
      createdAt: isoAt(i % 60),
      slaDueAt: isoAt((i % 60) + 3),
    });
  }

  // --- KycBackend implementation --------------------------------------------

  async function listCases(filters: CaseFilters): Promise<KycCase[]> {
    const query = filters.query?.trim().toLowerCase();
    return caseOrder
      .map((id) => cases.get(id)!)
      .filter((c) => {
        if (filters.status && !filters.status.includes(c.status)) return false;
        if (filters.riskLevel && !filters.riskLevel.includes(c.riskLevel)) return false;
        if (filters.assignedTo && c.assignedTo !== filters.assignedTo) return false;
        if (query) {
          const applicant = applicants.get(c.applicantId);
          const matchesName = applicant?.fullName.toLowerCase().includes(query) ?? false;
          const matchesId = c.id.toLowerCase().includes(query);
          if (!matchesName && !matchesId) return false;
        }
        return true;
      });
  }

  async function getCase(caseId: string): Promise<KycCase | null> {
    return cases.get(caseId) ?? null;
  }

  async function decideCase(input: DecideCaseInput): Promise<Decision> {
    const { caseId, action, reason, actingUserId, actingRole } = input;

    if (!reason || reason.trim() === "") {
      throw new Error("decideCase: reason is required and must be non-empty");
    }

    const kycCase = cases.get(caseId);
    if (!kycCase) {
      throw new Error(`decideCase: unknown case id "${caseId}"`);
    }

    const history = decisionsByCase.get(caseId) ?? [];
    const mostRecent = history[history.length - 1];
    if (mostRecent && ROLE_RANK[mostRecent.decidedByRole] > ROLE_RANK[actingRole]) {
      throw new Error(
        `decideCase: ${actingRole} cannot override a decision made by ${mostRecent.decidedByRole}`,
      );
    }

    const createdAt = new Date().toISOString();
    const decision: Decision = {
      id: nextId("dec"),
      caseId,
      action,
      reason,
      decidedByUserId: actingUserId,
      decidedByRole: actingRole,
      createdAt,
    };
    recordDecision(caseId, decision);

    kycCase.status = action === "approve" ? "approved" : action === "reject" ? "rejected" : "escalated";
    kycCase.updatedAt = createdAt;

    recordAudit({
      id: nextId("audit"),
      caseId,
      actorUserId: actingUserId,
      actorRole: actingRole,
      eventType: "decision_made",
      detail: `${action} with reason: ${reason}`,
      createdAt,
    });

    return decision;
  }

  async function listAuditEvents(filters?: { caseId?: string; actorUserId?: string }): Promise<AuditEvent[]> {
    let rows = filters?.caseId ? auditEvents.filter((e) => e.caseId === filters.caseId) : [...auditEvents];
    if (filters?.actorUserId) rows = rows.filter((e) => e.actorUserId === filters.actorUserId);
    return rows.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }

  // No attemptRawAuditMutation() on purpose: this in-memory backend has no
  // raw DB to attack, so the capability-conditional criterion-5 test in
  // tests/acceptance/audit.test.ts skips itself against this backend and
  // activates automatically once a SQLite-backed backend registers one.

  return { listCases, getCase, decideCase, listAuditEvents };
}
