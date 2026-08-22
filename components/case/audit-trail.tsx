import type { ReactNode } from "react";
import type { AuditEvent } from "@/contracts/types";
import type { User } from "@/lib/data";
import { EVENT_TYPE_LABEL } from "@/app/case/_lib/labels";
import {
  EVENT_TYPE_EXPLANATION,
  ROLE_EXPLANATION,
  formatCount,
  formatDate,
  formatDateTime,
  formatRelative,
  instantTitle,
} from "@/lib/display";

// A case timeline, not a spreadsheet (reference parity): one rail, square
// nodes, oldest first. The first node is SYNTHETIC - createdAt is case data,
// not an audit event, and inventing an audit row for it would blur the
// append-only claim. Reasons wrap in full; nothing in an audit record may be
// truncated. Decision nodes carry the accent because they are the entries
// that changed the case.

export interface AuditTrailProps {
  events: readonly AuditEvent[];
  /** Directory, for putting a name next to an actor id. */
  users: readonly User[];
  /** Case data feeding the synthetic "created" node. */
  caseCreatedAt: string;
  slaDueAt: string;
  now: Date;
}

export function AuditTrail({
  events,
  users,
  caseCreatedAt,
  slaDueAt,
  now,
}: AuditTrailProps) {
  const nameFor = (userId: string) =>
    users.find((user) => user.id === userId)?.name ?? null;

  return (
    <div className="flex flex-col gap-[var(--space-100)]">
      <ol className="ml-[var(--space-75)] border-l border-l-[var(--separator-secondary)]">
        <TimelineItem
          label="created"
          labelTitle="The case was opened in this system. From case data (createdAt), not an audit row."
          iso={caseCreatedAt}
          now={now}
        >
          <span>
            Case opened{" "}
            <span className="text-content-secondary">
              &middot; SLA due {formatDate(slaDueAt)}
            </span>
          </span>
        </TimelineItem>
        {events.map((event) => {
          const actorName = nameFor(event.actorUserId);
          return (
            <TimelineItem
              key={event.id}
              label={EVENT_TYPE_LABEL[event.eventType]}
              labelTitle={EVENT_TYPE_EXPLANATION[event.eventType]}
              iso={event.createdAt}
              now={now}
              accent={event.eventType === "decision_made"}
            >
              <span className="break-words">
                {actorName === null ? null : <>{actorName} </>}
                <span className="font-mono text-content-accent">
                  {event.actorUserId}
                </span>{" "}
                <span
                  className="text-content-secondary"
                  title={ROLE_EXPLANATION[event.actorRole]}
                >
                  ({event.actorRole})
                </span>{" "}
                {/* The case file is a record, not a grid: the reason text
                    wraps in full rather than truncating. */}
                {event.detail}
              </span>
            </TimelineItem>
          );
        })}
      </ol>
      <p className="font-mono text-label text-content-secondary">
        {formatCount(events.length)} audit event
        {events.length === 1 ? "" : "s"}, oldest first. Append-only: nothing on
        this timeline can be edited or deleted.
      </p>
    </div>
  );
}

function TimelineItem({
  label,
  labelTitle,
  iso,
  now,
  accent,
  children,
}: {
  label: string;
  labelTitle: string;
  iso: string;
  now: Date;
  /** Decision nodes carry the accent square; routine events stay muted. */
  accent?: boolean;
  children: ReactNode;
}) {
  return (
    <li className="relative pb-[var(--space-150)] pl-[20px] last:pb-0">
      {/* Square node on the rail - radius 0, per the design language. */}
      <span
        aria-hidden="true"
        className={`absolute -left-[4.5px] top-[3px] h-2 w-2 border ${
          accent
            ? "border-[var(--accent-600)] bg-[var(--accent-600)]"
            : "border-[var(--separator-primary)] bg-surface-primary"
        }`}
      />
      <div className="flex flex-wrap items-baseline gap-x-[var(--space-150)] gap-y-[var(--space-25)]">
        <span className="notation text-content-secondary" title={labelTitle}>
          {label}
        </span>
        <span
          className="font-mono text-label text-content-secondary"
          title={instantTitle(iso)}
        >
          {formatDateTime(iso)}
        </span>
        <span className="font-mono text-label text-neutral-text">
          {formatRelative(iso, now)}
        </span>
      </div>
      <div className="mt-[var(--space-25)]">{children}</div>
    </li>
  );
}
