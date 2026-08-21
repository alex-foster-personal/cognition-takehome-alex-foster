// lib/data.ts
// THE FROZEN DATA SEAM. Every page and server action in every lane reads and
// writes through the functions below and imports nothing from the database
// directly. S1 implements them against a 40-row in-memory fixture; S2a
// replaces the BODIES with SQLite queries and changes no signature.
//
// Division of responsibility (contracts/ui.contract.md):
//   - the seam owns transactionality, action-to-status consistency, id and
//     timestamp generation, and the audit append;
//   - the caller owns role-rank policy (contracts/CONTRACT.md criteria 2, 3,
//     7) and revalidatePath. That is why WriteErrorCode has no role member:
//     an unauthorised call must be rejected before it reaches this seam.
//
// Ownership: S2a owns this file after S1 merges.

import type {
  Applicant,
  AuditEvent,
  CaseFilters,
  CaseStatus,
  Decision,
  DecisionAction,
  KycCase,
  RiskLevel,
  Role,
} from "@/contracts/types";

// ---------------------------------------------------------------------------
// Shared shapes
// ---------------------------------------------------------------------------

export interface User {
  id: string;
  name: string;
  role: Role;
  email: string;
}

export type CaseSortField = "createdAt" | "updatedAt" | "slaDueAt" | "riskLevel" | "status" | "id";

export interface CaseSort {
  field: CaseSortField;
  direction: "asc" | "desc";
}

export interface ApplicantContext {
  applicant: Applicant | null;
  /** Every case linked to the applicant, newest first. See ODDITIES: one
   * applicant has 40 of them, so this is a list, never a singular. */
  cases: KycCase[];
}

export interface AuditFilters {
  caseId?: string;
  actorUserId?: string;
}

// ---------------------------------------------------------------------------
// Write seam
// ---------------------------------------------------------------------------

export interface DecisionWrite {
  caseId: string;
  action: DecisionAction;
  /** Trimmed and non-empty; the seam rejects anything else. */
  reason: string;
  /** Server-derived. Never accepted from a form field. */
  actorUserId: string;
  /** Server-derived. Never accepted from a form field. */
  actorRole: Role;
  /** Human-readable summary written to the single audit row. */
  auditDetail: string;
  /**
   * Optimistic concurrency. The id of the decision the caller believed was
   * latest when it rendered, or null if it believed there was none. The seam
   * re-reads the latest decision inside the transaction and rejects a stale
   * value rather than silently overwriting a concurrent supervisor override.
   */
  expectedPriorDecisionId: string | null;
}

export interface AssignmentWrite {
  caseId: string;
  assignedTo: string | null;
  actorUserId: string;
  actorRole: Role;
  auditDetail: string;
}

export type WriteErrorCode =
  | "case_not_found"
  | "empty_reason"
  | "stale_prior_decision"
  | "unknown_assignee";

export class WriteError extends Error {
  readonly code: WriteErrorCode;

  constructor(code: WriteErrorCode, message: string) {
    super(message);
    this.name = "WriteError";
    this.code = code;
  }
}

/** Action-to-status mapping is owned by the seam, not by call sites. */
const ACTION_TO_STATUS: Record<DecisionAction, CaseStatus> = {
  approve: "approved",
  reject: "rejected",
  escalate: "escalated",
};

// ---------------------------------------------------------------------------
// Fixture (S1 only)
// ---------------------------------------------------------------------------
// 40 cases, deterministic, no RNG. Includes the six acceptance anchor ids and
// a deliberate sample of seed/ODDITIES.md hazards: non-Latin and RTL names, a
// duplicate-applicant pair with conflicting DOBs, one applicant with several
// cases, stale in_review cases past their SLA, non-`Z` UTC offsets, a legacy
// decision with an empty reason, and a superseded analyst decision.

const FIXTURE_NOW = "2026-08-19T12:00:00.000Z";

const fixtureUsers: User[] = [
  { id: "analyst-1", name: "R. Adeyemi", role: "analyst", email: "r.adeyemi@meridian.example" },
  { id: "analyst-2", name: "P. Lindqvist", role: "analyst", email: "p.lindqvist@meridian.example" },
  { id: "supervisor-1", name: "K. Duarte", role: "supervisor", email: "k.duarte@meridian.example" },
  { id: "admin-1", name: "S. Whitfield", role: "admin", email: "s.whitfield@meridian.example" },
];

