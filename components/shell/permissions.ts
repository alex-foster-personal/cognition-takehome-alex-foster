import type { Role } from "@/contracts/types";

// Derived from the frozen route map and override rule in
// contracts/CONTRACT.md, so the permissions table in the user menu cannot
// claim an access level the app does not actually enforce.

export const DEMO_ROLE_COOKIE = "demo-role";

// Demo-explainer visibility (components/shell/explainer-provider.tsx). Lives
// here, in a shared non-client module, because a constant exported from a
// "use client" file arrives in server components as a client-reference proxy,
// not a string - the cookie lookup would silently miss.
export const DEMO_EXPLAINERS_COOKIE = "demo-explainers";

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

// Supersede/override policy lives in app/case/_lib/policy.ts (canSupersede,
// canOverride); /access renders its matrix from those predicates directly.
