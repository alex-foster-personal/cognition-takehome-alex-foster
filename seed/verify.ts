// seed/verify.ts
// `npx tsx seed/verify.ts` - checks every promise seed/ODDITIES.md makes, by
// querying the database rather than the generator. The generator asserting its
// own output proves nothing about what SQLite actually stored: a column that
// silently normalises `+05:45` to `Z`, or a boolean stored as text, would pass
// in memory and fail here.
//
// It also proves the two guarantees the seed alone cannot: the append-only
// triggers fire, and a failed write rolls back every table it touched.

import { DB_PATH } from "@/lib/config";
import { createDbConnection } from "@/lib/db";
import { insertDecision } from "@/lib/backend-sqlite";
import {
  DUPLICATE_PAIRS,
  EXPECTED_COUNTS,
  IN_REVIEW_TOTAL,
  LEGACY_MISSING_REASON_TOTAL,
  LEGACY_NAMED_CASES,
  MULTI_CASE_APPLICANT,
  STALE_IN_REVIEW_CASES,
  STALE_IN_REVIEW_TOTAL,
  SUPERSEDED_CASES,
  TOTAL_TWO_DECISION_CASES,
  TZ_BOUNDARY_ROWS,
  UNICODE_APPLICANTS,
} from "@/seed/oddities";
import { BASE_NOW } from "@/seed/generate";

let failures = 0;

function check(label: string, actual: unknown, expected: unknown): void {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) failures += 1;
  console.log(`${ok ? "ok  " : "FAIL"}  ${label}: ${JSON.stringify(actual)}`);
}