const APPLICANT_NAMES: readonly string[] = [
  "Ingrid Testperson",
  "محمد الفهد",
  "דוד בן־יהודה",
  "陈静",
  "田中さくら",
  "김민준",
  "Дмитрий Волков",
  "Παναγιώτης Δημητρίου",
  "अनिका शर्मा",
  "สมชาย ใจดี",
  "Nguyễn Thị Hương",
  "Chidinma Okafor",
  "Miguel Delgado",
  "Chiara Kovac",
  "Adrian Nwosu",
  "David Berg",
  "Elena Marchetti",
  "Tomas Ruzicka",
  "Aisha Rahman",
  "Johan Van Dijk",
];

const NATIONALITIES: readonly string[] = ["GB", "AE", "IL", "CN", "JP", "KR", "RU", "GR", "IN", "TH"];

// Offsets copied from ODDITIES: Nepal, Kiribati, AoE, Newfoundland, UTC.
const TZ_SUFFIXES: readonly string[] = ["Z", "+05:45", "+14:00", "-12:00", "-03:30"];

const STATUS_CYCLE: readonly CaseStatus[] = [
  "open",
  "in_review",
  "in_review",
  "approved",
  "rejected",
  "escalated",
];

const RISK_CYCLE: readonly RiskLevel[] = ["low", "medium", "high"];

function pad(value: number, width: number): string {
  return String(value).padStart(width, "0");
}

function iso(dayOffsetFromNow: number, hour: number, suffix: string): string {
  const base = new Date(FIXTURE_NOW);
  base.setUTCDate(base.getUTCDate() + dayOffsetFromNow);
  base.setUTCHours(hour, 0, 0, 0);
  const stem = base.toISOString().slice(0, 19);
  return suffix === "Z" ? `${stem}.000Z` : `${stem}.000${suffix}`;
}

interface FixtureState {
  users: User[];
  applicants: Applicant[];
  cases: KycCase[];
  decisions: Decision[];
  auditEvents: AuditEvent[];
}

