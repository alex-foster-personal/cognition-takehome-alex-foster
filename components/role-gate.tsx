import type { Role } from "@/contracts/types";
import { formatRole } from "@/lib/display";

// Shared restricted-view notice. FROZEN after S1.
//
// Presentational ONLY, on purpose. It does not read cookies, does not decide
// access, takes no children, and fetches nothing: the enforcement boundary is
// the server action (contracts/CONTRACT.md criterion 7), and a component that
// both decides and renders would invite lanes to treat the UI as the boundary.
// A caller that has already decided access renders this instead of the
// protected content.

export interface RestrictedViewProps {
  allowed: readonly Role[];
}

export function RestrictedView({ allowed }: RestrictedViewProps): React.ReactNode {
  const roles = allowed.map(formatRole).join(", ");
  return (
    <div className="surface-panel" role="note">
      <p className="label-text">Restricted</p>
      <p className="mt-[var(--space-100)]">
        {allowed.length === 0
          ? "This view is not available to any role in this deployment."
          : `This view is available to: ${roles}.`}
      </p>
    </div>
  );
}
