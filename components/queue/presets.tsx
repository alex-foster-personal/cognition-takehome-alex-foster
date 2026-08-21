import Link from "next/link";
import { queueHref, UNASSIGNED, type QueueQuery, type QueryOverrides } from "./query";

// Quick views. Each one is nothing but a set of URL parameters the page
// already understands, so a preset is shareable, bookmarkable, and cannot
// drift away from what the filter panel can express.

// TODO S2d owns the session and the role switcher. Until it lands there is no
// signed-in identity to hang "My queue" off, so the demo analyst is named here
// and replaced by the session user when the shell merges.
export const DEMO_SESSION_USER_ID = "analyst-1";

const LIVE = ["open", "in_review"] as const;

interface Preset {
  label: string;
  overrides: QueryOverrides;
}

const PRESETS: readonly Preset[] = [
  {
    label: "My queue",
    overrides: { assignee: DEMO_SESSION_USER_ID, status: LIVE, riskLevel: [], pastSla: false },
  },
  {
    label: "Past SLA",
    overrides: { pastSla: true, status: [], riskLevel: [], assignee: null },
  },
  {
    label: "High risk",
    overrides: { riskLevel: ["high"], status: LIVE, assignee: null, pastSla: false },
  },
  {
    label: "Unassigned",
    overrides: { assignee: UNASSIGNED, status: LIVE, riskLevel: [], pastSla: false },
  },
];

export function QueuePresets({ query }: { query: QueueQuery }) {
  // Presets carry the sort and reset the page; everything else they state.
  const base: QueueQuery = { ...query, page: 1 };
  const current = queueHref(base);
  return (
    <nav aria-label="Quick views" className="flex items-center gap-[var(--space-150)]">
      <span className="label-text">Quick views</span>
      {PRESETS.map((preset) => {
        const href = queueHref(base, { ...preset.overrides, query: "", page: 1 });
        const active = href === current;
        return (
          <Link
            key={preset.label}
            href={href}
            aria-current={active ? "page" : undefined}
            className={[
              "border px-[var(--space-100)] py-[var(--space-25)] no-underline",
              active
                ? "border-[var(--accent-500)] bg-selectable-selected text-content-primary"
                : "border-[var(--separator-tertiary)] text-content-accent hover:bg-selectable-hover",
            ].join(" ")}
          >
            {preset.label}
          </Link>
        );
      })}
    </nav>
  );
}

/** The `Past SLA` preset URL, so the header count can link straight at it. */
export function pastSlaHref(query: QueueQuery): string {
  return queueHref(
    { ...query, page: 1 },
    { pastSla: true, status: [], riskLevel: [], assignee: null, query: "", page: 1 },
  );
}
