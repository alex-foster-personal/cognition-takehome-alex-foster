"use client";

import { StubModalTrigger } from "@/components/modal";
import type { User } from "@/lib/data";
import { UserMenu } from "./user-menu";

// No global search box: a cross-app omnibox with one app in the estate
// searches one thing and implies twelve. The queue's own filters are the
// search surface, and the sidebar's group copy names the platform primitive.

export function TopBar({ user }: { user: User }) {
  return (
    <header className="flex h-[48px] shrink-0 items-center gap-[var(--space-200)] border-b border-separator-secondary bg-surface-primary px-[var(--space-200)]">
      <span className="font-semibold">Meridian Financial</span>
      <span className="label-text font-normal">KYC review queue</span>

      <span className="notation ml-[var(--space-100)] border border-warning-base bg-warning-tint px-[var(--space-50)] py-[var(--space-25)] text-warning-text">
        ENV: DEMO
      </span>

      <div className="ml-auto flex items-center gap-[var(--space-100)]">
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
            BEACON is Meridian&apos;s notification fan-out: subscriptions per event type and
            channel, email and webhook delivery, mTLS on the callback. It is what tells a
            relationship manager that a periodic review is overdue and what pages the financial
            crime queue when a case is escalated.
          </p>
          <p>
            Nothing is subscribed in this environment and nothing is delivered, so an SLA breach or
            an escalation here is visible only while someone is looking at the screen. There is
            deliberately no unread count on this bell: a fabricated badge would be the one piece of
            invented state in an app whose whole claim is that it invents none.
          </p>
        </StubModalTrigger>

        <UserMenu user={user} />
      </div>
    </header>
  );
}
