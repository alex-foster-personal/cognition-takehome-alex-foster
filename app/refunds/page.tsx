import type { Metadata } from "next";
import { resolveActor } from "@/app/case/_lib/identity";
import { ApprovalTray } from "@/components/refunds/approval-tray";
import type { ApprovalCardData } from "@/components/refunds/approval-card";
import { HeaderStrip } from "@/components/refunds/header-strip";
import { IssueRefundPane } from "@/components/refunds/issue-refund-pane";
import { LeftRail } from "@/components/refunds/left-rail";
import { RefundsGrid } from "@/components/refunds/refunds-grid";
import { listUsers } from "@/lib/data";
import { listPaymentBalances, listRefundsAwaitingChecker } from "@/lib/refunds";
import {
  getPaymentRefundContext,
  getRefundCardContext,
  getRefundQueueCounts,
  listRefundsToday,
} from "@/lib/refunds-views";
import {
  REFUND_QUEUE_IDS,
  REFUND_QUEUE_LABELS,
  formatDayDate,
  slaRemainingMinutes,
  type RefundQueueId,
  type RefundView,
  type Role,
} from "@/lib/refunds-types";

// /refunds - the payment-operations console, reskinned Tue 25 Aug 2026.
//
// The layout is the estate mock's three-column console ported onto the real,
// gate-verified backend: header strip of operational clocks, work-queue rail,
// the dual-control approval tray as the hero, the in-flight grid beneath it,
// and the issue pane on the right resolving a payment's live balance. Every
// number on screen comes from lib/refunds-views.ts read models over the same
// rows the transactions enforce; nothing is recomputed client-side.
//
// This page stays a server component. The client boundary sits exactly where
// interaction demands it: the tray cards (decide actions), the issue fields
// (live threshold warning), and the cutoff countdown.

export const dynamic = "force-dynamic";

/** The tray renders at most this many cards; the rest live in the grid. */
const TRAY_LIMIT = 5;

const NO_IDENTITY_NOTICE =
  "No demo identity is set on this session. Pick a role to raise a refund; the server refuses writes without one.";

const PANEL = "border border-separator-secondary bg-surface-primary";
const HEAD =
  "flex flex-wrap items-baseline justify-between gap-[var(--space-100)] border-b border-b-[var(--separator-tertiary)] px-[var(--space-150)] py-[var(--space-100)]";

export const metadata: Metadata = {
  title: "Refunds - Meridian",
};

const DUAL_CONTROL_REASON = "Dual control: you raised this refund";
const RANK_REASON = "Approving refunds is restricted to supervisors and admins";
const NO_IDENTITY_REASON = "No demo identity is set on this session";

function blockedReasonFor(
  row: RefundView,
  userId: string | null,
  role: Role | null,
): string | null {
  if (userId === null || role === null) return NO_IDENTITY_REASON;
  if (role === "analyst") return RANK_REASON;
  if (row.refund.makerUserId === userId) return DUAL_CONTROL_REASON;
  return null;
}

/** Which awaiting rows the tray shows for each queue; null = the full tray. */
function filterTray(
  awaiting: readonly RefundView[],
  queue: RefundQueueId | null,
  userId: string | null,
  now: Date,
): readonly RefundView[] {
  switch (queue) {
    case "awaiting-mine":
      return awaiting.filter((row) => row.refund.makerUserId !== userId);
    case "breaching-sla":
      return awaiting.filter(
        (row) => slaRemainingMinutes(row.refund.createdAt, now) < 0,
      );
    case "raised-by-me":
      return awaiting.filter((row) => row.refund.makerUserId === userId);
    default:
      return awaiting;
  }
}

/** Which rows the in-flight grid shows for each queue. */
function filterGrid(
  awaiting: readonly RefundView[],
  today: readonly RefundView[],
  queue: RefundQueueId | null,
  userId: string | null,
  now: Date,
): readonly RefundView[] {
  switch (queue) {
    // The three awaiting queues show the FULL awaiting set (an item held
    // since yesterday is still held), matching the rail counts exactly.
    case "awaiting-mine":
    case "breaching-sla":
    case "raised-by-me":
      return filterTray(awaiting, queue, userId, now);
    case "rejected-today":
      return today.filter((row) => row.refund.state === "rejected");
    case "approved-today":
      return today.filter((row) => row.refund.state === "approved");
    default:
      return today;
  }
}

