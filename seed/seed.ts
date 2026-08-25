// seed/seed.ts
// Inserts the deterministic dataset produced by seed/generate.ts.
//
// The signature is fixed by tests/setup/global-setup.ts, which calls
// `runSeed({ db, sqlite, includeAcceptanceAnchors: true })` and asserts on
// `summary.counts.kyc_cases`. The caller owns the connection: this function
// neither opens nor closes it.

import type Database from "better-sqlite3";

import { applyAuditTriggers } from "@/db/apply-triggers";
import {
  applicants,
  auditEvents,
  decisions,
  kycCases,
  users,
} from "@/db/schema";
import type { DbConnection } from "@/lib/db";
import { generateSeedData } from "@/seed/generate";
import {
  readRefundCounts,
  seedRefunds,
  type RefundSeedCounts,
} from "@/seed/refunds-seed";

export interface SeedCounts {
  users: number;
  applicants: number;
  kyc_cases: number;
  decisions: number;
  audit_events: number;
}

export interface RunSeedOptions {
  db: DbConnection["db"];
  sqlite: DbConnection["sqlite"];
  /**
   * Repurposes six generated cases as the fixed ids the acceptance oracle
   * addresses by name. Row counts are identical either way, so the dev seed
   * runs with this off and keeps the generated ids.
   */
  includeAcceptanceAnchors?: boolean;
}

/** SQLite's default variable limit is 32766; stay well under it per insert. */
const CHUNK_SIZE = 200;

function chunk<T>(rows: readonly T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let index = 0; index < rows.length; index += size) {
    chunks.push(rows.slice(index, index + size));
  }
  return chunks;
}

export async function runSeed({
  db,
  sqlite,
  includeAcceptanceAnchors = false,
}: RunSeedOptions): Promise<{
  counts: SeedCounts;
  refundCounts: RefundSeedCounts;
}> {
  const data = generateSeedData(includeAcceptanceAnchors);
  // Held outside the transaction closure so the verification below can read it.
  let seededRefunds: RefundSeedCounts | null = null;

  // One transaction for the whole dataset: a half-seeded database is worse
  // than an empty one, and the audit triggers make a partial state
  // un-cleanable by hand.
  const insertAll = sqlite.transaction(() => {
    // `audit_events` is append-only by trigger, so clearing it means lifting
    // the triggers for the length of the seed and putting them back before
    // the transaction commits. Seeding is the one writer allowed to do this,
    // and it is why the check runs again at the end.
    sqlite.exec(
      "DROP TRIGGER IF EXISTS audit_events_no_update; DROP TRIGGER IF EXISTS audit_events_no_delete;",
    );
    db.delete(auditEvents).run();
    // Child tables first so the foreign keys hold at every step.
    db.delete(decisions).run();
    db.delete(kycCases).run();
    db.delete(applicants).run();
    db.delete(users).run();

    for (const rows of chunk(data.users, CHUNK_SIZE))
      db.insert(users).values(rows).run();
    for (const rows of chunk(data.applicants, CHUNK_SIZE))
      db.insert(applicants).values(rows).run();
    for (const rows of chunk(data.cases, CHUNK_SIZE))
      db.insert(kycCases).values(rows).run();
    for (const rows of chunk(data.decisions, CHUNK_SIZE))
      db.insert(decisions).values(rows).run();
    for (const rows of chunk(data.auditEvents, CHUNK_SIZE)) {
      db.insert(auditEvents).values(rows).run();
    }
    applyAuditTriggers(sqlite);

    // The second app on this scaffold seeds inside the SAME transaction, so a
    // failure in either dataset leaves the database untouched rather than
    // half-populated. Its rows are in its own three tables and cannot move a
    // single count seed/ODDITIES.md pins.
    seededRefunds = seedRefunds(db, sqlite);
  });
  insertAll();

  const counts = readCounts(sqlite);
  const expected: SeedCounts = {
    users: data.users.length,
    applicants: data.applicants.length,
    kyc_cases: data.cases.length,
    decisions: data.decisions.length,
    audit_events: data.auditEvents.length,
  };
  for (const table of Object.keys(expected) as (keyof SeedCounts)[]) {
    if (counts[table] !== expected[table]) {
      throw new Error(
        `[seed] ${table}: generated ${expected[table]} rows but the database holds ${counts[table]}.`,
      );
    }
  }
  if (seededRefunds === null) {
    throw new Error(
      "[seed] the refunds seed did not run inside the transaction.",
    );
  }
  const expectedRefunds: RefundSeedCounts = seededRefunds;
  const refundCounts = readRefundCounts(sqlite);
  for (const table of Object.keys(
    expectedRefunds,
  ) as (keyof RefundSeedCounts)[]) {
    if (refundCounts[table] !== expectedRefunds[table]) {
      throw new Error(
        `[seed] ${table}: generated ${expectedRefunds[table]} rows but the database holds ${refundCounts[table]}.`,
      );
    }
  }

  return { counts, refundCounts };
}

export function readCounts(sqlite: Database.Database): SeedCounts {
  const count = (table: string): number =>
    (
      sqlite.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get() as {
        n: number;
      }
    ).n;
  return {
    users: count("users"),
    applicants: count("applicants"),
    kyc_cases: count("kyc_cases"),
    decisions: count("decisions"),
    audit_events: count("audit_events"),
  };
}
