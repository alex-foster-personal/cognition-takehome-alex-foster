// lib/screening/fixtures.ts
// Fixture replay: the default screening path.
//
// A fixture is a captured Watchman response, stored verbatim under
// fixtures/watchman/, wrapped in an envelope that records where it came from.
// Replay feeds that stored body through the same parser and the same
// normalizer live mode uses, so replay cannot drift into a second, friendlier
// implementation of the mapping.
//
// KEYING (contract note, prompt R12): captures are keyed by NORMALISED
// APPLICANT NAME, not by applicant id. Applicant ids are not stable across the
// two datasets this seam runs against - S1's 40-row in-memory fixture
// (app-0001..app-0021) and S2a's 1,161-row seed assign different people to the
// same id - whereas the name is what actually gets screened. Watchman searches
// a name; keying the capture by anything else would only pretend otherwise.

import { readFile, readdir } from "node:fs/promises";
import path from "node:path";

import { parseSearchResponse, type WatchmanSearchResponse } from "./watchman-response";

export const FIXTURE_DIR = path.join(process.cwd(), "fixtures", "watchman");

export interface CaptureEnvelope {
  /** The name sent to Watchman; the replay key derives from this. */
  queryName: string;
  /** ISO 8601 instant the capture was taken. Replayed as `screenedAt`. */
  capturedAt: string;
  /**
   * false = this body was NOT captured from a running Watchman. Unverified
   * fixtures exist so the mapping can be tested before the remote container is
   * reachable; they are labelled, listed in fixtures/watchman/README.md, and
   * must be replaced by real captures before any demo claims live provenance.
   */
  verified: boolean;
  /** Free text: Watchman version, host, list refresh date, or the reason it is unverified. */
  provenance: string;
  request: { url: string };
  /** Raw Watchman `/v2/search` body, unedited. */
  response: unknown;
}

/**
 * NFKC + case fold + whitespace collapse. The seeded applicant set is
 * deliberately multi-script (see seed/ODDITIES.md), so byte equality is not a
 * usable key: the same Vietnamese or Korean name can arrive pre-composed or
 * decomposed and must land on the same capture.
 */
export function fixtureKey(name: string): string {
  return name.normalize("NFKC").trim().replace(/\s+/g, " ").toLowerCase();
}

function isEnvelope(value: unknown): value is CaptureEnvelope {
  if (typeof value !== "object" || value === null) return false;
  const record = value as Record<string, unknown>;
  return (
    typeof record.queryName === "string" &&
    typeof record.capturedAt === "string" &&
    typeof record.verified === "boolean" &&
    typeof record.provenance === "string" &&
    "response" in record
  );
}

export interface LoadedFixture {
  envelope: CaptureEnvelope;
  parsed: WatchmanSearchResponse;
  file: string;
}

const cache = new Map<string, Map<string, LoadedFixture>>();

/** Reads every capture once per directory per process. Call `clearFixtureCache()` in tests. */
export async function loadFixtures(dir: string = FIXTURE_DIR): Promise<Map<string, LoadedFixture>> {
  const cached = cache.get(dir);
  if (cached) return cached;

  const loaded = new Map<string, LoadedFixture>();
  let files: string[];
  try {
    files = (await readdir(dir)).filter((file) => file.endsWith(".json"));
  } catch {
    // No fixture directory yet: every applicant resolves to `not_run`, which
    // is the honest answer for "no screening has been captured for this party".
    cache.set(dir, loaded);
    return loaded;
  }

  for (const file of files.sort()) {
    const full = path.join(dir, file);
    const envelope: unknown = JSON.parse(await readFile(full, "utf8"));
    if (!isEnvelope(envelope)) {
      throw new Error(`${full}: not a Watchman capture envelope (see lib/screening/fixtures.ts)`);
    }
    const key = fixtureKey(envelope.queryName);
    const existing = loaded.get(key);
    if (existing) {
      // A real capture supersedes a placeholder for the same name: an operator
      // who captures over `<name>.unverified.json` should get the live answer,
      // not an exception that takes every other applicant's screening down
      // with it. Two captures of equal standing stay an error.
      if (existing.envelope.verified === envelope.verified) {
        throw new Error(`${full}: duplicate capture for ${JSON.stringify(envelope.queryName)}`);
      }
      if (existing.envelope.verified) continue;
    }
    loaded.set(key, { envelope, parsed: parseSearchResponse(envelope.response), file });
  }

  cache.set(dir, loaded);
  return loaded;
}

export function clearFixtureCache(): void {
  cache.clear();
}

export async function findFixture(name: string, dir?: string): Promise<LoadedFixture | null> {
  const fixtures = await loadFixtures(dir);
  return fixtures.get(fixtureKey(name)) ?? null;
}
