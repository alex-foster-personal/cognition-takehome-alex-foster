"use client";

// components/refunds/cutoff-countdown.tsx
// Live countdown to the ledger cutoff (REFUND_LEDGER_CUTOFF_HOUR, local time).
// Client component: the value ticks every 30s. The parent header block owns
// the "numeric" styling; this renders only the value span, tone-shifted as the
// cutoff approaches. suppressHydrationWarning because the server-render moment
// differs from the hydration moment by design.

import { useEffect, useState } from "react";
import { REFUND_LEDGER_CUTOFF_HOUR } from "@/lib/refunds-types";

function minutesUntilCutoff(now: Date): number {
  const cutoff = new Date(now);
  cutoff.setHours(REFUND_LEDGER_CUTOFF_HOUR, 0, 0, 0);
  return Math.floor((cutoff.getTime() - now.getTime()) / 60_000);
}

function formatCutoffRemaining(minutesLeft: number): string {
  const hours = Math.floor(minutesLeft / 60);
  const rest = minutesLeft % 60;
  return `${String(hours).padStart(2, "0")}h ${String(rest).padStart(2, "0")}m left`;
}

function cutoffToneClass(minutesLeft: number): string {
  if (minutesLeft < 30) return "text-negative-text";
  else if (minutesLeft < 180) return "text-warning-text";
  return "";
}

export function CutoffCountdown() {
  const [minutesLeft, setMinutesLeft] = useState<number>(() =>
    minutesUntilCutoff(new Date()),
  );

  useEffect(() => {
    const interval = setInterval(
      () => setMinutesLeft(minutesUntilCutoff(new Date())),
      30_000,
    );
    return () => clearInterval(interval);
  }, []);

  if (minutesLeft < 0) {
    return (
      <span suppressHydrationWarning className="text-content-secondary">
        Cutoff passed
      </span>
    );
  }
  return (
    <span suppressHydrationWarning className={cutoffToneClass(minutesLeft)}>
      {formatCutoffRemaining(minutesLeft)}
    </span>
  );
}
