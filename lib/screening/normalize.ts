// lib/screening/normalize.ts
// Maps a parsed Watchman response onto the frozen ScreeningResult from
// contracts/ui.contract.md section 8.
//
// The mapping is deliberately narrow. ScreeningHit carries exactly four
// fields, and every one of them is copied from something Watchman returned:
//
//   matchedName <- entity.name
//   score       <- entity.match                  (Watchman's 0.0-1.0 score, verbatim)
//   sourceList  <- entity.sourceList             (e.g. "us_ofac")
//   program     <- entity.sanctionsInfo.programs, else entity.sourceData.program
//                  (SDN records carry the programmes in sourceData and leave
//                   sanctionsInfo null; omitted when Watchman sends neither)
//
// Nothing is derived, rounded, relabelled or scored again here. There is no
// "confidence" field because Watchman does not return one, and inventing a
// confidence for a sanctions match is exactly the kind of number a reviewer
// would act on and should never have been shown.

import type { WatchmanSearchResponse } from "./watchman-response";
import type { ScreeningHit, ScreeningResult } from "./index";

/**
 * ScreeningHit.sourceList is non-optional in the frozen contract, so a match
 * without one has no honest rendering: a placeholder like "unspecified" reads
 * as a list name. A qualifying match Watchman cannot attribute to a list is a
 * response we do not understand, and is raised rather than displayed.
 */
function requireSourceList(sourceList: string | undefined, name: string): string {
  if (sourceList === undefined || sourceList === "") {
    throw new Error(`Watchman returned a qualifying match for ${name} with no sourceList`);
  }
  return sourceList;
}

/** Applied identically to live and replayed responses; see config.DEFAULT_MIN_MATCH. */
export function toHits(response: WatchmanSearchResponse, minMatch: number): ScreeningHit[] {
  return response.entities
    .filter((candidate) => candidate.match >= minMatch)
    .map((candidate) => {
      // Whichever block actually carries programmes: an empty sanctionsInfo
      // list must not shadow the sourceData one, or a designation goes unshown.
      const programs = [
        candidate.sanctionsInfo?.programs,
        candidate.sourceData?.program,
      ]
        .find((list) => list?.some((p) => p !== ""))
        ?.filter((p) => p !== "") ?? [];
      const hit: ScreeningHit = {
        matchedName: candidate.name,
        score: candidate.match,
        sourceList: requireSourceList(candidate.sourceList, candidate.name),
      };
      // Watchman can list several programs for one designation (SDGT, IRGC).
      // Joining is presentation, not interpretation; dropping all but the
      // first would hide a designation the analyst is entitled to see.
      if (programs.length > 0) hit.program = programs.join(", ");
      return hit;
    })
    .sort((a, b) => b.score - a.score);
}

export function toScreeningResult(
  applicantId: string,
  response: WatchmanSearchResponse,
  minMatch: number,
  screenedAt: string,
): ScreeningResult {
  const hits = toHits(response, minMatch);
  return {
    applicantId,
    status: hits.length > 0 ? "hit" : "clear",
    hits,
    screenedAt,
  };
}
