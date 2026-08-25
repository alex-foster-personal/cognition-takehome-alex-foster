// lib/sync/estate-sync.ts
// The concrete saga that syncs KYC cases FROM the external estate-of-record
// INTO this app's SQLite. This app is not the owner of case data - the estate
// API is - so the sync must survive outages, crashes mid-transfer, and
// partial failure without ever leaving the local book half-applied. The
// journaled engine (lib/sync/engine.ts) provides the durability; this file
// provides the five steps and their compensations.
//
// Steps, in order:
//   1 fetch-batch        read the durable cursor, fetch one page from the API
//   2 validate-transform map external wire shapes to local rows; fail fast on
//                        any value the mapping does not recognise
//   3 snapshot-priors    journal the pre-state of every row the upsert will
//                        touch. A step of its own, BEFORE the upsert, so the
//                        checkpoint the engine writes always holds the true
//                        prior state even if the process dies inside step 4
//   4 upsert-cases       one SQLite transaction upserting applicants + cases.
//                        Deterministic ids derived from external_id make
//                        re-execution after a crash a no-op, not a duplicate
//   5 advance-cursor     move the durable cursor past the synced page
//
// Compensations rewind in reverse: cursor restored, upserts reverted from the
// step-3 snapshot (deletes for rows that did not exist, restores for rows
// that did). Steps 1-3 mutate nothing and compensate as explicit no-ops.

import { eq, inArray } from "drizzle-orm";
import { applicants, kycCases, syncState } from "@/db/schema";
import type { ApplicantRow, KycCaseRow } from "@/db/schema";
import type { DbConnection } from "@/lib/db";
import { fetchEstateCases, type EstateCaseRecord } from "@/lib/sync/estate-client";
import type { Saga, SagaContext } from "@/lib/sync/engine";

export const ESTATE_CURSOR_KEY = "estate-api-cursor";
export const ESTATE_SYNC_SAGA_NAME = "estate-case-sync";

interface TransformedRows {
  applicantRows: ApplicantRow[];
  caseRows: KycCaseRow[];
}

export interface EstateSyncContext extends SagaContext {
  apiUrl: string;
  limit: number;
  cursorBefore: number;
  nextCursor: number;
  batch: EstateCaseRecord[];
  rows: TransformedRows;
  priorApplicants: Record<string, ApplicantRow | null>;
  priorCases: Record<string, KycCaseRow | null>;
}

//----- pure mapping helpers -------------------------------------------------

const RISK_BAND_MAP: Record<EstateCaseRecord["risk_band"], KycCaseRow["riskLevel"]> = {
  LOW: "low",
  MEDIUM: "medium",
  HIGH: "high",
};

const CASE_STATUS_MAP: Record<EstateCaseRecord["case_status"], KycCaseRow["status"]> = {
  OPEN: "open",
  IN_REVIEW: "in_review",
  APPROVED: "approved",
  REJECTED: "rejected",
  ESCALATED: "escalated",
};

/** Deterministic local ids: the idempotency anchor for crash re-execution. */
export function localIdsFor(externalId: string): { applicantId: string; caseId: string } {
  return { applicantId: `applicant-${externalId}`, caseId: `case-${externalId}` };
}

export function transformEstateRecord(record: EstateCaseRecord): {
  applicantRow: ApplicantRow;
  caseRow: KycCaseRow;
} {
  const riskLevel = RISK_BAND_MAP[record.risk_band];
  const status = CASE_STATUS_MAP[record.case_status];
  if (riskLevel === undefined || status === undefined) {
    throw new Error(
      `estate record ${record.external_id} carries unmapped values ` +
        `(risk_band=${record.risk_band}, case_status=${record.case_status})`,
    );
  }
  const { applicantId, caseId } = localIdsFor(record.external_id);
  return {
    applicantRow: {
      id: applicantId,
      fullName: `${record.first_name} ${record.last_name}`,
      dateOfBirth: record.date_of_birth,
      nationality: record.nationality,
      email: record.email,
    },
    caseRow: {
      id: caseId,
      applicantId,
      status,
      riskLevel,
      assignedTo: null,
      documentCount: record.document_count,
      createdAt: record.opened_at,
      updatedAt: record.last_touched_at,
      slaDueAt: record.sla_deadline,
    },
  };
}

//----- saga ----------------------------------------------------------------

