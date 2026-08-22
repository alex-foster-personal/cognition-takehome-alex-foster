import Link from "next/link";
import { SLA_EXPLANATION } from "@/lib/display";
import { chipClass } from "./chip";
import { isFiltered, type QueueQuery } from "./query";

// Quick views. Each one is nothing but a set of URL parameters the page
// already understands, so a preset is shareable, bookmarkable, and cannot
// drift away from what the filter panel can express. A daily user lives in
// one or two of these, not in the filter panel.
//
// Rendered on the server (the page resolves the demo role for "My queue")
// and slotted into the client filter grid as its first row, so presets and
// facets share one panel and one label column.

interface Preset {
  label: string;
  href: string;
  active: boolean;
  title: string;
}

export function QueueQuickViews({
  query,
  myUserId,
}: {
  query: QueueQuery;
  /** The demo user for the current role cookie; null when unresolvable. */
  myUserId: string | null;
}) {
  const presets: Preset[] = [
    ...(myUserId
      ? [
          {
            label: "My queue",
            href: `/queue?assignee=${encodeURIComponent(myUserId)}&status=open,in_review`,
            active: query.assignee === myUserId && !query.view,
            title: `Live cases assigned to you (${myUserId}).`,
          },
        ]
      : []),
    {
      label: "Overdue",
      href: "/queue?view=sla",
      active: query.view === "sla",
      title: SLA_EXPLANATION,
    },
    {
      label: "High risk",
      href: "/queue?risk=high&status=open,in_review",
      active:
        query.riskLevel.length === 1 &&
        query.riskLevel[0] === "high" &&
        !query.view,
      title:
        "Live cases rated high risk: enhanced due diligence before a decision.",
    },
    {
      label: "Unassigned",
      href: "/queue?view=unassigned",
      active: query.view === "unassigned",
      title:
        "Live cases no analyst owns yet. Supervisors assign from the case page.",
    },
  ];

  return (
    <>
      <span className="notation text-content-secondary">Quick views</span>
      <nav
        aria-label="Quick views"
        className="flex flex-wrap items-center gap-x-[var(--space-200)] gap-y-[var(--space-100)]"
      >
        <span className="flex flex-wrap gap-[var(--space-50)]">
          {presets.map((preset) => (
            <Link
              key={preset.label}
              href={preset.href}
              title={preset.title}
              aria-current={preset.active ? "true" : undefined}
              className={chipClass(preset.active)}
            >
              {preset.label}
            </Link>
          ))}
        </span>
        {isFiltered(query) ? (
          <Link
            href="/queue"
            className="action-text text-[var(--content-accent)] no-underline hover:text-content-primary"
          >
            Clear
          </Link>
        ) : null}
      </nav>
    </>
  );
}
