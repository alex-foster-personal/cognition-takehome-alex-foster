// The audit lane's access rule, extracted so it can be tested rather than
// trusted by inspection.
//
// The reference build's bug was ordering, not markup: it fetched the trail and
// then hid it behind a client gate, so the RSC payload carried actor ids and
// decision reasons to readers who were never allowed to see them. Ordering is
// invisible in a rendered page, so the rule lives here as one function that
// takes the loader as an argument and is the only thing allowed to call it.
// `components/audit/verify-access.spy.mts` runs it with a counting spy and
// fails the build if a disallowed role ever reaches the loader.

import type { Role } from "@/contracts/types";

/** Roles allowed to read the global audit log (contracts/CONTRACT.md §routes). */
export const AUDIT_ROLES: readonly Role[] = ["supervisor", "admin"];

const ROLE_VALUES: readonly Role[] = ["analyst", "supervisor", "admin"];

/** Absent, empty and unrecognised cookie values are unauthorised, not a default role. */
export function parseRole(value: string | undefined): Role | null {
  return ROLE_VALUES.find((role) => role === value) ?? null;
}

export function isAuditRole(role: Role | null): boolean {
  return role !== null && AUDIT_ROLES.includes(role);
}

export type AuditAccess<Data> =
  | { allowed: false; role: Role | null; data: null }
  | { allowed: true; role: Role; data: Data };

/**
 * Decide first, load second. `load` is invoked if and only if the cookie value
 * resolves to a role in `AUDIT_ROLES`; every other path returns before any
 * protected data exists to leak.
 */
export async function loadIfAuditRole<Data>(
  cookieValue: string | undefined,
  load: () => Promise<Data>,
): Promise<AuditAccess<Data>> {
  const role = parseRole(cookieValue);
  if (!isAuditRole(role)) {
    return { allowed: false, role, data: null };
  }
  return { allowed: true, role: role as Role, data: await load() };
}
