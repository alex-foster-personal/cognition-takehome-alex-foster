// components/refunds/header-strip.tsx
// The console's header strip: value date, ledger cutoff clock, SLA breaches,
// and the signed-in actor's display-only approval limit. Server component;
// only the cutoff clock is client-side. Ported from the design mock's CLOCKS
// row (cognition-takehome-alex-foster app/apps/_pages/refunds.tsx).

import { Badge } from "@/components/badge";
import {
  REFUND_DISPLAY_APPROVAL_LIMIT_MINOR,
  REFUND_ROUTES_ABOVE_LIMIT_TO,
  formatMoneyMinor,
  type Role,
} from "@/lib/refunds-types";
import { CutoffCountdown } from "./cutoff-countdown";

export interface HeaderStripProps {
  /** Preformatted via formatDayDate, e.g. "Tue 25 Aug 2026". */
  valueDate: string;
  /** Count of awaiting_checker items past the approval SLA. */
  breachingSla: number;
  /** Display name, e.g. "K. Duarte"; null when nobody is signed in. */
  actorName: string | null;
  actorRole: Role | null;
}

function Stat({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-[var(--space-25)]">
      <span className="notation text-content-secondary">{label}</span>
      {children}
    </div>
  );
}

function approvalLimitValue(actorRole: Role | null): string {
  if (actorRole === null) return "-";
  const limitMinor = REFUND_DISPLAY_APPROVAL_LIMIT_MINOR[actorRole];
  if (limitMinor === null) return "Maker only";
  return formatMoneyMinor(limitMinor, "").trim();
}

export function HeaderStrip({
  valueDate,
  breachingSla,
  actorName,
  actorRole,
}: HeaderStripProps) {
  const routesTo = `${REFUND_ROUTES_ABOVE_LIMIT_TO.name} / ${formatMoneyMinor(REFUND_ROUTES_ABOVE_LIMIT_TO.limitMinor, "").trim()}`;
  const isChecker = actorRole === "supervisor" || actorRole === "admin";

  return (
    <section className="flex flex-wrap gap-x-[var(--space-300)] gap-y-[var(--space-100)] border border-separator-secondary bg-surface-primary p-[var(--space-150)]">
      <Stat label="Value date">
        <span className="numeric text-left">{valueDate}</span>
      </Stat>

      <Stat label="Ledger cutoff 17:00">
        <span className="numeric text-left">
          <CutoffCountdown />
        </span>
      </Stat>

      <Stat label="Approvals breaching SLA">
        <span
          className={`numeric text-left ${breachingSla > 0 ? "text-negative-text" : ""}`}
          title="Held refunds older than the approval SLA window"
        >
          {breachingSla}
        </span>
      </Stat>

      {/* The limit and its routing are display-only (A8): the demo note under
          both blocks declares that, the way the integration page declares its
          synthetic feeds. */}
      <div className="flex flex-col gap-[var(--space-25)]">
        <div className="flex gap-x-[var(--space-300)]">
          <Stat label="Your approval limit">
            <span className="numeric text-left">
              {approvalLimitValue(actorRole)}
            </span>
          </Stat>
          <Stat label="Above limit routes to">
            <span className="numeric text-left text-content-secondary">
              {routesTo}
            </span>
          </Stat>
        </div>
        <span className="notation text-content-secondary" data-demo-note>
          Display-only in this demo - the limit is not enforced server-side.
        </span>
      </div>

      <div className="ml-auto flex items-center gap-[var(--space-50)]">
        {actorName !== null ? (
          <span className="font-semibold">{actorName}</span>
        ) : (
          <span className="text-content-secondary">No identity</span>
        )}
        {actorRole !== null ? (
          <Badge tone="info" title="Can raise refunds">
            Maker
          </Badge>
        ) : null}
        {isChecker ? (
          <Badge tone="info" title="Can countersign refunds raised by others">
            Checker
          </Badge>
        ) : null}
        <span data-demo-note>
          <Badge tone="neutral">UAT</Badge>
        </span>
      </div>
    </section>
  );
}
