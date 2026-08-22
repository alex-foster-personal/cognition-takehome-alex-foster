import type { Role } from "@/contracts/types";
import { formatRole } from "@/lib/display";

// Shared restricted-view notice.
//
// Presentational ONLY, on purpose. It does not read cookies, does not decide
// access, takes no children, and fetches nothing: the enforcement boundary is
// the server (contracts/CONTRACT.md criterion 7; the audit page's
// decide-then-load gate in components/audit/verify-access.ts), and a
// component that both decides and renders would invite lanes to treat the UI
// as the boundary. A caller that has already decided access renders this
// instead of the protected content.

export interface RestrictedViewProps {
  allowed: readonly Role[];
  /** The role the request actually carried; null when no valid role cookie. */
  role?: Role | null;
}

export function RestrictedView({
  allowed,
  role,
}: RestrictedViewProps): React.ReactNode {
  const roles = allowed.map(formatRole).join(" and ");
  return (
    <div className="surface-panel" role="note">
      <p className="notation text-content-secondary">RESTRICTED</p>
      <h1 className="mt-[var(--space-50)] text-[24px] font-semibold tracking-tight">
        {allowed.length === 0
          ? "This view is not available to any role in this deployment"
          : `The audit log is open to ${roles} roles`}
      </h1>
      <p className="label-text mt-[var(--space-100)] font-normal">
        You are signed in as {role ? formatRole(role).toLowerCase() : "no role"}
        . Switch roles in the header to view it.
      </p>
    </div>
  );
}
