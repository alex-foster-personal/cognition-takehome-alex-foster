import type { Role } from "@/contracts/types";

// Derived from the frozen route map and override rule in
// contracts/CONTRACT.md, so the permissions table in the user menu cannot
// claim an access level the app does not actually enforce.

export const DEMO_ROLE_COOKIE = "demo-role";

export const ROLES: readonly Role[] = ["analyst", "supervisor", "admin"];

/**
 * The role a session carries before anyone picks one, and the SINGLE
 * definition of that default.
 *
 * Two modules read this cookie - the shell, to render the signed-in chip, and
 * app/case/_lib/identity.ts, to resolve the acting user for a write - and they
 * previously disagreed: the shell defaulted an absent cookie to `analyst`
 * while the case lane read it as "no identity". A cold visitor therefore saw a
 * signed-in analyst above a decision panel the server had already refused.
 * Both now resolve through this constant, so the identity the UI shows is the
 * identity the server will act on.
 *
 * The default is the LOWEST-privilege role deliberately. This cookie is a demo
 * control, not authentication (KEYSTONE is not plumbed), so refusing to act
 * without it bought no safety - the same visitor can select `admin` from the
 * menu in one click. The control that does carry weight is the role-rank check
 * re-read server-side on every write (app/actions.ts, contracts/CONTRACT.md
 * criteria 2, 3, 7), which is untouched by this default.
 */
export const DEFAULT_DEMO_ROLE: Role = "analyst";

export function isRole(value: unknown): value is Role {
  return (
    typeof value === "string" && (ROLES as readonly string[]).includes(value)
  );
}

/** contracts/CONTRACT.md, "Route map". */
export const ROUTE_MAP: readonly {
  route: string;
  purpose: string;
  roles: readonly Role[];
}[] = [
  {
    route: "/queue",
    purpose: "Filterable case queue",
    roles: ["analyst", "supervisor", "admin"],
  },
  {
    route: "/case/[id]",
    purpose: "Case file, decision panel, per-case audit trail",
    roles: ["analyst", "supervisor", "admin"],
  },
  {
    route: "/audit",
    purpose: "Global audit event log",
    roles: ["supervisor", "admin"],
  },
];

/** Rank encodes criteria 2, 3 and 7: an equal or higher rank may supersede. */
const RANK: Record<Role, number> = { analyst: 1, supervisor: 2, admin: 3 };

export function canOverride(actor: Role, priorDecider: Role): boolean {
  return RANK[actor] >= RANK[priorDecider];
}

export interface Permission {
  capability: string;
  granted: boolean;
  note: string;
}

export function permissionsFor(role: Role): Permission[] {
  const overridable = ROLES.filter((other) => canOverride(role, other));
  return [
    ...ROUTE_MAP.map((entry) => ({
      capability: `Open ${entry.route}`,
      granted: entry.roles.includes(role),
      note: entry.purpose,
    })),
    {
      capability: "Decide a case",
      granted: true,
      note: "Approve, reject or escalate with a mandatory written reason",
    },
    {
      capability: "Override a prior decision",
      granted: overridable.length > 0,
      note:
        overridable.length === ROLES.length
          ? "Any prior decision, including an admin's"
          : `Prior decisions made by: ${overridable.join(", ")}`,
    },
  ];
}
