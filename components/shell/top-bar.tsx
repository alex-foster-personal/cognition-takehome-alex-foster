"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { StubModalTrigger } from "@/components/modal";
import type { Role } from "@/contracts/types";
import type { User } from "@/lib/data";
import { useExplainers } from "./explainer-provider";
import { useDemoRole } from "./role-provider";
import { UserMenu } from "./user-menu";

// The sidebar carries the ESTATE (which application). This header carries the
// SECTIONS OF THIS APPLICATION (where inside it) plus the identity and
// environment chrome. Keeping those two axes on two different edges is the
// convention every portal-shaped internal tool follows.
//
// No global search box: a cross-app omnibox with one app in the estate
// searches one thing and implies twelve. The queue's own filters are the
// search surface.

const NAV: { href: "/queue" | "/audit"; label: string; roles: Role[] }[] = [
  { href: "/queue", label: "Queue", roles: ["analyst", "supervisor", "admin"] },
  // Route map in contracts/CONTRACT.md restricts /audit to supervisor + admin.
  { href: "/audit", label: "Audit", roles: ["supervisor", "admin"] },
];

export function TopBar({ user }: { user: User }) {
  const pathname = usePathname();
  const { role } = useDemoRole();
  const { explainersOn, toggleExplainers } = useExplainers();

  return (
    <header className="flex h-[48px] shrink-0 items-center gap-[var(--space-200)] border-b border-separator-secondary bg-surface-primary px-[var(--space-200)]">
      <Link
        href="/queue"
        className="flex items-baseline gap-[var(--space-100)] text-content-primary no-underline"
      >
        <span className="font-bold uppercase tracking-[0.14em]">Meridian</span>
        <span className="label-text font-normal">KYC operations</span>
      </Link>

      <nav
        aria-label="Sections"
        className="flex items-center gap-[var(--space-150)]"
      >
        {NAV.filter((item) => item.roles.includes(role)).map((item) => {
          // A case page is inside the Queue section: the tab stays lit.
          const active =
            pathname === item.href ||
            pathname.startsWith(`${item.href}/`) ||
            (item.href === "/queue" && pathname.startsWith("/case"));
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={`action-text border-b-2 px-[var(--space-50)] py-[var(--space-50)] no-underline transition-colors ${
                active
                  ? "border-accent-500 text-content-accent"
                  : "border-transparent text-content-secondary hover:text-content-primary"
              }`}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>

      <span className="notation ml-[var(--space-100)] border border-warning-base bg-warning-tint px-[var(--space-50)] py-[var(--space-25)] text-warning-text">
        ENV: DEMO
      </span>

      <div className="ml-auto flex items-center gap-[var(--space-100)]">
        <button
          type="button"
          onClick={toggleExplainers}
          aria-pressed={explainersOn}
          title="Inline notes addressed to the demo reviewer - integration boundaries, seed provenance. A finished build would not ship them; toggle off to preview it without."
          className={`notation border px-[var(--space-50)] py-[var(--space-25)] transition-colors ${
            explainersOn
              ? "border-info-base bg-info-tint text-info-text"
              : "border-separator-primary bg-surface-primary text-content-secondary hover:text-content-primary"
          }`}
        >
          Explainers {explainersOn ? "on" : "off"}
        </button>
        <StubModalTrigger
          kind="not-plumbed"
          system="BEACON"
          title="Notifications"
          trigger={
            <>
              <svg
                aria-hidden="true"
                width="14"
                height="14"
                viewBox="0 0 16 16"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.25"
              >
                <path d="M3.5 6.5a4.5 4.5 0 0 1 9 0v3l1.5 2.5H2l1.5-2.5v-3Z" />
                <path d="M6.5 12.5a1.5 1.5 0 0 0 3 0" />
              </svg>
              <span className="sr-only">Notifications</span>
            </>
          }
          triggerClassName="px-[var(--space-100)] py-[var(--space-50)] hover:bg-selectable-hover"
        >
          <p>
            BEACON is Meridian&apos;s notification fan-out: subscriptions per
            event type and channel, email and webhook delivery, mTLS on the
            callback. It is what tells a relationship manager that a periodic
            review is overdue and what pages the financial crime queue when a
            case is escalated.
          </p>
          <p>
            Nothing is subscribed in this environment and nothing is delivered,
            so an SLA breach or an escalation here is visible only while someone
            is looking at the screen. There is deliberately no unread count on
            this bell: a fabricated badge would be the one piece of invented
            state in an app whose whole claim is that it invents none.
          </p>
        </StubModalTrigger>

        <UserMenu user={user} />
      </div>
    </header>
  );
}