export function buildEstateSyncSaga(config: {
  apiUrl: string;
  limit: number;
}): Saga<EstateSyncContext> {
  return {
    name: ESTATE_SYNC_SAGA_NAME,
    initialContext: () => ({
      apiUrl: config.apiUrl,
      limit: config.limit,
      cursorBefore: 0,
      nextCursor: 0,
      batch: [],
      rows: { applicantRows: [], caseRows: [] },
      priorApplicants: {},
      priorCases: {},
    }),
    steps: [
      {
        name: "fetch-batch",
        async execute(ctx, conn) {
          const stored = conn.db
            .select()
            .from(syncState)
            .where(eq(syncState.key, ESTATE_CURSOR_KEY))
            .get();
          ctx.cursorBefore = stored ? Number(stored.value) : 0;
          const page = await fetchEstateCases(ctx.apiUrl, ctx.cursorBefore, ctx.limit);
          ctx.batch = page.cases;
          ctx.nextCursor = page.nextCursor;
        },
        async compensate() {
          // Read-only step: nothing to rewind.
        },
      },
      {
        name: "validate-transform",
        async execute(ctx) {
          const applicantRows: ApplicantRow[] = [];
          const caseRows: KycCaseRow[] = [];
          for (const record of ctx.batch) {
            const { applicantRow, caseRow } = transformEstateRecord(record);
            applicantRows.push(applicantRow);
            caseRows.push(caseRow);
          }
          ctx.rows = { applicantRows, caseRows };
        },
        async compensate() {
          // Pure step: nothing to rewind.
        },
      },
      {
        name: "snapshot-priors",
        async execute(ctx, conn) {
          const applicantIds = ctx.rows.applicantRows.map((r) => r.id);
          const caseIds = ctx.rows.caseRows.map((r) => r.id);
          const existingApplicants = applicantIds.length
            ? conn.db.select().from(applicants).where(inArray(applicants.id, applicantIds)).all()
            : [];
          const existingCases = caseIds.length
            ? conn.db.select().from(kycCases).where(inArray(kycCases.id, caseIds)).all()
            : [];
          ctx.priorApplicants = Object.fromEntries(
            applicantIds.map((id) => [id, existingApplicants.find((r) => r.id === id) ?? null]),
          );
          ctx.priorCases = Object.fromEntries(
            caseIds.map((id) => [id, existingCases.find((r) => r.id === id) ?? null]),
          );
        },
        async compensate() {
          // Read-only step: nothing to rewind.
        },
      },
      {
        name: "upsert-cases",
        async execute(ctx, conn) {
          conn.sqlite.transaction(() => {
            for (const row of ctx.rows.applicantRows) {
              conn.db
                .insert(applicants)
                .values(row)
                .onConflictDoUpdate({ target: applicants.id, set: row })
                .run();
            }
            for (const row of ctx.rows.caseRows) {
              conn.db
                .insert(kycCases)
                .values(row)
                .onConflictDoUpdate({ target: kycCases.id, set: row })
                .run();
            }
          })();
        },
        async compensate(ctx, conn) {
          // Rewind from the step-3 snapshot: delete what did not exist,
          // restore what did. Cases before applicants - the FK points at
          // applicants, and freshly synced cases carry no decisions or audit
          // rows, so the deletes cannot orphan anything.
          conn.sqlite.transaction(() => {
            for (const [caseId, prior] of Object.entries(ctx.priorCases)) {
              if (prior === null) {
                conn.db.delete(kycCases).where(eq(kycCases.id, caseId)).run();
              } else {
                conn.db.update(kycCases).set(prior).where(eq(kycCases.id, caseId)).run();
              }
            }
            for (const [applicantId, prior] of Object.entries(ctx.priorApplicants)) {
              if (prior === null) {
                conn.db.delete(applicants).where(eq(applicants.id, applicantId)).run();
              } else {
                conn.db.update(applicants).set(prior).where(eq(applicants.id, applicantId)).run();
              }
            }
          })();
        },
      },
      {
        name: "advance-cursor",
        async execute(ctx, conn) {
          conn.db
            .insert(syncState)
            .values({ key: ESTATE_CURSOR_KEY, value: String(ctx.nextCursor) })
            .onConflictDoUpdate({ target: syncState.key, set: { value: String(ctx.nextCursor) } })
            .run();
        },
        async compensate(ctx, conn) {
          conn.db
            .insert(syncState)
            .values({ key: ESTATE_CURSOR_KEY, value: String(ctx.cursorBefore) })
            .onConflictDoUpdate({
              target: syncState.key,
              set: { value: String(ctx.cursorBefore) },
            })
            .run();
        },
      },
    ],
  };
}
