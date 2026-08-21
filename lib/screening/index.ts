// lib/screening/index.ts
// SENTRY screening seam. The SIGNATURE and the ScreeningResult shape are
// FROZEN by S1 (contracts/ui.contract.md section 8) and are unchanged here:
// S2f replaces only the body of screenApplicant(), so the case page that
// consumes it needs no edit.
//
// Behind the seam sits a self-hosted Moov Watchman instance searching the
// public OFAC SDN list. Two modes, one flag:
//
//   fixture (default) - replays a captured Watchman response from
//                       fixtures/watchman/ through the same parser and
//                       normalizer live mode uses. No network call.
//   live              - SENTRY_LIVE_SCREENING=1 plus WATCHMAN_BASE_URL. The
//                       only path in this repo that opens a socket.
//
// `not_run` remains a first-class answer: no fixture and no live mode means no
// screening happened, and saying `clear` there would assert a check that never
// ran. contracts/external-systems.contract.md section 3 lists SENTRY as NOT
// PLUMBED at the estate level - that remains true of adjudication state, which
// this lane deliberately does not represent.

import { getApplicantContext } from "@/lib/data";

import { resolveScreeningConfig } from "./config";
import { findFixture } from "./fixtures";
import { toScreeningResult } from "./normalize";
import { searchPerson } from "./watchman-client";

/** A single watchlist match. Only fields the upstream actually returns. */
export interface ScreeningHit {
  matchedName: string;
  score: number;
  sourceList: string;
  /** Sanctions program or designation, when the upstream supplies one. */
  program?: string;
}

export interface ScreeningResult {
  applicantId: string;
  status: "not_run" | "clear" | "hit";
  hits: readonly ScreeningHit[];
  /** ISO 8601. Absent when no screening has run. */
  screenedAt?: string;
}

const NOT_RUN = (applicantId: string): ScreeningResult => ({
  applicantId,
  status: "not_run",
  hits: [],
});

export async function screenApplicant(applicantId: string): Promise<ScreeningResult> {
  const { applicant } = await getApplicantContext(applicantId);
  // An unknown applicant has not been screened; it has not been cleared either.
  if (!applicant) return NOT_RUN(applicantId);

  const config = resolveScreeningConfig();

  if (config.mode === "fixture") {
    const fixture = await findFixture(applicant.fullName);
    if (!fixture) return NOT_RUN(applicantId);
    // A fixture that was never captured from a running Watchman is not
    // evidence of anything; it reads as `not_run` unless explicitly opted into.
    if (!fixture.envelope.verified && !config.allowUnverifiedFixtures) return NOT_RUN(applicantId);
    // `screenedAt` is the capture instant, not now: replaying a February
    // capture today does not mean the party was screened today.
    return toScreeningResult(applicantId, fixture.parsed, config.minMatch, fixture.envelope.capturedAt);
  }

  const response = await searchPerson({
    baseUrl: config.baseUrl,
    name: applicant.fullName,
    limit: config.limit,
    timeoutMs: config.timeoutMs,
  });
  return toScreeningResult(applicantId, response, config.minMatch, new Date().toISOString());
}
