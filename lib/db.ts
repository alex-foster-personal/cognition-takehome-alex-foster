// lib/db.ts
// Cheap connection factory. Deliberately NOT a module-level singleton: the
// acceptance oracle hands each test file its own throwaway copy of the
// pristine database (contracts/harness-resolver.ts), and a singleton would
// pin every caller to whichever file happened to be opened first.

import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import * as schema from "@/db/schema";
import { DB_PATH, TEST_DB_PATH } from "@/lib/config";

export interface DbConnection {
  db: ReturnType<typeof drizzle<typeof schema>>;
  sqlite: Database.Database;
}

/**
 * Open a new SQLite connection and its drizzle wrapper. The caller owns the
 * connection and is responsible for closing it.
 */
export function createDbConnection(dbPath: string = DB_PATH): DbConnection {
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  const sqlite = new Database(dbPath);
  sqlite.pragma("journal_mode = WAL");
  sqlite.pragma("foreign_keys = ON");
  // Vitest runs test files in parallel workers against copies of the same
  // database, and `next dev` renders concurrently: without a busy timeout a
  // writer that meets a held lock fails immediately with SQLITE_BUSY instead
  // of waiting the few milliseconds the other writer needs.
  sqlite.pragma("busy_timeout = 5000");
  return { db: drizzle(sqlite, { schema }), sqlite };
}

/**
 * A private, throwaway copy of the pristine test database built once per run by
 * tests/setup/global-setup.ts. Every consumer that opens a database under
 * vitest takes one of these rather than sharing the pristine file, so a write
 * in one test file can never be observed by another - vitest's per-file module
 * isolation would otherwise be defeated by a single persisted SQLite file.
 *
 * Fails loudly when the pristine file is absent: better-sqlite3 would happily
 * create an empty database instead, turning a setup failure into a confusing
 * "no such table" from the first query.
 */
export function copyPristineTestDb(): string {
  if (!fs.existsSync(TEST_DB_PATH)) {
    throw new Error(
      `lib/db.ts: no pristine test database at ${TEST_DB_PATH}. ` +
        "tests/setup/global-setup.ts builds it; it must run before any test opens a connection.",
    );
  }
  const dir = path.dirname(TEST_DB_PATH);
  const base = path.basename(TEST_DB_PATH, ".db");
  const perFilePath = path.join(
    dir,
    `${base}.${process.pid}.${randomUUID()}.db`,
  );
  fs.copyFileSync(TEST_DB_PATH, perFilePath);
  return perFilePath;
}

/**
 * Which database the application's long-lived connection (lib/data.ts) opens.
 *
 * Explicit precedence, no silent fallback:
 *   1. KYC_DB_PATH, when set - the container and any operator override.
 *   2. Under vitest, a private copy of the seeded oracle database. Lane suites
 *      outside tests/acceptance/ reach the data seam directly (S2f's
 *      screenApplicant -> getApplicantContext), and without this they would
 *      open the *dev* database, which need not exist on a clean checkout.
 *   3. Otherwise the dev/demo database written by `npm run db:reset`.
 */
export function resolveAppDbPath(): string {
  const override = process.env.KYC_DB_PATH?.trim();
  if (override) return override;
  if (process.env.VITEST) return copyPristineTestDb();
  return DB_PATH;
}