function buildFixture(): FixtureState {
  const applicants: Applicant[] = APPLICANT_NAMES.map((fullName, index) => ({
    id: `app-${pad(index + 1, 4)}`,
    fullName,
    dateOfBirth: `19${70 + (index % 25)}-0${(index % 9) + 1}-${pad((index % 27) + 1, 2)}`,
    nationality: NATIONALITIES[index % NATIONALITIES.length],
    email: `applicant${index + 1}@example.test`,
  }));

  // Duplicate-applicant hazard: same name, DOB one day apart (ODDITIES row 2).
  applicants.push({
    id: "app-0021",
    fullName: "David Berg",
    // One day after app-0016's generated 1985-07-16, which is the hazard.
    dateOfBirth: "1985-07-17",
    nationality: "DE",
    email: "d.berg.2@example.test",
  });

  const cases: KycCase[] = [];
  const decisions: Decision[] = [];
  const auditEvents: AuditEvent[] = [];

  function addCase(kycCase: KycCase): void {
    cases.push(kycCase);
  }

  function addDecision(decision: Decision): void {
    decisions.push(decision);
  }

  function addAudit(event: AuditEvent): void {
    auditEvents.push(event);
  }

  // --- the six acceptance anchors -----------------------------------------

  addCase({
    id: "case-fresh-open",
    applicantId: "app-0002",
    status: "open",
    riskLevel: "medium",
    assignedTo: null,
    documentCount: 3,
    createdAt: iso(-6, 9, "Z"),
    updatedAt: iso(-6, 9, "Z"),
    slaDueAt: iso(-3, 9, "Z"),
  });

  addCase({
    id: "case-supervisor-decided",
    applicantId: "app-0003",
    status: "rejected",
    riskLevel: "high",
    assignedTo: "supervisor-1",
    documentCount: 5,
    createdAt: iso(-30, 8, "Z"),
    updatedAt: iso(-9, 14, "Z"),
    slaDueAt: iso(-27, 8, "Z"),
  });
  addDecision({
    id: "dec-fixture-0001",
    caseId: "case-supervisor-decided",
    action: "reject",
    reason: "Sanctions exposure confirmed on secondary review.",
    decidedByUserId: "supervisor-1",
    decidedByRole: "supervisor",
    createdAt: iso(-9, 14, "Z"),
  });
  // Frozen sentinel (R24/AC6): the exact phrase "needs a second look" must be
  // reachable through listAuditEvents({ caseId: "case-supervisor-decided" }).
  addAudit({
    id: "aud-fixture-0001a",
    caseId: "case-supervisor-decided",
    actorUserId: "analyst-1",
    actorRole: "analyst",
    eventType: "case_assigned",
    detail: "reassigned to supervisor-1: high-risk exposure, needs a second look",
    createdAt: iso(-11, 9, "Z"),
  });
  addAudit({
    id: "aud-fixture-0001",
    caseId: "case-supervisor-decided",
    actorUserId: "supervisor-1",
    actorRole: "supervisor",
    eventType: "decision_made",
    detail: "rejected with reason: Sanctions exposure confirmed on secondary review.",
    createdAt: iso(-9, 14, "Z"),
  });

  addCase({
    id: "case-analyst-decided",
    applicantId: "app-0004",
    status: "approved",
    riskLevel: "low",
    assignedTo: "analyst-1",
    documentCount: 2,
    createdAt: iso(-21, 10, "Z"),
    updatedAt: iso(-14, 11, "Z"),
    slaDueAt: iso(-18, 10, "Z"),
  });
  addDecision({
    id: "dec-fixture-0002",
    caseId: "case-analyst-decided",
    action: "approve",
    reason: "Documents complete, no adverse findings.",
    decidedByUserId: "analyst-1",
    decidedByRole: "analyst",
    createdAt: iso(-14, 11, "Z"),
  });
  // Frozen sentinel (R24/AC6): the exact phrase "flagged for supervisor review"
  // must be reachable through listAuditEvents({ caseId: "case-analyst-decided" }).
  addAudit({
    id: "aud-fixture-0002a",
    caseId: "case-analyst-decided",
    actorUserId: "analyst-1",
    actorRole: "analyst",
    eventType: "case_assigned",
    detail: "assigned to analyst-1: adverse-media hit flagged for supervisor review",
    createdAt: iso(-16, 10, "Z"),
  });
  addAudit({
    id: "aud-fixture-0002",
    caseId: "case-analyst-decided",
    actorUserId: "analyst-1",
    actorRole: "analyst",
    eventType: "decision_made",
    detail: "approved with reason: Documents complete, no adverse findings.",
    createdAt: iso(-14, 11, "Z"),
  });

  addCase({
    id: "case-admin-decided",
    applicantId: "app-0005",
    status: "escalated",
    riskLevel: "high",
    assignedTo: "admin-1",
    documentCount: 7,
    createdAt: iso(-40, 7, "Z"),
    updatedAt: iso(-2, 16, "+05:45"),
    slaDueAt: iso(-37, 7, "Z"),
  });
  addDecision({
    id: "dec-fixture-0003",
    caseId: "case-admin-decided",
    action: "escalate",
    reason: "Referred to financial crime for ownership-structure review.",
    decidedByUserId: "admin-1",
    decidedByRole: "admin",
    createdAt: iso(-2, 16, "+05:45"),
  });
  addAudit({
    id: "aud-fixture-0003",
    caseId: "case-admin-decided",
    actorUserId: "admin-1",
    actorRole: "admin",
    eventType: "decision_made",
    detail: "escalated with reason: Referred to financial crime for ownership-structure review.",
    createdAt: iso(-2, 16, "+05:45"),
  });

  addCase({
    id: "case-approved-1",
    applicantId: "app-0006",
    status: "approved",
    riskLevel: "low",
    assignedTo: "analyst-2",
    documentCount: 4,
    createdAt: iso(-60, 9, "Z"),
    updatedAt: iso(-50, 9, "Z"),
    slaDueAt: iso(-57, 9, "Z"),
  });
  addDecision({
    id: "dec-fixture-0004",
    caseId: "case-approved-1",
    action: "approve",
    reason: "",
    decidedByUserId: "analyst-2",
    decidedByRole: "analyst",
    createdAt: iso(-50, 9, "Z"),
  });
  addAudit({
    id: "aud-fixture-0004",
    caseId: "case-approved-1",
    actorUserId: "analyst-2",
    actorRole: "analyst",
    eventType: "decision_made",
    detail: "approved (legacy record, decided before the mandatory-reason rule)",
    createdAt: iso(-50, 9, "Z"),
  });

  // The only applicant whose name matches the query "Testperson".
  addCase({
    id: "case-query-target",
    applicantId: "app-0001",
    status: "open",
    riskLevel: "high",
    assignedTo: "analyst-1",
    documentCount: 1,
    createdAt: iso(-4, 13, "Z"),
    updatedAt: iso(-4, 13, "Z"),
    slaDueAt: iso(-1, 13, "Z"),
  });
  addAudit({
    id: "aud-fixture-0005",
    caseId: "case-query-target",
    actorUserId: "supervisor-1",
    actorRole: "supervisor",
    eventType: "case_assigned",
    detail: "assigned to analyst-1",
    createdAt: iso(-4, 13, "Z"),
  });

  // --- 34 generated cases, deterministic ----------------------------------

  for (let index = 0; index < 34; index += 1) {
    const status = STATUS_CYCLE[index % STATUS_CYCLE.length];
    const risk = RISK_CYCLE[index % RISK_CYCLE.length];
    const suffix = TZ_SUFFIXES[index % TZ_SUFFIXES.length];
    const createdOffset = -(index * 3 + 5);
    const isStaleInReview = status === "in_review" && index % 2 === 0;
    // ODDITIES: one applicant re-triggers several cases.
    const applicantIndex = index < 6 ? 11 : (index % applicants.length);
    const caseId = `case-fixture-${pad(index + 1, 3)}`;

    addCase({
      id: caseId,
      applicantId: applicants[applicantIndex].id,
      status,
      riskLevel: risk,
      assignedTo: index % 4 === 0 ? null : fixtureUsers[index % fixtureUsers.length].id,
      documentCount: (index % 6) + 1,
      createdAt: iso(createdOffset, 8 + (index % 8), suffix),
      updatedAt: iso(createdOffset + 1, 8 + (index % 8), suffix),
      slaDueAt: iso(isStaleInReview ? createdOffset + 3 : 4 + (index % 10), 9, suffix),
    });

    if (status === "approved" || status === "rejected" || status === "escalated") {
      const action: DecisionAction =
        status === "approved" ? "approve" : status === "rejected" ? "reject" : "escalate";
      const decidedAt = iso(createdOffset + 2, 12, suffix);

      // Superseded decisions: an analyst call, then a supervisor override.
      if (index % 5 === 0) {
        addDecision({
          id: `dec-fixture-1${pad(index, 3)}`,
          caseId,
          action: "escalate",
          reason: "Initial review inconclusive, referring upward.",
          decidedByUserId: "analyst-2",
          decidedByRole: "analyst",
          createdAt: iso(createdOffset + 1, 12, suffix),
        });
        addAudit({
          id: `aud-fixture-1${pad(index, 3)}`,
          caseId,
          actorUserId: "analyst-2",
          actorRole: "analyst",
          eventType: "decision_made",
          detail: "escalated with reason: Initial review inconclusive, referring upward.",
          createdAt: iso(createdOffset + 1, 12, suffix),
        });
      }

      addDecision({
        id: `dec-fixture-2${pad(index, 3)}`,
        caseId,
        action,
        reason: `Case ${caseId} closed after review of ${(index % 6) + 1} documents.`,
        decidedByUserId: "supervisor-1",
        decidedByRole: "supervisor",
        createdAt: decidedAt,
      });
      addAudit({
        id: `aud-fixture-2${pad(index, 3)}`,
        caseId,
        actorUserId: "supervisor-1",
        actorRole: "supervisor",
        eventType: "decision_made",
        detail: `${status} with reason: Case ${caseId} closed after review.`,
        createdAt: decidedAt,
      });
    }
  }

  return { users: fixtureUsers, applicants, cases, decisions, auditEvents };
}