export default async function RefundsPage({
  searchParams,
}: {
  searchParams: Promise<{ queue?: string; payment?: string }>;
}) {
  const { queue: rawQueue, payment: rawPayment } = await searchParams;
  const activeQueue: RefundQueueId | null =
    REFUND_QUEUE_IDS.find((id) => id === rawQueue) ?? null;
  const now = new Date();

  const actor = await resolveActor();
  const userId = actor?.userId ?? null;

  const [counts, awaiting, today, users, balances] = await Promise.all([
    getRefundQueueCounts(userId ?? "", now),
    listRefundsAwaitingChecker(),
    listRefundsToday(now),
    listUsers(),
    listPaymentBalances(),
  ]);
  const lookupValue = rawPayment ?? "";
  const paymentContext =
    lookupValue === "" ? null : await getPaymentRefundContext(lookupValue);

  const nameOf = new Map(users.map((user) => [user.id, user.name]));

  // The tray: filtered per queue, most urgent SLA first, capped. Card
  // contexts are read per visible card - the cap keeps that a handful.
  const trayRows = [...filterTray(awaiting, activeQueue, userId, now)].sort(
    (a, b) =>
      slaRemainingMinutes(a.refund.createdAt, now) -
      slaRemainingMinutes(b.refund.createdAt, now),
  );
  const visibleRows = trayRows.slice(0, TRAY_LIMIT);
  const cards: ApprovalCardData[] = (
    await Promise.all(
      visibleRows.map((row) => getRefundCardContext(row.refund.id)),
    )
  ).flatMap((context) => {
    if (!context) return [];
    const row = trayRows.find((r) => r.refund.id === context.refund.id);
    if (!row) return [];
    return [
      {
        context,
        makerName:
          nameOf.get(context.refund.makerUserId) ?? context.refund.makerUserId,
        locked: context.refund.makerUserId === userId,
        blockedReason: blockedReasonFor(row, userId, actor?.role ?? null),
        slaRemainingMinutes: slaRemainingMinutes(context.refund.createdAt, now),
      },
    ];
  });
  const oldestMinutesWaiting =
    trayRows.length === 0
      ? null
      : Math.max(
          ...trayRows.map((row) =>
            Math.max(
              0,
              Math.floor(
                (now.getTime() - new Date(row.refund.createdAt).getTime()) /
                  60_000,
              ),
            ),
          ),
        );

  const gridRows = filterGrid(awaiting, today, activeQueue, userId, now);
  const gridTitle = activeQueue
    ? REFUND_QUEUE_LABELS[activeQueue]
    : "In flight today";
  const querySuffix = activeQueue ? `?queue=${activeQueue}` : "";

  const recentPaymentIds = balances
    .filter((row) => row.refundableMinor > 0)
    .slice(0, 5)
    .map((row) => row.payment.id);

  return (
    <div className="mx-auto flex w-full max-w-[1480px] flex-col gap-[var(--space-100)] p-[var(--space-200)]">
      <HeaderStrip
        valueDate={formatDayDate(now)}
        breachingSla={counts.breachingSla}
        actorName={actor?.name ?? null}
        actorRole={actor?.role ?? null}
      />

      <div className="grid grid-cols-[216px_minmax(0,1fr)_340px] items-start gap-[var(--space-100)]">
        <LeftRail counts={counts} activeQueue={activeQueue} />

        <main className="flex min-w-0 flex-col gap-[var(--space-100)]">
          <ApprovalTray
            cards={cards}
            totalCount={trayRows.length}
            oldestMinutesWaiting={oldestMinutesWaiting}
            showAllHref={`/refunds${querySuffix}#in-flight`}
          />

          <section id="in-flight" className={PANEL}>
            <div className={HEAD}>
              <h2 className="text-h4">{gridTitle}</h2>
              <span className="notation text-content-secondary">
                {gridRows.length} refund{gridRows.length === 1 ? "" : "s"}
              </span>
            </div>
            <RefundsGrid rows={gridRows} linkSuffix={querySuffix} />
          </section>
        </main>

        <IssueRefundPane
          resolved={paymentContext}
          lookupValue={lookupValue}
          unknownPayment={lookupValue !== "" && paymentContext === null}
          recentPaymentIds={recentPaymentIds}
          activeQueue={activeQueue}
          actorUserId={userId}
          blockedReason={actor === null ? NO_IDENTITY_NOTICE : null}
        />
      </div>
    </div>
  );
}
