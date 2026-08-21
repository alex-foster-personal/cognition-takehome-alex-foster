// lib/screening/capture.ts
// Capture tool: calls a live Watchman and writes the raw response to
// fixtures/watchman/ as a verified capture envelope.
//
//   SENTRY_LIVE_SCREENING=1 WATCHMAN_BASE_URL=http://127.0.0.1:8084 \
//     npx tsx lib/screening/capture.ts "Ingrid Testperson" "Nicolas Maduro"
//
// It refuses to run without the live flag, so the capture path and the
// application's live path are gated by the same switch. The body is written
// verbatim: this file never edits, prunes, or reformats what Watchman said.
//
// The container itself runs on a remote host (prompt R2); this tool only needs
// a reachable base URL, e.g. an SSH port-forward to that host.

import { createHash } from "node:crypto";
import { readFile, mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";

import { LIVE_FLAG, resolveScreeningConfig } from "./config";
import { FIXTURE_DIR, fixtureKey, type CaptureEnvelope } from "./fixtures";
import { fetchRawSearch } from "./watchman-client";

/** Stable, collision-resistant discriminator derived from the replay key. */
function digest(name: string): string {
  return createHash("sha256").update(fixtureKey(name)).digest("hex").slice(0, 8);
}

function slug(name: string): string {
  const ascii = name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  // Non-Latin names slugify to nothing; a hash keeps the filename unique
  // without transliterating a name into something it is not.
  return ascii === "" ? `name-${digest(name)}` : ascii;
}

async function queryNameOf(file: string): Promise<string | null> {
  try {
    const parsed: unknown = JSON.parse(await readFile(file, "utf8"));
    const queryName = (parsed as { queryName?: unknown }).queryName;
    return typeof queryName === "string" ? queryName : null;
  } catch {
    return null;
  }
}

/**
 * Filename for a capture. The slug is lossy where the replay key is not -
 * "Anne-Marie" and "Anne Marie" are two people to `fixtureKey` but one slug -
 * so a slug already taken by a different party gets a hash suffix rather than
 * overwriting them. Silently clobbering a capture would screen that party as
 * `not_run`: a sanctions check reported as never run because of a filename.
 */
export async function fixtureFile(name: string, dir: string = FIXTURE_DIR): Promise<string> {
  const preferred = path.join(dir, `${slug(name)}.json`);
  const occupant = await queryNameOf(preferred);
  if (occupant === null || fixtureKey(occupant) === fixtureKey(name)) return preferred;
  return path.join(dir, `${slug(name)}-${digest(name)}.json`);
}

export async function captureName(name: string, provenance: string): Promise<string> {
  const config = resolveScreeningConfig();
  if (config.mode !== "live") {
    throw new Error(`capture requires ${LIVE_FLAG}=1; refusing to write a fixture from replayed data`);
  }

  const capture = await fetchRawSearch({
    baseUrl: config.baseUrl,
    name,
    limit: config.limit,
    timeoutMs: config.timeoutMs,
  });

  const envelope: CaptureEnvelope = {
    queryName: name,
    capturedAt: new Date().toISOString(),
    verified: true,
    provenance,
    request: { url: capture.url },
    response: capture.body,
  };

  await mkdir(FIXTURE_DIR, { recursive: true });
  const file = await fixtureFile(name);
  await writeFile(file, `${JSON.stringify(envelope, null, 2)}\n`, "utf8");
  // The placeholder this capture replaces keys to the same name; leaving it on
  // disk would mean two envelopes for one party.
  await rm(file.replace(/\.json$/, ".unverified.json"), { force: true });
  return file;
}

async function main(): Promise<void> {
  const names = process.argv.slice(2);
  if (names.length === 0) {
    throw new Error('usage: npx tsx lib/screening/capture.ts "<applicant name>" [...]');
  }
  const provenance =
    process.env.SENTRY_CAPTURE_PROVENANCE ??
    "live capture from self-hosted Moov Watchman (OFAC SDN); set SENTRY_CAPTURE_PROVENANCE to record version and list date";

  for (const name of names) {
    const file = await captureName(name, provenance);
    process.stdout.write(`captured ${JSON.stringify(name)} -> ${file}\n`);
  }
}

if (process.argv[1] && import.meta.url === `file://${path.resolve(process.argv[1])}`) {
  main().catch((error: unknown) => {
    process.stderr.write(`${String(error)}\n`);
    process.exitCode = 1;
  });
}
