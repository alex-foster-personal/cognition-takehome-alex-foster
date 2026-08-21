import type { AuditEvent } from "@/contracts/types";
import type { User } from "@/lib/data";
import { formatEventType, formatRole, formatTimestamp } from "@/lib/display";

// A case timeline, not a spreadsheet: the history of this case reads top to
// bottom on one rail, so a reviewer follows who did what in order. Reasons wrap
// in full - nothing in an audit record may be truncated - and decision nodes
// carry the accent because they are the entries that changed the case.

export interface AuditTrailProps {
  events: readonly AuditEvent[];
  /** Directory, for putting a name next to an actor id. */
  users: readonly User[];
}

export function AuditTrail({ events, users }: AuditTrailProps) {
  const nameFor = (userId: string) => users.find((user) => user.id === userId)?.name ?? null;

  return (
    <div className="flex flex-col gap-[var(--space-150)]">
      <p className="text-content-secondary">
        <span className="notation mr-[var(--space-100)] text-content-primary">Append-only</span>
        Entries are written when the action commits and can never be edited or deleted, so this
        rail is the complete history of the case.
      </p>

      {events.length === 0 ? (
        <p className="text-content-secondary">No audit events recorded for this case.</p>
      ) : (
        <ol className="flex flex-col">
          {events.map((event) => {
            const decision = event.eventType === "decision_made";
            const actorName = nameFor(event.actorUserId);
            return (
              <li
                key={event.id}
                className="relative flex flex-col gap-[var(--space-25)] border-l border-l-[var(--separator-tertiary)] pb-[var(--space-150)] pl-[var(--space-200)] last:border-l-transparent last:pb-0"
              >
                <span
                  aria-hidden
                  className={`absolute top-[3px] left-[-4px] size-[7px] border ${
                    decision
                      ? "border-[var(--accent-600)] bg-[var(--accent-600)]"
                      : "border-[var(--neutral-base)] bg-surface-primary"
                  }`}
                />
                <div className="flex flex-wrap items-baseline gap-[var(--space-100)]">
                  <span className="font-mono text-content-secondary">
                    {formatTimestamp(event.createdAt)}
                  </span>
                  <span className={decision ? "font-semibold text-content-accent" : "font-semibold"}>
                    {formatEventType(event.eventType)}
                  </span>
                  <span className="text-content-secondary">
                    {actorName === null ? null : `${actorName} · `}
                    <span className="font-mono">{event.actorUserId}</span>
                    {` · ${formatRole(event.actorRole)}`}
                  </span>
                </div>
                <p className="break-words">{event.detail}</p>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
