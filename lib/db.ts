// lib/db.ts
// Cheap connection factory. Deliberately NOT a module-level singleton: the
// acceptance oracle hands each test file its own throwaway copy of the
// pristine database (contracts/harness-resolver.ts), and a singleton would
// pin every caller to whichever file happened to be opened first.
//
// Ownership: S2a owns this file after S1 merges.

import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import * as schema from "@/db/schema";
import { DB_PATH } from "@/lib/config";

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
  return { db: drizzle(sqlite, { schema }), sqlite };
}
