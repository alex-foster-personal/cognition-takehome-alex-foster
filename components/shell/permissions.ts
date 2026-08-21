import type { Role } from "@/contracts/types";

// Derived from the frozen route map and override rule in
// contracts/CONTRACT.md, so the permissions table in the user menu cannot
// claim an access level the app does not actually enforce.

export const DEMO_ROLE_COOKIE = "demo-role";

export const ROLES: readonly Role[] = ["analyst", "supervisor", "admin"];

export function isRole(value: unknown): value is Role {
  return typeof value === "string" && (ROLES as readonly string[]).includes(value);
}

/** contracts/CONTRACT.md, "Route map". */
export const ROUTE_MAP: readonly { route: string; purpose: string; roles: readonly Role[] }[] = [
  { route: "/queue", purpose: "Filterable case queue", roles: ["analyst", "supervisor", "admin"] },
  {
    route: "/case/[id]",
    purpose: "Case file, decision panel, per-case audit trail",
    roles: ["analyst", "supervisor", "admin"],
  },
  { route: "/audit", purpose: "Global audit event log", roles: ["supervisor", "admin"] },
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
