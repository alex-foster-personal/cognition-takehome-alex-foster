// lib/role-policy.ts
// THE role-rank rule, in one place.
//
// It used to live in two: app/case/_lib/policy.ts, which the server actions
// call, and an inline comparison inside createSqliteBackend.decideCase, which
// is what the acceptance oracle calls. Two hand-copied implementations of one
// contract rule, and only the oracle's copy was asserted - so deleting the
// check in app/actions.ts left the whole suite green while an analyst could
// supersede a supervisor through the UI. Both paths now call this module, and
// tests/authorization.test.ts drives the server action itself.
//
// Lives in lib/ rather than app/ because lib must not import from app
// (.dependency-cruiser.cjs, gated at zero violations).

import type { Role } from "@/contracts/types";

/**
 * Re-exported so code OUTSIDE the KYC lane - the refunds app in lib/refunds.ts
 * and its screens - depends on the platform's role module rather than reaching
 * into contracts/. contracts/ is the frozen KYC acceptance boundary; it has
 * nothing to say about refunds, and a second app hanging off it would make the
 * two look coupled when only the identity model is shared.
 */
export type { Role };

export const ROLE_RANK: Record<Role, number> = {
  analyst: 1,
  supervisor: 2,
  admin: 3,
};

/**
 * Higher rank supersedes lower rank; equal rank may re-decide; lower rank may
 * not touch a higher rank's decision. CONTRACT.md criteria 2 and 3 generalised
 * to admin, matching criterion 7's broader statement.
 */
export function canSupersede(
  actingRole: Role,
  priorRole: Role | null,
): boolean {
  if (priorRole === null) return true;
  return ROLE_RANK[actingRole] >= ROLE_RANK[priorRole];
}

/**
 * Supervisor-rank capabilities: unlocking an override on a decided case, and
 * (re)assigning a case. Enforced server-side in app/actions.ts and merely
 * explained in the UI.
 */
export function canOverride(role: Role): boolean {
  return ROLE_RANK[role] >= ROLE_RANK.supervisor;
}
