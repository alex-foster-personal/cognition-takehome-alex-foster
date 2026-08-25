import type { Metadata } from "next";
import { resolveActor } from "@/app/case/_lib/identity";
import { ApprovalTray } from "@/components/refunds/approval-tray";
import { IssueRefundForm } from "@/components/refunds/issue-refund-form";
import { RefundsGrid } from "@/components/refunds/refunds-grid";
import { formatCount } from "@/lib/display";
import {
  listPaymentBalances,
  listRecentRefunds,
  listRefundsAwaitingChecker,
} from "@/lib/refunds";
import {
  REFUND_CHECKER_THRESHOLD_MINOR,
  formatMoneyMinor,
} from "@/lib/refunds-types";

// /refunds - the second application on this scaffold.
//
// It exists to answer one question the take-home leaves open: what does app
// number two cost once the platform seams are paid for? Everything structural
// here is borrowed, not built - the shell and its role chip, the DataGrid, the
// badge and the token set, the cookie-derived identity, the append-only audit
// pattern, the seeded-database pipeline. What is genuinely new is the refunds
// domain in lib/refunds.ts and the three zones below.
//
// The three zones are the whole app: what is waiting on me, what I want to
// raise, and what has happened. A refunds tool that needed a fourth would be
// answering a question nobody in operations asks.

export const dynamic = "force-dynamic";

/** Recent, not all: the grid is a tail, and the number is stated on screen. */
const RECENT_LIMIT = 25;

const NO_IDENTITY_NOTICE =
  "No demo identity is set on this session. Pick a role to raise a refund; the server refuses writes without one.";

export const metadata: Metadata = {
  title: "Refunds - Meridian",
};

export default async function RefundsPage() {
  const [awaiting, recent, payments, actor] = await Promise.all([
    listRefundsAwaitingChecker(),
    listRecentRefunds(RECENT_LIMIT),
    listPaymentBalances(),
    resolveActor(),
  ]);

  const heldMinor = awaiting.reduce(
    (total, row) => total + row.refund.amountMinor,
    0,
  );
  // Held value is only meaningful as one number when the tray is single
  // currency, and this seed is not. Rather than add currencies together, the
  // header counts the rows and leaves the money on each row.
  const heldCurrencies = new Set(awaiting.map((row) => row.payment.currency));

  return (
    <div className="mx-auto flex w-full max-w-[1180px] flex-col gap-[var(--space-100)] p-[var(--space-300)]">
      <header className="mb-[var(--space-100)] flex flex-wrap items-end justify-between gap-[var(--space-200)]">
        <div>
          <p className="notation mb-[var(--space-50)] text-content-secondary">
            Payments and operations
          </p>
          <h1>Refunds</h1>
          <p className="label-text mt-[var(--space-100)] max-w-2xl font-normal">
            Refunds at or below{" "}
            <span className="numeric">
              {formatMoneyMinor(REFUND_CHECKER_THRESHOLD_MINOR, "").trim()}
            </span>{" "}
            are approved as they are raised. Above it, a refund is held until
            someone other than the person who raised it approves or rejects it.
            Both paths write one row to an append-only audit trail.
          </p>
        </div>
        <div className="flex flex-col items-end text-[12px] text-content-secondary">
          <span className="numeric text-[24px] leading-none text-content-primary">
            {formatCount(awaiting.length)}
          </span>
          <span
            title={
              heldCurrencies.size === 1
                ? `${formatMoneyMinor(heldMinor, [...heldCurrencies][0])} held`
                : "Held refunds span more than one currency, so the amounts are shown per row rather than summed."
            }
          >
            Awaiting checker
          </span>
        </div>
      </header>

      <ApprovalTray
        rows={awaiting}
        actorUserId={actor?.userId ?? null}
        actorRole={actor?.role ?? null}
      />

      <div className="grid grid-cols-1 gap-[var(--space-100)] lg:grid-cols-[minmax(0,1fr)_23rem]">
        <section className="flex flex-col border border-[var(--separator-secondary)] bg-surface-primary">
          <div className="flex flex-wrap items-baseline justify-between gap-[var(--space-100)] border-b border-[var(--separator-secondary)] px-[var(--space-200)] py-[var(--space-100)]">
            <div>
              <p className="notation text-content-secondary">History</p>
              <h2 className="mt-[var(--space-25)] text-h3">Recent refunds</h2>
            </div>
            <p className="numeric text-[11px] text-content-secondary">
              newest {formatCount(recent.length)}
            </p>
          </div>
          <RefundsGrid rows={recent} />
        </section>

        <div className="lg:sticky lg:top-[var(--space-200)] lg:self-start">
          <IssueRefundForm
            payments={payments}
            blockedReason={actor === null ? NO_IDENTITY_NOTICE : null}
          />
        </div>
      </div>
    </div>
  );
}
