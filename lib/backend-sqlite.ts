// lib/backend-sqlite.ts
// The SQLite implementation of contracts/harness.ts's KycBackend, plus the
// connection-parameterised queries lib/data.ts runs against the app's own
// connection. Both live here so there is exactly one SQL implementation: the
// acceptance oracle and the UI must not be able to disagree about what a
// filter means.
//
// The backend takes a connection rather than opening one, because
// contracts/harness-resolver.ts hands each acceptance test file its own
// throwaway copy of the pristine database.

import { randomUUID } from "node:crypto";

import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import type { SQL } from "drizzle-orm";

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
import type { DecideCaseInput, KycBackend } from "@/contracts/harness";
import {
  applicants,
  auditEvents,
  decisions,
  kycCases,
  users,
} from "@/db/schema";
import type { DbConnection } from "@/lib/db";
import { canSupersede } from "@/lib/role-policy";

export interface UserRecord {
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

export interface AuditFilters {
  caseId?: string;
  actorUserId?: string;
}

/** Role rank for the maker-checker rule (contracts/CONTRACT.md criteria 2, 3, 7). */

export const ACTION_TO_STATUS: Record<DecisionAction, CaseStatus> = {
  approve: "approved",
  reject: "rejected",
  escalate: "escalated",
};

/** "reject" + "d" is "rejectd"; audit detail is user-visible prose. */
const ACTION_PAST_TENSE: Record<DecisionAction, string> = {
  approve: "approved",
  reject: "rejected",
  escalate: "escalated",
};

// ---------------------------------------------------------------------------
// Row mapping
// ---------------------------------------------------------------------------

type CaseRow = typeof kycCases.$inferSelect;
type DecisionRow = typeof decisions.$inferSelect;
type AuditRow = typeof auditEvents.$inferSelect;
type ApplicantRow = typeof applicants.$inferSelect;

function toCase(row: CaseRow): KycCase {
  return {
    id: row.id,
    applicantId: row.applicantId,
    status: row.status,
    riskLevel: row.riskLevel,
    assignedTo: row.assignedTo,
    documentCount: row.documentCount,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    slaDueAt: row.slaDueAt,
  };
}

function toDecision(row: DecisionRow): Decision {
  return {
    id: row.id,
    caseId: row.caseId,
    action: row.action,
    reason: row.reason,
    decidedByUserId: row.decidedByUserId,
    decidedByRole: row.decidedByRole,
    createdAt: row.createdAt,
  };
}

function toAuditEvent(row: AuditRow): AuditEvent {
  return {
    id: row.id,
    caseId: row.caseId,
    actorUserId: row.actorUserId,
    actorRole: row.actorRole,
    eventType: row.eventType,
    detail: row.detail,
    createdAt: row.createdAt,
  };
}

function toApplicant(row: ApplicantRow): Applicant {
  return {
    id: row.id,
    fullName: row.fullName,
    dateOfBirth: row.dateOfBirth,
    nationality: row.nationality,
    email: row.email,
  };
}

// ---------------------------------------------------------------------------
// Reads
// ---------------------------------------------------------------------------

/**
 * Filtering happens in SQL, including the free-text query, which matches the
 * case id or the applicant's name case-insensitively for ASCII text, and by
 * exact substring for everything SQLite's ASCII-only `lower()` cannot fold.
 */
function caseFilterConditions(filters: CaseFilters): SQL[] {
  const conditions: SQL[] = [];
  if (filters.status && filters.status.length > 0) {
    conditions.push(inArray(kycCases.status, filters.status));
  }
  if (filters.riskLevel && filters.riskLevel.length > 0) {
    conditions.push(inArray(kycCases.riskLevel, filters.riskLevel));
  }
  if (filters.assignedTo !== undefined) {
    conditions.push(eq(kycCases.assignedTo, filters.assignedTo));
  }
  const raw = filters.query?.trim() ?? "";
  if (raw.length > 0) {
    // `instr`, not `LIKE`: a query typed into a search box may legitimately
    // contain `%` or `_`, which LIKE would silently read as wildcards.
    //
    // `lower_u`, not SQLite's built-in `lower()`: the built-in folds ASCII
    // only, which silently made the search case-SENSITIVE for every non-Latin
    // applicant in seed/ODDITIES.md - "Дмитрий" matched and "дмитрий" did not,
    // against a contract that promises case-insensitivity without qualification.
    // lib/db.ts registers `lower_u` as JavaScript's Unicode-aware toLowerCase,
    // so this seam and tests/reference-backend.ts now fold identically.
    const needle = raw.toLowerCase();
    conditions.push(
      sql`(instr(lower_u(${kycCases.id}), ${needle}) > 0
        OR instr(lower_u(${applicants.fullName}), ${needle}) > 0)`,
    );
  }
  return conditions;
}

function caseOrderBy(sort: CaseSort): SQL[] {
  const direction = sort.direction === "asc" ? asc : desc;
  if (sort.field === "riskLevel") {
    // `low | medium | high` sorts alphabetically into the wrong order, so the
    // severity rank is spelled out rather than left to the column's text.
    return [
      direction(
        sql`CASE ${kycCases.riskLevel} WHEN 'low' THEN 0 WHEN 'medium' THEN 1 ELSE 2 END`,
      ),
      asc(kycCases.id),
    ];
  }
  // Timestamps are compared as raw strings, deliberately: they are TEXT, they
  // carry non-`Z` offsets (seed/ODDITIES.md row 6), and the whole codebase -
  // seam, oracle and SQL - uses the same lexicographic order so no two layers
  // disagree about which row is newest.
  const column = {
    createdAt: kycCases.createdAt,
    updatedAt: kycCases.updatedAt,
    slaDueAt: kycCases.slaDueAt,
    status: kycCases.status,
    id: kycCases.id,
  }[sort.field];
  return [direction(column), asc(kycCases.id)];
}

export const DEFAULT_CASE_SORT: CaseSort = {
  field: "updatedAt",
  direction: "desc",
};

/** Every matching row. No limit, no default top-N (criterion 6). */
export async function queryCases(
  conn: DbConnection,
  filters: CaseFilters,
  sort: CaseSort = DEFAULT_CASE_SORT,
): Promise<KycCase[]> {
  const conditions = caseFilterConditions(filters);
  const rows = conn.db
    .select({ kycCase: kycCases })
    .from(kycCases)
    // LEFT join: a case whose applicant row is missing must still appear in
    // the queue. The name-search condition ORs against the case id, and
    // `instr(NULL, ...)` is NULL (falsy), so search semantics are unchanged.
    .leftJoin(applicants, eq(applicants.id, kycCases.applicantId))
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(...caseOrderBy(sort))
    .all();
  return rows.map((row) => toCase(row.kycCase));
}

export async function queryCase(
  conn: DbConnection,
  caseId: string,
): Promise<KycCase | null> {
  const row = conn.db
    .select()
    .from(kycCases)
    .where(eq(kycCases.id, caseId))
    .get();
  return row ? toCase(row) : null;
}

export async function queryLatestDecision(
  conn: DbConnection,
  caseId: string,
): Promise<Decision | null> {
  const row = latestDecisionRow(conn, caseId);
  return row ? toDecision(row) : null;
}

/** Synchronous form, so the write path can call it inside a transaction. */
function latestDecisionRow(
  conn: DbConnection,
  caseId: string,
): DecisionRow | undefined {
  return (
    conn.db
      .select()
      .from(decisions)
      .where(eq(decisions.caseId, caseId))
      // `id` breaks ties so the result is at least stable when two decisions
      // share a timestamp. Seed ids are sequential, so the later row wins there;
      // runtime ids are UUIDs, where the tiebreak is arbitrary but deterministic
      // - and unreachable in practice, since the optimistic-concurrency guard
      // rejects a second write against the same prior decision.
      .orderBy(desc(decisions.createdAt), desc(decisions.id))
      .limit(1)
      .get()
  );
}

export async function queryApplicant(
  conn: DbConnection,
  applicantId: string,
): Promise<Applicant | null> {
  const row = conn.db
    .select()
    .from(applicants)
    .where(eq(applicants.id, applicantId))
    .get();
  return row ? toApplicant(row) : null;
}

/** Every case linked to the applicant, newest first (one applicant has 40). */
export async function queryApplicantCases(
  conn: DbConnection,
  applicantId: string,
): Promise<KycCase[]> {
  return conn.db
    .select()
    .from(kycCases)
    .where(eq(kycCases.applicantId, applicantId))
    .orderBy(desc(kycCases.createdAt), desc(kycCases.id))
    .all()
    .map(toCase);
}

/**
 * Other applicants who look like the same person: identical name, different
 * id. This is a LOCAL heuristic over the seeded rows - the UI must present it
 * as "possible duplicate", never as a confirmed identity match from an
 * upstream system (contracts/external-systems.contract.md).
 */
export async function queryPossibleDuplicates(
  conn: DbConnection,
  applicantId: string,
): Promise<Applicant[]> {
  const subject = conn.db
    .select()
    .from(applicants)
    .where(eq(applicants.id, applicantId))
    .get();
  if (!subject) return [];
  return conn.db
    .select()
    .from(applicants)
    .where(
      and(
        eq(sql`lower(${applicants.fullName})`, subject.fullName.toLowerCase()),
        sql`${applicants.id} <> ${applicantId}`,
      ),
    )
    .orderBy(asc(applicants.id))
    .all()
    .map(toApplicant);
}

/** Always ascending by `createdAt` (criterion 10). */
export async function queryAuditEvents(
  conn: DbConnection,
  filters?: AuditFilters,
): Promise<AuditEvent[]> {
  const conditions: SQL[] = [];
  if (filters?.caseId !== undefined)
    conditions.push(eq(auditEvents.caseId, filters.caseId));
  if (filters?.actorUserId !== undefined) {
    conditions.push(eq(auditEvents.actorUserId, filters.actorUserId));
  }
  return conn.db
    .select()
    .from(auditEvents)
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(asc(auditEvents.createdAt), asc(auditEvents.id))
    .all()
    .map(toAuditEvent);
}

export async function queryUsers(conn: DbConnection): Promise<UserRecord[]> {
  return conn.db.select().from(users).orderBy(asc(users.id)).all();
}

// ---------------------------------------------------------------------------
// Writes
// ---------------------------------------------------------------------------

export interface DecisionInsert {
  caseId: string;
  action: DecisionAction;
  reason: string;
  actorUserId: string;
  actorRole: Role;
  auditDetail: string;
  expectedPriorDecisionId: string | null;
}

export interface AssignmentUpdate {
  caseId: string;
  assignedTo: string | null;
  actorUserId: string;
  actorRole: Role;
  auditDetail: string;
}

export interface WriteFailure {
  code:
    | "case_not_found"
    | "empty_reason"
    | "stale_prior_decision"
    | "unknown_assignee";
  message: string;
}

/**
 * Thrown by the query layer and translated by the caller: lib/data.ts turns it
 * into its frozen WriteError, and the backend into a plain Error. Keeping the
 * failure data-shaped avoids two error classes for one condition.
 */
export class SqliteWriteError extends Error {
  readonly code: WriteFailure["code"];

