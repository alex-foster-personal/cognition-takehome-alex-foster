"use client";

// The approval tray: every refund above the checker threshold waiting on the
// signed-in checker, rendered as decision cards rather than 36px rows.
//
// The list arrives pre-sorted by SLA remaining ascending and pre-capped
// server-side; this component states the sort and the cap in the header and
// footer so the operator never wonders what they are not seeing.

import Link from "next/link";
import { Badge } from "@/components/badge";
import { formatMinutesSpan } from "@/lib/refunds-types";
import { ApprovalCard, type ApprovalCardData } from "./approval-card";

export interface ApprovalTrayProps {
  /** Pre-sorted by SLA remaining ascending, pre-capped. */
  cards: readonly ApprovalCardData[];
  /** Count before the cap. */
  totalCount: number;
  /** Age in minutes of the oldest item, null when empty. */
  oldestMinutesWaiting: number | null;
  /** Link target for the footer, e.g. "/refunds?queue=awaiting-mine#in-flight". */
  showAllHref: string;
}

const PANEL = "border border-separator-secondary bg-surface-primary";
const HEAD =
  "flex items-baseline justify-between gap-[var(--space-100)] border-b border-b-[var(--separator-tertiary)] px-[var(--space-150)] py-[var(--space-100)]";
const BTN =
  "action-text flex h-[var(--size-base)] items-center border border-separator-secondary bg-surface-primary px-[var(--space-150)] text-content-accent";

export function ApprovalTray(props: ApprovalTrayProps) {
  const { cards, totalCount, oldestMinutesWaiting, showAllHref } = props;
  const summary = [
    `${totalCount} ${totalCount === 1 ? "item" : "items"}`,
    ...(oldestMinutesWaiting === null
      ? []
      : [`oldest ${formatMinutesSpan(oldestMinutesWaiting)}`]),
    "sorted by SLA remaining",
  ].join(" / ");

  return (
    <section className={PANEL}>
      <div className={HEAD}>
        <div className="flex items-baseline gap-[var(--space-100)]">
          <h2 className="text-h3">Awaiting your approval</h2>
          <Badge tone="info" title="A second, different signature is required">
            Dual control
          </Badge>
        </div>
        <span className="notation text-content-secondary">{summary}</span>
      </div>

      {totalCount === 0 ? (
        <p className="p-[var(--space-150)] text-content-secondary">
          Nothing is waiting for your approval.
        </p>
      ) : (
        <div className="flex flex-col gap-[var(--space-100)] p-[var(--space-150)]">
          {cards.map((card) => (
            <ApprovalCard key={card.context.refund.id} card={card} />
          ))}
        </div>
      )}

      {totalCount > cards.length ? (
        <p className="flex items-center justify-between gap-[var(--space-100)] border-t border-t-[var(--separator-secondary)] px-[var(--space-150)] py-[var(--space-100)]">
          <span className="label-text font-normal">
            Showing {cards.length} of {totalCount}.
          </span>
          <Link className={BTN} href={showAllHref}>
            Show all {totalCount}
          </Link>
        </p>
      ) : null}
    </section>
  );
}
