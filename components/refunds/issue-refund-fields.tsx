"use client";

// components/refunds/issue-refund-fields.tsx
// The lower form block of the "Issue a refund" pane, wired to the real
// issueRefundAction. Renders only once a payment is resolved with a positive
// refundable balance, so paymentId travels as a hidden field and the amount
// defaults to the full balance.
//
// The routes-to-checker warning parses the amount exactly the way the server
// does (pattern match, integer minor-unit math) so the preview and the actual
// routing decision cannot disagree on values like 12.29. Every check here is a
// courtesy repeated server-side.

import { useActionState, useState } from "react";
import { issueRefundAction } from "@/app/refunds/actions";
import { IDLE_RESULT, type ActionResult } from "@/components/case/form-state";
import {
  REFUND_CHECKER_THRESHOLD_MINOR,
  REFUND_REASON_CODES,
  REFUND_REASON_DISPLAY,
  formatMoneyMinor,
  type RefundReasonCode,
} from "@/lib/refunds-types";

export interface IssueRefundFieldsProps {
  paymentId: string;
  currency: string;
  refundableMinor: number;
  actorUserId: string | null;
  blockedReason: string | null;
}

const FIELD =
  "h-[var(--size-base)] w-full border border-separator-secondary bg-surface-primary px-[var(--space-75)]";
const ACT = "action-text h-[var(--size-base)] border px-[var(--space-150)]";
const SEGMENT =
  "action-text flex h-[var(--size-base)] flex-1 items-center justify-center border";
const SEGMENT_ON = "border-accent-600 bg-accent-600 text-surface-primary";
const SEGMENT_OFF = "border-separator-secondary text-content-secondary";

function Labelled({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="flex flex-col gap-[var(--space-25)]">
      <span className="notation text-content-secondary">{label}</span>
      {children}
    </label>
  );
}

/**
 * "1,295.00" -> 129500, or null when unparseable. The same pattern and integer
 * arithmetic as the server action's parseAmountToMinor: Number(value) * 100
 * turns 12.29 into 1228.9999999999998 and would misroute the warning.
 */
function parseAmountToMinor(value: string): number | null {
  const cleaned = value.trim().replace(/,/g, "");
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(cleaned);
  if (match === null) return null;
  const minorDigits = (match[2] ?? "").padEnd(2, "0");
  const minor =
    Number.parseInt(match[1], 10) * 100 + Number.parseInt(minorDigits, 10);
  return Number.isSafeInteger(minor) ? minor : null;
}

