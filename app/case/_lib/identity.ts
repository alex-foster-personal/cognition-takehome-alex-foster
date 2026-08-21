// Server-derived demo identity for the case lane.
//
// The acting user id and role are read from the `demo-role` cookie through
// next/headers on the server and resolved against the user directory. They are
// never accepted from a client payload: a form field carrying either value is
// a forgery vector (contracts/ui.contract.md section 7), which is why no
// public server action in app/actions.ts takes an actor argument.

import { cookies } from "next/headers";
import type { Role } from "@/contracts/types";
import { listUsers, type User } from "@/lib/data";

export const DEMO_ROLE_COOKIE = "demo-role";

const ROLES: readonly Role[] = ["analyst", "supervisor", "admin"];

/** The configured demo user for each role. */
const ROLE_USER_IDS: Record<Role, string> = {
  analyst: "analyst-1",
  supervisor: "supervisor-1",
  admin: "admin-1",
};

export interface Actor {
  userId: string;
  role: Role;
  name: string;
}

function parseRole(value: string | undefined): Role | null {
  return ROLES.find((role) => role === value) ?? null;
}

export async function readDemoRole(): Promise<Role | null> {
  const store = await cookies();
  return parseRole(store.get(DEMO_ROLE_COOKIE)?.value);
}

/**
 * The acting identity, or `null` when the cookie is absent, carries an unknown
 * role, or names a role no directory user holds. A null actor is a refusal,
 * not a default: the page renders every mutating control disabled and the
 * server actions reject.
 */
export async function resolveActor(): Promise<Actor | null> {
  const role = await readDemoRole();
  if (role === null) return null;

  const users = await listUsers();
  const holdsRole = (user: User) => user.role === role;
  const configured = users.find((user) => user.id === ROLE_USER_IDS[role] && holdsRole(user));
  // The configured id is the seed's; a directory that does not carry it still
  // resolves deterministically rather than granting an unlisted identity.
  const user =
    configured ??
    users
      .filter(holdsRole)
      .sort((a, b) => a.id.localeCompare(b.id))
      .at(0);

  return user ? { userId: user.id, role: user.role, name: user.name } : null;
}
