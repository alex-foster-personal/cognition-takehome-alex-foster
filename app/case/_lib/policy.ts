// Role-rank policy for decisions. Owned by the caller, not by the write seam
// (contracts/ui.contract.md section 7: WriteErrorCode has no role member on
// purpose, so an unauthorised call must never reach the seam).
//
// Higher rank supersedes lower rank; equal rank may re-decide; lower rank may
// not touch a higher rank's decision. That is CONTRACT.md criteria 2 and 3
// generalised to admin, matching criterion 7's broader statement.

import type { Role } from "@/contracts/types";
import { formatRole } from "@/lib/display";

export const ROLE_RANK: Record<Role, number> = {
  analyst: 1,
  supervisor: 2,
  admin: 3,
};

export function canSupersede(
  actingRole: Role,
  priorRole: Role | null,
): boolean {
  if (priorRole === null) return true;
  return ROLE_RANK[actingRole] >= ROLE_RANK[priorRole];
}

/**
 * Supervisor-rank capabilities: unlocking an override on a decided case, and
 * (re)assigning a case. One rank comparison, same convention as canSupersede,
 * enforced server-side in app/actions.ts and merely explained in the UI.
 */
export function canOverride(role: Role): boolean {
  return ROLE_RANK[role] >= ROLE_RANK.supervisor;
}

/** `an analyst`, `a supervisor` - so the refusal copy reads as English. */
export function roleWithArticle(role: Role): string {
  return `${role === "analyst" || role === "admin" ? "an" : "a"} ${formatRole(role).toLowerCase()}`;
}

export function capitalise(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}
