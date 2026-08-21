"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { StubModalTrigger } from "@/components/modal";
import { ESTATE_APP_COUNT, NAV_GROUPS, NAV_STATUS_LABEL, type NavEntry } from "./nav-data";

// The estate. Thirteen entries because the argument is about thirteen apps,
// and one of them is live.

const CHIP_CLASSES: Record<NavEntry["status"], string> = {
  live: "border-positive-base bg-positive-tint text-positive-text",
  planned: "border-neutral-base bg-neutral-tint text-neutral-text",
  "power-apps": "border-warning-base bg-warning-tint text-warning-text",
  "power-apps-pilot": "border-info-base bg-info-tint text-info-text",
};

const ENTRY_CLASSES =
  "flex w-full items-center gap-[var(--space-100)] px-[var(--space-150)] py-[var(--space-75)] text-left hover:bg-selectable-hover";

function StatusChip({ status }: { status: NavEntry["status"] }) {
  return (
    <span className={`notation ml-auto shrink-0 border px-[var(--space-50)] ${CHIP_CLASSES[status]}`}>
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

export function Sidebar() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Meridian internal estate"
      className="flex w-[280px] shrink-0 flex-col border-r border-separator-secondary bg-surface-primary"
    >
      <div className="border-b border-separator-secondary px-[var(--space-150)] py-[var(--space-100)]">
        <p className="notation text-content-secondary">MERIDIAN INTERNAL ESTATE</p>
        <p className="label-text mt-[var(--space-25)] font-normal">
          {ESTATE_APP_COUNT} tools. One of them is this app; the other {ESTATE_APP_COUNT - 1} are
          the estate this build argues about.
        </p>
      </div>

      <div className="flex-1 overflow-y-auto py-[var(--space-100)]">
        {NAV_GROUPS.map((group) => (
          <details key={group.id} open className="border-b border-separator-tertiary last:border-b-0">
            <summary className="label-text cursor-pointer px-[var(--space-150)] py-[var(--space-100)] uppercase">
              {group.label}
            </summary>
            <ul className="pb-[var(--space-100)]">
              {group.entries.map((entry) => (
                <li key={entry.id}>
                  {entry.href ? (
                    <Link
                      href={entry.href}
                      title={entry.title}
                      aria-current={pathname.startsWith(entry.href) ? "page" : undefined}
                      className={`${ENTRY_CLASSES} ${
                        pathname.startsWith(entry.href)
                          ? "border-l-2 border-l-accent-500 bg-accent-100 font-semibold"
                          : "border-l-2 border-l-transparent"
                      }`}
                    >
                      <span>{entry.label}</span>
                      <StatusChip status={entry.status} />
                    </Link>
                  ) : (
                    <StubModalTrigger
                      kind={entry.modal?.kind ?? "not-built"}
                      title={entry.label}
                      trigger={
                        <>
                          <span className="text-content-secondary">{entry.label}</span>
                          <StatusChip status={entry.status} />
                        </>
                      }
                      triggerClassName={`${ENTRY_CLASSES} border-l-2 border-l-transparent`}
                    >
                      <EntryModalBody entry={entry} />
                    </StubModalTrigger>
                  )}
                </li>
              ))}
            </ul>
          </details>
        ))}
      </div>
    </nav>
  );
}
