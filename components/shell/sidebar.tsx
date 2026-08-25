"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { StubModalTrigger } from "@/components/modal";
import {
  ESTATE_APP_COUNT,
  NAV_GROUPS,
  NAV_STATUS_LABEL,
  type NavEntry,
} from "./nav-data";

// The estate. Thirteen entries because the argument is about thirteen apps,
// and one of them is live.

const CHIP_CLASSES: Record<NavEntry["status"], string> = {
  live: "border-positive-base bg-positive-tint text-positive-text",
  planned: "border-neutral-base bg-neutral-tint text-neutral-text",
  "power-apps": "border-warning-base bg-warning-tint text-warning-text",
  "power-apps-pilot": "border-warning-base bg-warning-tint text-warning-text",
};

/** Hover copy: what the chip's state means for the migration story. */
const CHIP_TITLE: Record<NavEntry["status"], string> = {
  live: "Live: built and running on the agent platform - this application.",
  "power-apps":
    "Runs on the Power Apps tenant today. A migration candidate, but not first: it touches money movement. The link opens the replacement prototype built on this platform, not the production app.",
  "power-apps-pilot":
    "Runs on Power Apps today and is the recommended first migration: engineer-only, no customer PII.",
  planned:
    "Planned for the platform; not built. The rebuild path is written down in playbooks/.",
};

/**
 * Every route this application owns. The sidebar entry for the live app must
 * read as "you are here" on all of them, not only on /queue - an analyst on a
 * case page is still inside the KYC review queue.
 */
const OWNED_ROUTES = [
  "/queue",
  "/case",
  "/audit",
  "/integration",
  "/access",
  "/docs",
] as const;

const ENTRY_CLASSES =
  "flex w-full items-center gap-[var(--space-100)] border-l-2 px-[var(--space-150)] py-[var(--space-75)] text-left transition-colors hover:bg-selectable-hover";

function StatusChip({ status }: { status: NavEntry["status"] }) {
  // PLANNED is the sidebar's resting state - ten of thirteen rows. A chip that
  // is on most rows is noise, not signal: the exceptions (LIVE, the two POWER
  // APPS) carry chips, and an unchipped row IS the planned state. The modal
  // behind the row still says it in full.
  if (status === "planned") return null;
  return (
    <span
      title={CHIP_TITLE[status]}
      className={`notation ml-auto shrink-0 border px-[var(--space-50)] ${CHIP_CLASSES[status]}`}
    >
      {NAV_STATUS_LABEL[status]}
    </span>
  );
}

function EntryModalBody({ entry }: { entry: NavEntry }) {
  const modal = entry.modal;
  if (!modal) return null;
  return (
    <>
      <p>{modal.whatItIs}</p>
      {modal.migration ? <p>{modal.migration}</p> : null}
      {modal.build ? <p>{modal.build}</p> : null}
    </>
  );
}

function Caret({ open }: { open: boolean }) {
  return (
    <svg
      viewBox="0 0 10 6"
      aria-hidden="true"
      className={`h-[6px] w-[10px] shrink-0 text-content-secondary transition-transform ${
        open ? "" : "-rotate-90"
      }`}
    >
      <polyline
        points="1,1 5,5 9,1"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
      />
    </svg>
  );
}

export function Sidebar() {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});

  const toggle = (groupId: string) =>
    setCollapsed((previous) => ({
      ...previous,
      [groupId]: !previous[groupId],
    }));

  return (
    <nav
      aria-label="Meridian internal estate"
      className="flex w-[16.5rem] shrink-0 flex-col border-r border-separator-secondary bg-surface-primary"
    >
      <div className="border-b border-separator-secondary px-[var(--space-150)] py-[var(--space-100)]">
        <p className="notation text-content-secondary">
          MERIDIAN INTERNAL TOOLS
        </p>
        <p className="label-text mt-[var(--space-50)] font-normal">
          <span className="numeric text-content-accent">
            {ESTATE_APP_COUNT}
          </span>{" "}
          applications
        </p>
      </div>

      <div className="flex-1 overflow-y-auto py-[var(--space-50)]">
        {NAV_GROUPS.map((group) => {
          const isCollapsed = collapsed[group.id] === true;
          return (
            <section key={group.id}>
              <button
                type="button"
                onClick={() => toggle(group.id)}
                aria-expanded={!isCollapsed}
                className="flex w-full items-center gap-[var(--space-75)] px-[var(--space-150)] py-[var(--space-75)] text-left transition-colors hover:bg-selectable-hover"
              >
                <Caret open={!isCollapsed} />
                <span className="notation text-content-secondary">
                  {group.label}
                </span>
                <span
                  className="numeric ml-auto text-[10px] text-content-secondary"
                  title={`${group.entries.length} application${group.entries.length === 1 ? "" : "s"} in this group`}
                >
                  {group.entries.length}
                </span>
              </button>

              {isCollapsed ? null : (
                <ul className="pb-[var(--space-100)]">
                  {group.entries.map((entry) => {
                    // Keyed to THIS entry's href, so the second linked estate
                    // entry (/refunds) cannot light up alongside the first.
                    // The KYC entry owns several routes - an analyst on a case
                    // page is still inside the review queue - so it matches
                    // against OWNED_ROUTES; every other linked entry owns
                    // exactly its own path prefix.
                    const active =
                      entry.href === "/queue"
                        ? OWNED_ROUTES.some((route) =>
                            pathname.startsWith(route),
                          )
                        : entry.href !== undefined &&
                          pathname.startsWith(entry.href);
                    return (
                      <li key={entry.id}>
                        {entry.href ? (
                          <Link
                            href={entry.href}
                            title={entry.title}
                            aria-current={active ? "page" : undefined}
                            className={`${ENTRY_CLASSES} ${
                              active
                                ? "border-l-accent-500 bg-accent-100 font-semibold"
                                : "border-l-transparent"
                            }`}
                          >
                            <span>{entry.label}</span>
                            <StatusChip status={entry.status} />
                          </Link>
                        ) : (
                          <StubModalTrigger
                            kind={entry.modal?.kind ?? "not-built"}
                            title={entry.label}
                            wouldCall={entry.modal?.wouldCall}
                            trigger={
                              <>
                                <span className="text-content-secondary">
                                  {entry.label}
                                </span>
                                <StatusChip status={entry.status} />
                              </>
                            }
                            triggerClassName={`${ENTRY_CLASSES} border-l-transparent`}
                          >
                            <EntryModalBody entry={entry} />
                          </StubModalTrigger>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          );
        })}
      </div>
    </nav>
  );
}
