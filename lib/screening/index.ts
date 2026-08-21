// lib/screening/index.ts
// SENTRY screening seam. The SIGNATURE and the ScreeningResult shape are
// FROZEN by S1 (contracts/ui.contract.md); S2f replaces only the body of
// screenApplicant() with the Moov Watchman client and its fixtures.
//
// contracts/external-systems.contract.md section 3 records SENTRY as
// NOT PLUMBED for this build, so the stub returns `not_run`: no hits, no
// timestamp, and no invented confidence. A UI that renders `not_run` honestly
// is the point - a fake "clear" would assert a screening that never ran.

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

export async function screenApplicant(applicantId: string): Promise<ScreeningResult> {
  return { applicantId, status: "not_run", hits: [] };
}