export function IssueRefundFields({
  paymentId,
  currency,
  refundableMinor,
  actorUserId,
  blockedReason,
}: IssueRefundFieldsProps) {
  const fullAmount = formatMoneyMinor(refundableMinor, "").trim();
  const [mode, setMode] = useState<"full" | "partial">("full");
  const [amount, setAmount] = useState(fullAmount);
  const [note, setNote] = useState("");
  const [reasonCode, setReasonCode] = useState<RefundReasonCode>(
    REFUND_REASON_CODES[0],
  );
  const [result, formAction, pending] = useActionState(
    async (previous: ActionResult, formData: FormData) => {
      const next = await issueRefundAction(previous, formData);
      if (next.status === "success") {
        setMode("partial");
        setAmount("");
        setNote("");
      }
      return next;
    },
    IDLE_RESULT,
  );

  const reason = REFUND_REASON_DISPLAY[reasonCode];
  const parsedMinor = parseAmountToMinor(amount);
  const aboveThreshold =
    parsedMinor !== null && parsedMinor > REFUND_CHECKER_THRESHOLD_MINOR;
  const threshold = formatMoneyMinor(REFUND_CHECKER_THRESHOLD_MINOR, currency);
  const incomplete = amount.trim() === "" || note.trim() === "";
  const disabled = blockedReason !== null || pending;

  return (
    <form
      action={formAction}
      className="flex flex-col gap-[var(--space-100)] p-[var(--space-150)]"
    >
      <input type="hidden" name="paymentId" value={paymentId} />
      <fieldset
        disabled={disabled}
        className="flex flex-col gap-[var(--space-100)]"
      >
        <Labelled label="Refund type">
          <div className="flex">
            <button
              type="button"
              aria-pressed={mode === "full"}
              onClick={() => {
                setMode("full");
                setAmount(fullAmount);
              }}
              className={`${SEGMENT} ${mode === "full" ? SEGMENT_ON : SEGMENT_OFF}`}
            >
              Full balance
            </button>
            <button
              type="button"
              aria-pressed={mode === "partial"}
              onClick={() => setMode("partial")}
              className={`${SEGMENT} border-l-0 ${mode === "partial" ? SEGMENT_ON : SEGMENT_OFF}`}
            >
              Partial
            </button>
          </div>
        </Labelled>

        <Labelled label={`Amount (${currency})`}>
          <input
            name="amount"
            inputMode="decimal"
            value={amount}
            readOnly={mode === "full"}
            onChange={(event) => setAmount(event.target.value)}
            className={`${FIELD} numeric`}
          />
        </Labelled>

        <Labelled label="Reason code">
          <select
            name="reasonCode"
            value={reasonCode}
            onChange={(event) =>
              setReasonCode(event.target.value as RefundReasonCode)
            }
            className={FIELD}
          >
            {REFUND_REASON_CODES.map((code) => {
              const display = REFUND_REASON_DISPLAY[code];
              return (
                <option key={code} value={code}>
                  {`${display.label} - ${display.gl} - ${display.bucket}`}
                </option>
              );
            })}
          </select>
        </Labelled>
        <span className="notation text-content-secondary">
          Posts to {reason.gl}. Reconciles in bucket {reason.bucket} on the
          daily break report.
        </span>

        <Labelled label="Internal note (the checker sees this)">
          <textarea
            name="note"
            required
            rows={3}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            className="w-full border border-separator-secondary bg-surface-primary p-[var(--space-75)]"
          />
        </Labelled>
        <span className="notation text-content-secondary">
          Written verbatim to the append-only refund audit trail.
        </span>

        {aboveThreshold ? (
          <p className="flex flex-col gap-[var(--space-25)] border border-warning-base bg-warning-tint p-[var(--space-100)] text-warning-text">
            <span className="notation">Routes to a checker</span>
            <span>
              {formatMoneyMinor(parsedMinor, currency)} is above the {threshold}{" "}
              dual control threshold. You will not be able to approve your own
              item.
            </span>
          </p>
        ) : parsedMinor !== null ? (
          <span className="notation text-content-secondary">
            At or below {threshold} - approved on the spot, audited as
            auto-approved.
          </span>
        ) : null}

        <div className="flex gap-[var(--space-50)]">
          <button
            type="submit"
            disabled={incomplete}
            aria-busy={pending}
            className={`${ACT} flex-1 border-accent-600 bg-accent-600 text-surface-primary`}
          >
            {aboveThreshold ? "Submit for approval" : "Submit refund"}
          </button>
        </div>
        <span className="notation text-content-secondary">
          KEYSTONE {actorUserId ?? "no identity"}
        </span>
      </fieldset>

      {blockedReason === null ? null : (
        <p role="status" className="text-content-secondary">
          {blockedReason}
        </p>
      )}

      {result.status === "idle" ? null : result.status === "error" ? (
        <p
          role="alert"
          className="border border-negative-base border-l-2 bg-negative-tint px-[var(--space-100)] py-[var(--space-75)]"
        >
          <span className="notation text-negative-text">Refused</span>
          <br />
          {result.message}
        </p>
      ) : (
        <p
          role="status"
          className="border border-positive-base bg-positive-tint px-[var(--space-150)] py-[var(--space-100)] text-positive-text"
        >
          {result.message}
        </p>
      )}
    </form>
  );
}