const fixture: FixtureState = buildFixture();

let idCounter = 0;

function nextId(prefix: string): string {
  idCounter += 1;
  return `${prefix}-${Date.now().toString(36)}-${pad(idCounter, 4)}`;
}

function nowIso(): string {
  return new Date().toISOString();
}

function matchesFilters(kycCase: KycCase, filters: CaseFilters, applicantName: string): boolean {
  if (filters.status && filters.status.length > 0 && !filters.status.includes(kycCase.status)) {
    return false;
  }
  if (
    filters.riskLevel &&
    filters.riskLevel.length > 0 &&
    !filters.riskLevel.includes(kycCase.riskLevel)
  ) {
    return false;
  }
  if (filters.assignedTo !== undefined && kycCase.assignedTo !== filters.assignedTo) {
    return false;
  }
  if (filters.query) {
    const needle = filters.query.trim().toLocaleLowerCase();
    if (needle.length > 0) {
      const haystack = `${kycCase.id} ${applicantName}`.toLocaleLowerCase();
      if (!haystack.includes(needle)) return false;
    }
  }
  return true;
}

const RISK_ORDER: Record<RiskLevel, number> = { low: 0, medium: 1, high: 2 };

function compareCases(a: KycCase, b: KycCase, sort: CaseSort): number {
  const direction = sort.direction === "asc" ? 1 : -1;
  if (sort.field === "riskLevel") {
    return (RISK_ORDER[a.riskLevel] - RISK_ORDER[b.riskLevel]) * direction;
  }
  // Timestamps compare as raw strings, not as parsed instants: they are stored
  // in a TEXT column, the oracle orders them with `localeCompare`, and S2a will
  // order them with SQLite's lexicographic ORDER BY. The fixture carries
  // non-`Z` offsets, for which the two orders genuinely disagree.
  return a[sort.field].localeCompare(b[sort.field]) * direction;
}

