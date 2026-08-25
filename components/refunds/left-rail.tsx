// components/refunds/left-rail.tsx
// The console's left rail: work queues (navigable), today's reason-code
// counts, and the upstream feed health block. Server component; the queue
// rows are plain links, so the rail carries no client JavaScript. Ported from
// the design mock's nav (cognition-takehome-alex-foster
// app/apps/_pages/refunds.tsx), with the mock's hand-written counts replaced
// by the real RefundQueueCounts shape.

import type { ReactNode } from "react";
import Link from "next/link";
import { Badge } from "@/components/badge";
import {
  REFUND_QUEUE_IDS,
  REFUND_QUEUE_LABELS,
  REFUND_REASON_CODES,
  REFUND_REASON_DISPLAY,
  REFUND_UPSTREAM_SYSTEMS,
  type RefundQueueCounts,
  type RefundQueueId,
} from "@/lib/refunds-types";

export interface LeftRailProps {
  counts: RefundQueueCounts;
  activeQueue: RefundQueueId | null;
}

const ROW = "border-b border-b-[var(--separator-tertiary)]";

// Ported verbatim from the mock.
function RailBlock({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section>
      <div
        className={`${ROW} bg-surface-secondary px-[var(--space-100)] py-[var(--space-50)]`}
      >
        <span className="label-text">{title}</span>
      </div>
      {children}
    </section>
  );
}

function queueCount(counts: RefundQueueCounts, id: RefundQueueId): number {
  switch (id) {
    case "awaiting-mine":
      return counts.awaitingMine;
    case "breaching-sla":
      return counts.breachingSla;
    case "raised-by-me":
      return counts.raisedByMe;
    case "rejected-today":
      return counts.rejectedToday;
    case "approved-today":
      return counts.approvedToday;
    case "all-today":
      return counts.allToday;
    default: {
      const _exhaustive: never = id;
      throw new Error(`Unhandled queue id: ${_exhaustive}`);
    }
  }
}

// The mock's tone mapping, remapped to the real queues. A zero always renders
// as a plain secondary numeral so an empty queue never wears a badge.
function QueueCount({ id, count }: { id: RefundQueueId; count: number }) {
  if (count === 0) {
    return <span className="numeric text-content-secondary">{count}</span>;
  }
  switch (id) {
    case "awaiting-mine":
      return <Badge tone="info">{count}</Badge>;
    case "breaching-sla":
      return (
        <Badge tone="negative" emphasis="loud" title="Past the approval SLA">
          {count}
        </Badge>
      );
    case "rejected-today":
      return <Badge tone="negative">{count}</Badge>;
    case "approved-today":
      return <Badge tone="warning">{count}</Badge>;
    case "raised-by-me":
    case "all-today":
      return <span className="numeric text-content-secondary">{count}</span>;
    default: {
      const _exhaustive: never = id;
      throw new Error(`Unhandled queue id: ${_exhaustive}`);
    }
  }
}

export function LeftRail({ counts, activeQueue }: LeftRailProps) {
  // Stable sort: descending by today's count, ties keep the code order.
  const reasonCodes = [...REFUND_REASON_CODES].sort(
    (a, b) => counts.reasonCounts[b] - counts.reasonCounts[a],
  );

  return (
    <nav className="border border-separator-secondary bg-surface-primary">
      <RailBlock title="Work queues">
        <ul>
          {REFUND_QUEUE_IDS.map((id) => {
            const active = id === activeQueue;
            return (
              <li key={id}>
                <Link
                  href={`/refunds?queue=${id}`}
                  aria-current={active ? "true" : undefined}
                  className={`${ROW} flex items-center justify-between gap-[var(--space-50)] border-l-2 px-[var(--space-100)] py-[var(--space-75)] text-content-primary ${active ? "border-l-accent-500 bg-selectable-selected font-semibold" : "border-l-transparent"}`}
                >
                  <span className="truncate">{REFUND_QUEUE_LABELS[id]}</span>
                  <QueueCount id={id} count={queueCount(counts, id)} />
                </Link>
              </li>
            );
          })}
        </ul>
      </RailBlock>

      <RailBlock title="Reason code">
        <ul>
          {reasonCodes.map((code) => (
            <li
              key={code}
              className={`${ROW} flex items-center justify-between gap-[var(--space-50)] px-[var(--space-100)] py-[var(--space-50)]`}
            >
              <span className="truncate text-content-secondary">
                {REFUND_REASON_DISPLAY[code].label}
              </span>
              <span className="numeric text-content-secondary">
                {counts.reasonCounts[code]}
              </span>
            </li>
          ))}
        </ul>
      </RailBlock>

      <RailBlock title="Upstream systems">
        <ul>
          {REFUND_UPSTREAM_SYSTEMS.map((feed) => (
            <li
              key={feed.name}
              className={`${ROW} flex flex-col gap-[var(--space-25)] px-[var(--space-100)] py-[var(--space-75)]`}
            >
              <div className="flex items-center justify-between gap-[var(--space-50)]">
                <span className="notation">{feed.name}</span>
                <Badge tone={feed.tone}>{feed.lag}</Badge>
              </div>
              <span className="text-content-secondary">{feed.purpose}</span>
            </li>
          ))}
        </ul>
        <p className="px-[var(--space-100)] py-[var(--space-75)] text-warning-text">
          CONDUIT event lag above 60s. Refund status may trail the ledger.
        </p>
        <p
          className="notation px-[var(--space-100)] py-[var(--space-75)] text-content-secondary"
          data-demo-note
        >
          Feed names and lags are synthetic display values in this demo
          environment.
        </p>
      </RailBlock>
    </nav>
  );
}
