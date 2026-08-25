"use server";

// Refund server actions: the authorisation boundary for the second app.
//
// Same rule as app/actions.ts, for the same reason: identity is derived HERE
// from the `demo-role` cookie and is never read from the submitted form. A
// payload carrying `makerUserId`, `checkerRole` or anything like them is
// ignored outright. Disabling a button is presentation, not a permission check.
//
// Division of labour with lib/refunds.ts: this module owns identity, parsing
// the form, revalidation, and the mapping from RefundError to a message an
// operator can act on. lib/refunds.ts owns the transaction, the threshold, the
// over-refund guard, the dual-control rule, and the single audit append.

import { revalidatePath } from "next/cache";
import { resolveActor } from "@/app/case/_lib/identity";
import type { ActionResult } from "@/components/case/form-state";
import {
  RefundError,
  decideRefund,
  getPayment,
  issueRefund,
  type RefundErrorCode,
} from "@/lib/refunds";
import {
  REFUND_REASON_CODES,
  REFUND_REASON_LABELS,
  formatMoneyMinor,
  type RefundReasonCode,
} from "@/lib/refunds-types";

const REFUNDS_PATH = "/refunds";

const REFUND_ERROR_MESSAGES: Record<RefundErrorCode, string> = {
  payment_not_found: "That payment no longer exists. Nothing was written.",
  invalid_amount:
    "Enter a refund amount as a positive number with at most two decimal places. Nothing was written.",
  empty_note: "A refund note is required. Nothing was written.",
  over_refund:
    "That is more than the payment has left to refund. Nothing was written.",
  refund_not_found: "That refund no longer exists. Nothing was written.",
  not_awaiting_checker:
    "Another checker decided this refund while this page was open. Reload and try again. Nothing was written.",
  checker_rank:
    "Approving refunds is restricted to supervisors and admins. Nothing was written.",
  dual_control:
    "Dual control: you raised this refund, so you cannot approve or reject it. Nothing was written.",
};

const NO_IDENTITY =
  "No demo identity is set on this session, so the action was refused. Pick a role and try again.";

function failure(message: string): ActionResult {
  return { status: "error", message };
}

function success(message: string): ActionResult {
  return { status: "success", message };
}

function readText(formData: FormData, field: string): string {
  const value = formData.get(field);
  return typeof value === "string" ? value : "";
}

/**
 * "1,295.00" -> 129500. Parsed by pattern and multiplied as an integer rather
 * than by `Number(value) * 100`, which turns 12.29 into 1228.9999999999998 and
 * would quietly refund a penny less than the operator typed.
 */
function parseAmountToMinor(value: string): number | null {
  const cleaned = value.trim().replace(/,/g, "");
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(cleaned);
  if (!match) return null;
  const minorDigits = (match[2] ?? "").padEnd(2, "0");
  const minor =
    Number.parseInt(match[1], 10) * 100 + Number.parseInt(minorDigits, 10);
  return Number.isSafeInteger(minor) ? minor : null;
}

function parseReasonCode(value: string): RefundReasonCode | null {
  return REFUND_REASON_CODES.find((code) => code === value) ?? null;
}

function refundErrorResult(error: unknown): ActionResult | null {
  return error instanceof RefundError
    ? failure(REFUND_ERROR_MESSAGES[error.code])
    : null;
}

export async function issueRefundAction(
  _previous: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const actor = await resolveActor();
  if (actor === null) return failure(NO_IDENTITY);

  const paymentId = readText(formData, "paymentId");
  const amountMinor = parseAmountToMinor(readText(formData, "amount"));
  const reasonCode = parseReasonCode(readText(formData, "reasonCode"));
  const note = readText(formData, "note").trim();

  if (paymentId.length === 0) return failure("Choose a payment to refund.");
  if (amountMinor === null || amountMinor <= 0) {
    return failure(REFUND_ERROR_MESSAGES.invalid_amount);
  }
  if (reasonCode === null) return failure("Choose a reason code.");
  if (note.length === 0) return failure(REFUND_ERROR_MESSAGES.empty_note);

  let refund;
  try {
    refund = await issueRefund({
      paymentId,
      amountMinor,
      reasonCode,
      note,
      makerUserId: actor.userId,
      makerRole: actor.role,
    });
  } catch (error) {
    const mapped = refundErrorResult(error);
    if (mapped !== null) return mapped;
    throw error;
  }

  revalidatePath(REFUNDS_PATH);
  // The currency is a property of the payment, so it is read back rather than
  // assumed or taken from the form. A confirmation quoting the wrong currency
  // is worse than one quoting no amount at all.
  const payment = await getPayment(paymentId);
  const amount = formatMoneyMinor(
    refund.amountMinor,
    payment?.currency ?? "",
  ).trim();
  return success(
    refund.state === "approved"
      ? `Refund of ${amount} auto-approved against ${paymentId} (${REFUND_REASON_LABELS[reasonCode]}).`
      : `Refund of ${amount} raised against ${paymentId} and sent for checker approval.`,
  );
}

export async function decideRefundAction(
  _previous: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const actor = await resolveActor();
  if (actor === null) return failure(NO_IDENTITY);

  const refundId = readText(formData, "refundId");
  const raw = readText(formData, "decision");
  if (raw !== "approve" && raw !== "reject") {
    return failure("Choose approve or reject.");
  }

  try {
    await decideRefund({
      refundId,
      decision: raw,
      checkerUserId: actor.userId,
      checkerRole: actor.role,
    });
  } catch (error) {
    const mapped = refundErrorResult(error);
    if (mapped !== null) return mapped;
    throw error;
  }

  revalidatePath(REFUNDS_PATH);
  return success(
    raw === "approve"
      ? `Refund ${refundId} approved as checker.`
      : `Refund ${refundId} rejected as checker.`,
  );
}