// ---------------------------------------------------------------------------
// Read seam (FROZEN)
// ---------------------------------------------------------------------------

/**
 * Every matching case. No hidden limit and no default top-N: pagination, if it
 * is ever added, is an explicit parameter plus a total (contracts/CONTRACT.md
 * criterion 6).
 */
export async function listCases(filters: CaseFilters, sort?: CaseSort): Promise<KycCase[]> {
  const applicantNames = new Map(fixture.applicants.map((a) => [a.id, a.fullName]));
  const matched = fixture.cases.filter((kycCase) =>
    matchesFilters(kycCase, filters, applicantNames.get(kycCase.applicantId) ?? ""),
  );
  const ordering: CaseSort = sort ?? { field: "updatedAt", direction: "desc" };
  return [...matched].sort((a, b) => compareCases(a, b, ordering)).map((row) => ({ ...row }));
}

/** `null` for an unknown id - never a throw, never an empty-but-truthy object. */
export async function getCase(caseId: string): Promise<KycCase | null> {
  const found = fixture.cases.find((kycCase) => kycCase.id === caseId);
  return found ? { ...found } : null;
}

/** The most recent decision by `createdAt`, or `null` when there is none. */
export async function getLatestDecision(caseId: string): Promise<Decision | null> {
  const forCase = fixture.decisions.filter((decision) => decision.caseId === caseId);
  if (forCase.length === 0) return null;
  // Raw-string comparison, as everywhere else in the seam; ties resolve to the
  // most recently appended row, which is what a SQLite id tiebreak would give.
  const latest = forCase.reduce((best, candidate) =>
    candidate.createdAt.localeCompare(best.createdAt) >= 0 ? candidate : best,
  );
  return { ...latest };
}

/** The applicant plus every case linked to them, newest first. */
export async function getApplicantContext(applicantId: string): Promise<ApplicantContext> {
  const applicant = fixture.applicants.find((row) => row.id === applicantId) ?? null;
  const cases = fixture.cases
    .filter((kycCase) => kycCase.applicantId === applicantId)
    .map((row) => ({ ...row }))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return { applicant: applicant ? { ...applicant } : null, cases };
}