async function main(): Promise<void> {
  const conn = createDbConnection(DB_PATH);
  const one = <T>(sql: string, ...params: unknown[]): T =>
    conn.sqlite.prepare(sql).get(...params) as T;
  const scalar = (sql: string, ...params: unknown[]): number =>
    one<{ n: number }>(sql, ...params).n;

  try {
    console.log(`[verify] ${DB_PATH}\n`);

    for (const [table, expected] of Object.entries(EXPECTED_COUNTS)) {
      check(
        `count ${table}`,
        scalar(`SELECT COUNT(*) AS n FROM ${table}`),
        expected,
      );
    }

    check(
      "unicode/RTL applicant names",
      scalar(
        `SELECT COUNT(*) AS n FROM applicants WHERE id IN (${UNICODE_APPLICANTS.map(() => "?").join(",")})
           AND full_name = CAST(full_name AS TEXT) AND full_name <> ''`,
        ...UNICODE_APPLICANTS.map((row) => row.id),
      ),
      UNICODE_APPLICANTS.length,
    );
    for (const row of UNICODE_APPLICANTS) {
      const stored = one<{ full_name: string }>(
        "SELECT full_name FROM applicants WHERE id = ?",
        row.id,
      );
      check(`  ${row.id} name round-trips`, stored?.full_name, row.fullName);
    }

    check(
      "duplicate applicants: same name, DOB one day apart",
      DUPLICATE_PAIRS.filter((pair) => {
        const rows = conn.sqlite
          .prepare(
            "SELECT full_name, date_of_birth FROM applicants WHERE id IN (?, ?)",
          )
          .all(pair.ids[0], pair.ids[1]) as {
          full_name: string;
          date_of_birth: string;
        }[];
        return (
          rows.length === 2 &&
          rows[0].full_name === rows[1].full_name &&
          rows[0].date_of_birth !== rows[1].date_of_birth
        );
      }).length,
      DUPLICATE_PAIRS.length,
    );

    check(
      `${MULTI_CASE_APPLICANT.id} case count`,
      scalar(
        "SELECT COUNT(*) AS n FROM kyc_cases WHERE applicant_id = ?",
        MULTI_CASE_APPLICANT.id,
      ),
      MULTI_CASE_APPLICANT.caseCount,
    );

    check(
      "in_review cases",
      scalar("SELECT COUNT(*) AS n FROM kyc_cases WHERE status = 'in_review'"),
      IN_REVIEW_TOTAL,
    );
    check(
      "stale in_review (sla_due_at < BASE_NOW)",
      scalar(
        "SELECT COUNT(*) AS n FROM kyc_cases WHERE status = 'in_review' AND sla_due_at < ?",
        BASE_NOW,
      ),
      STALE_IN_REVIEW_TOTAL,
    );
    check(
      "reinforced stale ids all stale",
      scalar(
        `SELECT COUNT(*) AS n FROM kyc_cases WHERE status = 'in_review' AND sla_due_at < ?
           AND id IN (${STALE_IN_REVIEW_CASES.map(() => "?").join(",")})`,
        BASE_NOW,
        ...STALE_IN_REVIEW_CASES,
      ),
      STALE_IN_REVIEW_CASES.length,
    );

    check(
      "legacy decisions with an empty reason",
      scalar(
        "SELECT COUNT(*) AS n FROM decisions WHERE is_legacy_missing_reason = 1 AND reason = ''",
      ),
      LEGACY_MISSING_REASON_TOTAL,
    );
    for (const named of LEGACY_NAMED_CASES) {
      const row = one<{
        case_id: string;
        reason: string;
        is_legacy_missing_reason: number;
      }>(
        "SELECT case_id, reason, is_legacy_missing_reason FROM decisions WHERE id = ?",
        named.decisionId,
      );
      check(`  ${named.decisionId} -> ${named.caseId}, empty reason`, row, {
        case_id: named.caseId,
        reason: "",
        is_legacy_missing_reason: 1,
      });
    }

    check(
      "timestamps with a non-Z UTC offset",
      scalar(
        `SELECT COUNT(*) AS n FROM kyc_cases
           WHERE created_at NOT LIKE '%Z' OR updated_at NOT LIKE '%Z' OR sla_due_at NOT LIKE '%Z'`,
      ),
      TZ_BOUNDARY_ROWS.length,
    );
    for (const row of TZ_BOUNDARY_ROWS.slice(0, 4)) {
      const column = {
        createdAt: "created_at",
        updatedAt: "updated_at",
        slaDueAt: "sla_due_at",
      }[row.field];
      check(
        `  ${row.caseId}.${column} stored verbatim`,
        one<Record<string, string>>(
          `SELECT ${column} AS v FROM kyc_cases WHERE id = ?`,
          row.caseId,
        )?.v,
        row.literal,
      );
    }

    // The 29 pinned SUPERSEDED_CASES are always analyst-then-supervisor.
    // seed/generate.ts's history-padding pass adds the same shape - a
    // decision whose role is outranked by the case's final decision - to
    // other eligible single-decision terminal cases, so the two-decision
    // total is bigger than the pinned list but the "supervisor overrode /
    // admin overrode" ordering must still hold for every one of them.
    check(
      "cases with a superseded prior decision (pinned 29 + organic)",
      scalar(
        `SELECT COUNT(*) AS n FROM (
           SELECT case_id FROM decisions GROUP BY case_id HAVING COUNT(*) = 2
         )`,
      ),
      TOTAL_TWO_DECISION_CASES,
    );
    check(
      "  all pinned SUPERSEDED_CASES are analyst first, supervisor second",
      scalar(
        `SELECT COUNT(*) AS n FROM (
           SELECT case_id,
                  MIN(created_at) AS first_at,
                  MAX(created_at) AS last_at
             FROM decisions
            WHERE case_id IN (${SUPERSEDED_CASES.map(() => "?").join(",")})
            GROUP BY case_id HAVING COUNT(*) = 2
         ) d
         JOIN decisions first ON first.case_id = d.case_id AND first.created_at = d.first_at
         JOIN decisions last  ON last.case_id  = d.case_id AND last.created_at  = d.last_at
        WHERE first.decided_by_role = 'analyst' AND last.decided_by_role = 'supervisor'`,
        ...SUPERSEDED_CASES,
      ),
      SUPERSEDED_CASES.length,
    );
    check(
      "  every superseded case's first decision is outranked by its final one",
      scalar(
        `SELECT COUNT(*) AS n FROM (
           SELECT case_id,
                  MIN(created_at) AS first_at,
                  MAX(created_at) AS last_at
             FROM decisions GROUP BY case_id HAVING COUNT(*) = 2
         ) d
         JOIN decisions first ON first.case_id = d.case_id AND first.created_at = d.first_at
         JOIN decisions last  ON last.case_id  = d.case_id AND last.created_at  = d.last_at
        WHERE (first.decided_by_role = 'analyst' AND last.decided_by_role IN ('supervisor', 'admin'))
           OR (first.decided_by_role = 'supervisor' AND last.decided_by_role = 'admin')`,
      ),
      TOTAL_TWO_DECISION_CASES,
    );

    // --- append-only triggers ---------------------------------------------
    const victim = one<{ id: string }>("SELECT id FROM audit_events LIMIT 1");
    for (const [label, statement, args] of [
      [
        "UPDATE",
        "UPDATE audit_events SET detail = ? WHERE id = ?",
        ["tampered", victim.id],
      ],
      ["DELETE", "DELETE FROM audit_events WHERE id = ?", [victim.id]],
    ] as const) {
      let threw = false;
      try {
        conn.sqlite.prepare(statement).run(...args);
      } catch {
        threw = true;
      }
      check(`audit_events rejects a raw ${label}`, threw, true);
    }

    // --- rollback ----------------------------------------------------------
    // A stale expectedPriorDecisionId must leave decisions, kyc_cases and
    // audit_events exactly as they were.
    const target = one<{ id: string; status: string; updated_at: string }>(
      "SELECT id, status, updated_at FROM kyc_cases WHERE status = 'open' LIMIT 1",
    );
    const before = {
      decisions: scalar("SELECT COUNT(*) AS n FROM decisions"),
      audit: scalar("SELECT COUNT(*) AS n FROM audit_events"),
      status: target.status,
      updatedAt: target.updated_at,
    };
    let rejected = false;
    try {
      await insertDecision(
        conn,
        {
          caseId: target.id,
          action: "approve",
          reason: "rollback probe",
          actorUserId: "analyst-1",
          actorRole: "analyst",
          auditDetail: "rollback probe",
          expectedPriorDecisionId: "dec-does-not-exist",
        },
        new Date().toISOString(),
      );
    } catch {
      rejected = true;
    }
    const after = one<{ status: string; updated_at: string }>(
      "SELECT status, updated_at FROM kyc_cases WHERE id = ?",
      target.id,
    );
    check("stale prior decision is rejected", rejected, true);
    check(
      "  no decision row written",
      scalar("SELECT COUNT(*) AS n FROM decisions"),
      before.decisions,
    );
    check(
      "  no audit row written",
      scalar("SELECT COUNT(*) AS n FROM audit_events"),
      before.audit,
    );
    check(
      "  case untouched",
      [after.status, after.updated_at],
      [before.status, before.updatedAt],
    );

    // A successful write moves all three tables by exactly one step.
    const committed = await insertDecision(
      conn,
      {
        caseId: target.id,
        action: "approve",
        reason: "verification write",
        actorUserId: "analyst-1",
        actorRole: "analyst",
        auditDetail: "approved with reason: verification write",
        expectedPriorDecisionId: null,
      },
      new Date().toISOString(),
    );
    check(
      "commit adds exactly one decision",
      scalar("SELECT COUNT(*) AS n FROM decisions"),
      before.decisions + 1,
    );
    check(
      "commit adds exactly one audit event",
      scalar("SELECT COUNT(*) AS n FROM audit_events"),
      before.audit + 1,
    );
    check(
      "commit moves the case to the action's status",
      one<{ status: string }>(
        "SELECT status FROM kyc_cases WHERE id = ?",
        target.id,
      )?.status,
      "approved",
    );
    check("commit returns the stored decision", committed.caseId, target.id);
    console.log(
      "\n[verify] the two writes above mutated the dev database; re-run `npm run db:reset` for a pristine copy.",
    );
  } finally {
    conn.sqlite.close();
  }

  if (failures > 0) {
    throw new Error(`[verify] ${failures} check(s) failed.`);
  }
  console.log("[verify] all checks passed.");
}

main().catch((error: unknown) => {
  console.error(
    error instanceof Error ? (error.stack ?? error.message) : error,
  );
  process.exit(1);
});