  constructor(failure: WriteFailure) {
    super(failure.message);
    this.name = "SqliteWriteError";
    this.code = failure.code;
  }
}

/**
 * Ids are generated inside the seam; callers never supply them. A UUID rather
 * than `MAX(id) + 1`: the seeded ids (`dec-00035`) are a closed, ordered set
 * from seed/generate.ts, and a runtime writer competing for the next number
 * in that sequence is a collision waiting for the second concurrent request.
 */
function generateId(prefix: string): string {
  return `${prefix}-${randomUUID()}`;
}

/**
 * One transaction: insert exactly one decision, move the case status to match
 * the action, append exactly one `decision_made` audit row. Any throw rolls
 * back all three tables.
 */
export async function insertDecision(
  conn: DbConnection,
  write: DecisionInsert,
  nowIso: string,
): Promise<Decision> {
  const reason = write.reason.trim();
  if (reason.length === 0) {
    throw new SqliteWriteError({
      code: "empty_reason",
      message: "A decision reason is required and cannot be blank.",
    });
  }

  const run = conn.sqlite.transaction((): Decision => {
    const existing = conn.db
      .select()
      .from(kycCases)
      .where(eq(kycCases.id, write.caseId))
      .get();
    if (!existing) {
      throw new SqliteWriteError({
        code: "case_not_found",
        message: `No case with id ${write.caseId}.`,
      });
    }

    // Re-read inside the transaction: the caller's view may be stale.
    const latest = latestDecisionRow(conn, write.caseId);
    if ((latest?.id ?? null) !== write.expectedPriorDecisionId) {
      throw new SqliteWriteError({
        code: "stale_prior_decision",
        message: `Case ${write.caseId} was decided by someone else since this view was rendered. Reload and try again.`,
      });
    }

    const decision = {
      id: generateId("dec"),
      caseId: write.caseId,
      action: write.action,
      reason,
      decidedByUserId: write.actorUserId,
      decidedByRole: write.actorRole,
      createdAt: nowIso,
      isLegacyMissingReason: false,
    };
    conn.db.insert(decisions).values(decision).run();
    conn.db
      .update(kycCases)
      .set({ status: ACTION_TO_STATUS[write.action], updatedAt: nowIso })
      .where(eq(kycCases.id, write.caseId))
      .run();
    conn.db
      .insert(auditEvents)
      .values({
        id: generateId("aud"),
        caseId: write.caseId,
        actorUserId: write.actorUserId,
        actorRole: write.actorRole,
        eventType: "decision_made",
        detail: write.auditDetail,
        createdAt: nowIso,
      })
      .run();
    return toDecision(decision);
  });

  return run();
}

/**
 * One transaction: update the assignee, append exactly one `case_assigned`
 * audit row.
 */
export async function updateAssignment(
  conn: DbConnection,
  write: AssignmentUpdate,
  nowIso: string,
): Promise<KycCase> {
  const run = conn.sqlite.transaction((): KycCase => {
    const existing = conn.db
      .select()
      .from(kycCases)
      .where(eq(kycCases.id, write.caseId))
      .get();
    if (!existing) {
      throw new SqliteWriteError({
        code: "case_not_found",
        message: `No case with id ${write.caseId}.`,
      });
    }
    if (write.assignedTo !== null) {
      const assignee = conn.db
        .select()
        .from(users)
        .where(eq(users.id, write.assignedTo))
        .get();
      if (!assignee) {
        throw new SqliteWriteError({
          code: "unknown_assignee",
          message: `No user with id ${write.assignedTo}.`,
        });
      }
    }

    conn.db
      .update(kycCases)
      .set({ assignedTo: write.assignedTo, updatedAt: nowIso })
      .where(eq(kycCases.id, write.caseId))
      .run();
    conn.db
      .insert(auditEvents)
      .values({
        id: generateId("aud"),
        caseId: write.caseId,
        actorUserId: write.actorUserId,
        actorRole: write.actorRole,
        eventType: "case_assigned",
        detail: write.auditDetail,
        createdAt: nowIso,
      })
      .run();

    return toCase({
      ...existing,
      assignedTo: write.assignedTo,
      updatedAt: nowIso,
    });
  });

  return run();
}

// ---------------------------------------------------------------------------
// KycBackend
// ---------------------------------------------------------------------------

export function createSqliteBackend(conn: DbConnection): KycBackend {
  return {
    listCases: (filters: CaseFilters) => queryCases(conn, filters),
    getCase: (caseId: string) => queryCase(conn, caseId),
    listAuditEvents: (filters?: AuditFilters) =>
      queryAuditEvents(conn, filters),

    async decideCase(input: DecideCaseInput): Promise<Decision> {
      const latest = latestDecisionRow(conn, input.caseId);
      // Role-rank policy belongs to the caller of the data seam; the backend
      // IS that caller for the oracle, so it enforces it here rather than
      // inventing a role-shaped WriteErrorCode inside lib/data.ts. It calls
      // the SAME predicate app/actions.ts calls - see lib/role-policy.ts for
      // why that matters.
      if (latest && !canSupersede(input.actingRole, latest.decidedByRole)) {
        throw new Error(
          `${input.actingRole} cannot override a decision made by a ${latest.decidedByRole}.`,
        );
      }
      return insertDecision(
        conn,
        {
          caseId: input.caseId,
          action: input.action,
          reason: input.reason,
          actorUserId: input.actingUserId,
          actorRole: input.actingRole,
          auditDetail: `${ACTION_PAST_TENSE[input.action]} with reason: ${input.reason.trim()}`,
          expectedPriorDecisionId: latest?.id ?? null,
        },
        new Date().toISOString(),
      );
    },

    /**
     * Raw attack on the append-only guarantee, used by the acceptance oracle.
     * It must be a real UPDATE and a real DELETE against the table: a stub
     * that just throws would pass the test while proving nothing.
     */
    async attemptRawAuditMutation(): Promise<never> {
      const victim = conn.sqlite
        .prepare("SELECT id FROM audit_events LIMIT 1")
        .get() as { id: string } | undefined;
      if (!victim) {
        throw new Error(
          "audit_events is empty; nothing to attempt a raw mutation against.",
        );
      }
      conn.sqlite
        .prepare("UPDATE audit_events SET detail = ? WHERE id = ?")
        .run("tampered", victim.id);
      // Unreachable while the trigger holds; if the UPDATE ever succeeds, the
      // DELETE gives the test a second chance to fail loudly.
      conn.sqlite
        .prepare("DELETE FROM audit_events WHERE id = ?")
        .run(victim.id);
      throw new Error(
        "audit_events accepted a raw mutation: the append-only trigger is missing.",
      );
    },
  };
}
