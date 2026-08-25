import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import type { Role } from "@/contracts/types";
import { canOverride, canSupersede } from "@/app/case/_lib/policy";
import { isAuditRole } from "@/components/audit/verify-access";
import {
  DEFAULT_DEMO_ROLE,
  DEMO_ROLE_COOKIE,
  isRole,
  ROLES,
  ROUTE_MAP,
} from "@/components/shell/permissions";
import { listUsers } from "@/lib/data";
import { formatRole } from "@/lib/display";

// My permissions, as a full-page all-roles matrix.
//
// Every cell is computed by calling the same predicate the server actually
// enforces with - `canSupersede`, `canOverride`, the audit lane's
// decide-then-load role check, the frozen route map. It is a derived view,
// not a hand-written matrix, so it cannot quietly disagree with the
// behaviour. A permissions page that has drifted from the code is worse than
// none: it is a confident wrong answer.

export const metadata: Metadata = { title: "My permissions - Meridian" };

interface AccessRow {
  capability: string;
  allowed: (role: Role) => boolean;
  /** Where the application checks this permission. */
  enforcedAt: string;
}

const ACCESS_ROWS: AccessRow[] = [
  ...ROUTE_MAP.map((entry) => ({
    capability: `Open ${entry.route} (${entry.purpose.toLowerCase()})`,
    allowed: (role: Role) => entry.roles.includes(role),
    enforcedAt:
      entry.route === "/audit"
        ? "components/audit/verify-access.ts, decide-then-load"
        : "contracts/CONTRACT.md route map, all roles",
  })),
  {
    capability: "Record a first decision on a case",
    allowed: (role) => canSupersede(role, null),
    enforcedAt: "app/actions.ts, decideCaseAction",
  },
  {
    capability: "Supersede an analyst's decision",
    allowed: (role) => canSupersede(role, "analyst"),
    enforcedAt: "app/case/_lib/policy.ts, canSupersede",
  },
  {
    capability: "Supersede a supervisor's decision",
    allowed: (role) => canSupersede(role, "supervisor"),
    enforcedAt: "app/case/_lib/policy.ts, canSupersede",
  },
  {
    capability: "Supersede an admin's decision",
    allowed: (role) => canSupersede(role, "admin"),
    enforcedAt: "app/case/_lib/policy.ts, canSupersede",
  },
  {
    capability: "Assign or reassign a case",
    allowed: (role) => canOverride(role),
    enforcedAt: "app/actions.ts, assignCaseAction",
  },
  {
    capability: "Read the global audit log",
    allowed: (role) => isAuditRole(role),
    enforcedAt: "app/audit/page.tsx, server-side before fetch",
  },
];

const MATRIX_GRID =
  "access-matrix-row grid grid-cols-[minmax(0,1fr)_5rem_5rem_5rem_16rem] items-center gap-4";

export default async function AccessPage() {
  const cookieValue = (await cookies()).get(DEMO_ROLE_COOKIE)?.value;
  const role: Role = isRole(cookieValue) ? cookieValue : DEFAULT_DEMO_ROLE;
  const user =
    (await listUsers()).find((candidate) => candidate.role === role) ?? null;

  return (
    <div className="mx-auto max-w-[1180px] px-6 py-4">
      <header className="mb-[var(--space-200)]">
        <p className="notation text-content-secondary">ACCESS</p>
        <h1 className="mt-[var(--space-50)]">My permissions</h1>
        <p className="label-text mt-[var(--space-100)] max-w-2xl font-normal">
          Signed in as{" "}
          <span className="font-semibold text-content-primary">
            {user?.name ?? `Unknown ${formatRole(role).toLowerCase()}`}
          </span>{" "}
          {user ? (
            <>
              (<span className="font-mono">{user.id}</span>, {formatRole(role)})
            </>
          ) : (
            <>({formatRole(role)})</>
          )}
          .{" "}
          <span data-demo-note="">
            Every row is computed from the predicate the server enforces with,
            so this table cannot drift from what the app will actually let you
            do.
          </span>
        </p>
      </header>

      <div className="border border-separator-secondary bg-surface-primary">
        <div
          className={`${MATRIX_GRID} border-b border-separator-secondary px-[var(--space-150)] py-[var(--space-100)]`}
        >
          <span className="notation text-content-secondary">Capability</span>
          {ROLES.map((option) => (
            <span
              key={option}
              className="notation text-center text-content-secondary"
            >
              {formatRole(option)}
            </span>
          ))}
          <span
            className="notation cursor-help text-content-secondary"
            title="Where the application checks this permission."
            data-demo-note=""
          >
            Enforcement
          </span>
        </div>

        <ul>
          {ACCESS_ROWS.map((row) => (
            <li
              key={row.capability}
              className={`${MATRIX_GRID} border-b border-separator-tertiary px-[var(--space-150)] py-[var(--space-100)] last:border-b-0`}
            >
              <span>{row.capability}</span>
              {ROLES.map((option) => {
                const allowed = row.allowed(option);
                const mine = option === role;
                return (
                  <span
                    key={option}
                    className={`text-center ${mine ? "font-semibold" : ""} ${
                      allowed ? "text-positive-text" : "text-content-secondary"
                    }`}
                  >
                    {allowed ? "yes" : "no"}
                  </span>
                );
              })}
              <span
                className="truncate font-mono text-[11px] text-content-secondary"
                data-demo-note=""
              >
                {row.enforcedAt}
              </span>
            </li>
          ))}
        </ul>
      </div>

      <section
        className="mt-[var(--space-100)] border border-separator-secondary border-l-2 border-l-info-base bg-info-tint p-[var(--space-200)]"
        data-demo-note=""
      >
        <p className="notation text-info-text">
          WHERE THESE ACTUALLY COME FROM
        </p>
        <p className="mt-[var(--space-50)] max-w-3xl">
          In production none of this is the application&apos;s to decide.
          Entitlements are granted in KEYSTONE and checked against a directory,
          and maker-checker separation is enforced there rather than by a rank
          comparison in application code. This table is what that looks like
          when the identity plane is{" "}
          <Link
            href="/integration#KEYSTONE"
            className="text-content-accent underline underline-offset-2"
          >
            stubbed
          </Link>
          .
        </p>
        <p className="label-text mt-[var(--space-100)] max-w-3xl font-normal">
          What is real here: the server re-reads the role from the request and
          enforces it independently of anything the browser claims. Switching
          role in the menu does not grant a permission the server will not check
          again.
        </p>
      </section>
    </div>
  );
}
