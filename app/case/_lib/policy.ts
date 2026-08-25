// Role-rank policy for decisions. Owned by the caller, not by the write seam
// (contracts/ui.contract.md section 7: WriteErrorCode has no role member on
// purpose, so an unauthorised call must never reach the seam).
//
// The rank rule itself lives in lib/role-policy.ts so that the server actions
// and the oracle's backend cannot drift apart; this module re-exports it and
// adds the copy helpers the refusal messages need.

import type { Role } from "@/contracts/types";
import { formatRole } from "@/lib/display";

export { ROLE_RANK, canOverride, canSupersede } from "@/lib/role-policy";

/** `an analyst`, `a supervisor` - so the refusal copy reads as English. */
export function roleWithArticle(role: Role): string {
  return `${role === "analyst" || role === "admin" ? "an" : "a"} ${formatRole(role).toLowerCase()}`;
}

export function capitalise(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}
