// lib/data.ts
// THE FROZEN DATA SEAM. Every page and server action in every lane reads and
// writes through the functions below and imports nothing from the database
// directly. The signatures are frozen; the bodies now run SQL against the
// SQLite database (lib/backend-sqlite.ts holds the queries, so the acceptance
// oracle and the UI cannot disagree about what a filter means).
//
// Division of responsibility (contracts/ui.contract.md):
//   - the seam owns transactionality, action-to-status consistency, id and
//     timestamp generation, and the audit append;
//   - the caller owns role-rank policy (contracts/CONTRACT.md criteria 2, 3,
//     7) and revalidatePath. That is why WriteErrorCode has no role member:
//     an unauthorised call must be rejected before it reaches this seam.

import type {
  Applicant,
  AuditEvent,
  CaseFilters,
  CaseStatus,
  Decision,
  DecisionAction,
  KycCase,
  Role,
} from "@/contracts/types";
import {
  DEFAULT_CASE_SORT,
  SqliteWriteError,
  insertDecision,
  queryApplicant,
  queryApplicantCases,
  queryAuditEvents,
  queryCase,
  queryCases,
  queryLatestDecision,
  queryUsers,
  updateAssignment,
} from "@/lib/backend-sqlite";
import {
  createDbConnection,
  resolveAppDbPath,
  type DbConnection,
} from "@/lib/db";

// ---------------------------------------------------------------------------
// Shared shapes
// ---------------------------------------------------------------------------

export interface User {
  id: string;
  name: string;
  role: Role;
  email: string;
}

export type CaseSortField =
  "createdAt" | "updatedAt" | "slaDueAt" | "riskLevel" | "status" | "id";

export interface CaseSort {
  field: CaseSortField;
  direction: "asc" | "desc";
}

// The shape is exactly contracts/ui.contract.md section 6's. The local
// possible-duplicate heuristic (`queryPossibleDuplicates` in
// lib/backend-sqlite.ts) is deliberately NOT surfaced here: the duplicate
// surface stays NOT-PLUMBED, so nothing may imply PARTYVIEW confirmed a match.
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
// Connection
// ---------------------------------------------------------------------------
// One connection per process, opened on first use. lib/db.ts stays a factory
// (the acceptance oracle needs one connection per test file); this module is
// the app's single long-lived caller of it, and better-sqlite3 is synchronous,
// so sharing one handle across requests is both correct and cheaper than
// opening a file per render.

let connection: DbConnection | null = null;

/**
 * The application's one long-lived connection.
 *
 * ADDITIVE, and exported rather than private because a SECOND app now runs on
 * this scaffold (lib/refunds.ts). Under vitest, resolveAppDbPath() hands back a
 * fresh per-file COPY of the pristine database on EVERY call, so a second
 * module opening its own connection would silently be looking at a different
 * database file than this one - a write here would be invisible there. One
 * process, one handle, both apps.
 */
export function getAppConnection(): DbConnection {
  connection ??= createDbConnection(resolveAppDbPath());
  return connection;
}

/** Now, as an ISO 8601 instant. Every written timestamp comes from here. */
function nowIso(): string {
  return new Date().toISOString();
}

function toWriteError(error: unknown): unknown {
  if (error instanceof SqliteWriteError) {
    return new WriteError(error.code, error.message);
  }
  return error;
}

// ---------------------------------------------------------------------------
// Read seam (FROZEN)
// ---------------------------------------------------------------------------

/**
 * Every matching case. No hidden limit and no default top-N: pagination, if it
 * is ever added, is an explicit parameter plus a total (contracts/CONTRACT.md
 * criterion 6). Filtering and ordering both happen in SQL.
 */
export async function listCases(
  filters: CaseFilters,
  sort?: CaseSort,
): Promise<KycCase[]> {
  return queryCases(getAppConnection(), filters, sort ?? DEFAULT_CASE_SORT);
}

/** `null` for an unknown id - never a throw, never an empty-but-truthy object. */
export async function getCase(caseId: string): Promise<KycCase | null> {
  return queryCase(getAppConnection(), caseId);
}

/** The most recent decision by `createdAt`, or `null` when there is none. */
export async function getLatestDecision(
  caseId: string,
): Promise<Decision | null> {
  return queryLatestDecision(getAppConnection(), caseId);
}

/** The applicant plus every case linked to them, newest first. */
export async function getApplicantContext(
  applicantId: string,
): Promise<ApplicantContext> {
  const conn = getAppConnection();
  const [applicant, cases] = await Promise.all([
    queryApplicant(conn, applicantId),
    queryApplicantCases(conn, applicantId),
  ]);
  return { applicant, cases };
}

/** Audit history, always ascending by `createdAt` (criterion 10). */
export async function listAuditEvents(
  filters?: AuditFilters,
): Promise<AuditEvent[]> {
  return queryAuditEvents(getAppConnection(), filters);
}

export async function listUsers(): Promise<User[]> {
  return queryUsers(getAppConnection());
}

// ---------------------------------------------------------------------------
// Write seam (FROZEN)
// ---------------------------------------------------------------------------

/**
 * One transaction: insert exactly one decision, update the case status from
 * the action, and append exactly one `decision_made` audit row. Any error
 * leaves every table unchanged.
 *
 * The check-and-mutate sequence is indivisible because better-sqlite3 runs the
 * whole transaction synchronously: no caller can interleave between the
 * staleness re-read and the insert, which is what makes
 * `expectedPriorDecisionId` a real guarantee rather than a hint.
 */
export async function commitDecision(write: DecisionWrite): Promise<Decision> {
  try {
    return await insertDecision(
      getAppConnection(),
      {
        caseId: write.caseId,
        action: write.action,
        reason: write.reason,
        actorUserId: write.actorUserId,
        actorRole: write.actorRole,
        auditDetail: write.auditDetail,
        expectedPriorDecisionId: write.expectedPriorDecisionId,
      },
      nowIso(),
    );
  } catch (error) {
    throw toWriteError(error);
  }
}

/**
 * One transaction: update `assignedTo` and `updatedAt`, then append exactly
 * one `case_assigned` audit row.
 */
export async function commitAssignment(
  write: AssignmentWrite,
): Promise<KycCase> {
  try {
    return await updateAssignment(
      getAppConnection(),
      {
        caseId: write.caseId,
        assignedTo: write.assignedTo,
        actorUserId: write.actorUserId,
        actorRole: write.actorRole,
        auditDetail: write.auditDetail,
      },
      nowIso(),
    );
  } catch (error) {
    throw toWriteError(error);
  }
}

/** Exported for callers that render the status a decision will produce. */
export { ACTION_TO_STATUS };