/** Audit history, always ascending by `createdAt` (criterion 10). */
export async function listAuditEvents(filters?: AuditFilters): Promise<AuditEvent[]> {
  return fixture.auditEvents
    .filter((event) => {
      if (filters?.caseId !== undefined && event.caseId !== filters.caseId) return false;
      if (filters?.actorUserId !== undefined && event.actorUserId !== filters.actorUserId) {
        return false;
      }
      return true;
    })
    .map((event) => ({ ...event }))
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export async function listUsers(): Promise<User[]> {
  return fixture.users.map((user) => ({ ...user }));
}

// ---------------------------------------------------------------------------
// Write seam (FROZEN)
// ---------------------------------------------------------------------------

// Writes are serialized through a single in-process queue. Both commits are
// async, so a caller yields at every await: without the queue two callers
// holding the same expectedPriorDecisionId can both clear the staleness check
// before either appends, and the optimistic-concurrency guarantee evaporates.
// The queue makes check-and-mutate one indivisible step, which is exactly what
// S2a gets from wrapping the same body in one SQLite transaction.
let writeQueue: Promise<unknown> = Promise.resolve();

function withWriteLock<T>(work: () => Promise<T>): Promise<T> {
  // Chain on settlement, not success: a failed write must not wedge the queue.
  const result = writeQueue.then(work, work);
  writeQueue = result.catch(() => undefined);
  return result;
}

/**
 * One transaction: insert exactly one decision, update the case status from
 * the action, and append exactly one `decision_made` audit row. Any error
 * leaves every table unchanged.
 */
export async function commitDecision(write: DecisionWrite): Promise<Decision> {
  return withWriteLock(async () => commitDecisionLocked(write));
}

async function commitDecisionLocked(write: DecisionWrite): Promise<Decision> {
  const reason = write.reason.trim();
  if (reason.length === 0) {
    throw new WriteError("empty_reason", "A decision reason is required and cannot be blank.");
  }

  const index = fixture.cases.findIndex((kycCase) => kycCase.id === write.caseId);
  if (index === -1) {
    throw new WriteError("case_not_found", `No case with id ${write.caseId}.`);
  }

  // Re-read the latest decision inside the transaction: the caller's view may
  // be stale by the time it commits.
  const latest = await getLatestDecision(write.caseId);
  if ((latest?.id ?? null) !== write.expectedPriorDecisionId) {
    throw new WriteError(
      "stale_prior_decision",
      `Case ${write.caseId} was decided by someone else since this view was rendered. Reload and try again.`,
    );
  }

  const createdAt = nowIso();
  const decision: Decision = {
    id: nextId("dec"),
    caseId: write.caseId,
    action: write.action,
    reason,
    decidedByUserId: write.actorUserId,
    decidedByRole: write.actorRole,
    createdAt,
  };
  const auditEvent: AuditEvent = {
    id: nextId("aud"),
    caseId: write.caseId,
    actorUserId: write.actorUserId,
    actorRole: write.actorRole,
    eventType: "decision_made",
    detail: write.auditDetail,
    createdAt,
  };

  // Commit point: nothing above this line has mutated the store.
  fixture.decisions.push(decision);
  fixture.auditEvents.push(auditEvent);
  fixture.cases[index] = {
    ...fixture.cases[index],
    status: ACTION_TO_STATUS[write.action],
    updatedAt: createdAt,
  };

  return { ...decision };
}

/**
 * One transaction: update `assignedTo` and `updatedAt`, then append exactly
 * one `case_assigned` audit row.
 */
export async function commitAssignment(write: AssignmentWrite): Promise<KycCase> {
  return withWriteLock(async () => commitAssignmentLocked(write));
}

async function commitAssignmentLocked(write: AssignmentWrite): Promise<KycCase> {
  const index = fixture.cases.findIndex((kycCase) => kycCase.id === write.caseId);
  if (index === -1) {
    throw new WriteError("case_not_found", `No case with id ${write.caseId}.`);
  }
  if (write.assignedTo !== null && !fixture.users.some((user) => user.id === write.assignedTo)) {
    throw new WriteError("unknown_assignee", `No user with id ${write.assignedTo}.`);
  }

  const updatedAt = nowIso();
  const auditEvent: AuditEvent = {
    id: nextId("aud"),
    caseId: write.caseId,
    actorUserId: write.actorUserId,
    actorRole: write.actorRole,
    eventType: "case_assigned",
    detail: write.auditDetail,
    createdAt: updatedAt,
  };

  // Commit point.
  const updated: KycCase = { ...fixture.cases[index], assignedTo: write.assignedTo, updatedAt };
  fixture.cases[index] = updated;
  fixture.auditEvents.push(auditEvent);

  return { ...updated };
}
