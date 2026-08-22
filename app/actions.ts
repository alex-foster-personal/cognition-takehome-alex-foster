"use server";

// Case server actions: the authorisation boundary.
//
// Identity is derived here from the `demo-role` cookie and is never read from
// the submitted form. A payload carrying `actingUserId` or `actingRole` is
// ignored outright - the role gate in the UI is presentation, and disabling a
// button is not a permission check.
//
// Division of labour with the frozen write seam (contracts/ui.contract.md
// section 7): this module owns identity, role-rank policy, the
// expectedPriorDecisionId it hands over, revalidation, and the mapping from
// WriteError to a message a reviewer can act on. The seam owns the
// transaction, the action-to-status mapping, id and timestamp generation, and
// the append of exactly one audit event.

import { revalidatePath } from "next/cache";
import type { DecisionAction } from "@/contracts/types";
import { resolveActor } from "@/app/case/_lib/identity";
import {
  canOverride,
  canSupersede,
  capitalise,
  roleWithArticle,
} from "@/app/case/_lib/policy";
import {
  WriteError,
  commitAssignment,
  commitDecision,
  getCase,
  getLatestDecision,
  listUsers,
  type WriteErrorCode,
} from "@/lib/data";
import { formatRole } from "@/lib/display";
import type { ActionResult } from "@/components/case/form-state";

const DECISION_ACTIONS: readonly DecisionAction[] = [
  "approve",
  "reject",
  "escalate",
];

const DECISION_VERBS: Record<DecisionAction, string> = {
  approve: "approved",
  reject: "rejected",
  escalate: "escalated",
};

const WRITE_ERROR_MESSAGES: Record<WriteErrorCode, string> = {
  case_not_found: "That case no longer exists. Nothing was written.",
  empty_reason: "A decision reason is required. Nothing was written.",
  stale_prior_decision:
    "Another reviewer decided this case while this page was open. Reload and try again. Nothing was written.",
  unknown_assignee: "That user is not in the directory. Nothing was written.",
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

function parseDecisionAction(value: string): DecisionAction | null {
  return DECISION_ACTIONS.find((action) => action === value) ?? null;
}

function writeErrorResult(error: unknown): ActionResult | null {
  return error instanceof WriteError
    ? failure(WRITE_ERROR_MESSAGES[error.code])
    : null;
}

export async function decideCaseAction(
  _previous: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const actor = await resolveActor();
  if (actor === null) return failure(NO_IDENTITY);

  const caseId = readText(formData, "caseId");
  const action = parseDecisionAction(readText(formData, "action"));
  const reason = readText(formData, "reason").trim();
  // What the page showed when it rendered; compared against the current head
  // so a decision taken on a stale view is refused before it reaches the seam.
  const renderedPriorDecisionId =
    readText(formData, "renderedPriorDecisionId") || null;

  if (action === null) return failure("Choose approve, reject, or escalate.");
  if (reason.length === 0) {
    return failure("A decision reason is required. Nothing was written.");
  }

  const kycCase = await getCase(caseId);
  if (kycCase === null) return failure(WRITE_ERROR_MESSAGES.case_not_found);

  const prior = await getLatestDecision(caseId);
  const priorDecisionId = prior?.id ?? null;
  if (priorDecisionId !== renderedPriorDecisionId) {
    return failure(WRITE_ERROR_MESSAGES.stale_prior_decision);
  }

  if (prior !== null && !canSupersede(actor.role, prior.decidedByRole)) {
    return failure(
      `${capitalise(roleWithArticle(actor.role))} cannot supersede a decision made by ${roleWithArticle(
        prior.decidedByRole,
      )}. Nothing was written.`,
    );
  }

  try {
    await commitDecision({
      caseId,
      action,
      reason,
      actorUserId: actor.userId,
      actorRole: actor.role,
      auditDetail: `${DECISION_VERBS[action]} with reason: ${reason}`,
      expectedPriorDecisionId: priorDecisionId,
    });
  } catch (error) {
    const mapped = writeErrorResult(error);
    if (mapped !== null) return mapped;
    throw error;
  }

  revalidatePath(`/case/${caseId}`);
  return success(
    `Case ${DECISION_VERBS[action]} as ${formatRole(actor.role).toLowerCase()}.`,
  );
}

export async function assignCaseAction(
  _previous: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const actor = await resolveActor();
  if (actor === null) return failure(NO_IDENTITY);

  // Same convention as decideCaseAction: the actor comes from the cookie via
  // resolveActor and the role-rank policy is checked HERE, not in the frozen
  // write seam. Assignment is a supervisor-rank capability; the read-only
  // control an analyst sees is presentation, this refusal is the boundary.
  if (!canOverride(actor.role)) {
    return failure(
      `${capitalise(roleWithArticle(actor.role))} cannot assign cases; assignment is restricted to supervisors and admins. Nothing was written.`,
    );
  }

  const caseId = readText(formData, "caseId");
  const assignedTo = readText(formData, "assignedTo") || null;

  const kycCase = await getCase(caseId);
  if (kycCase === null) return failure(WRITE_ERROR_MESSAGES.case_not_found);

  const assignee =
    assignedTo === null
      ? null
      : ((await listUsers()).find((user) => user.id === assignedTo) ?? null);
  if (assignedTo !== null && assignee === null) {
    return failure(WRITE_ERROR_MESSAGES.unknown_assignee);
  }

  if ((kycCase.assignedTo ?? null) === assignedTo) {
    return failure(
      "That is already the current assignment. Nothing was written.",
    );
  }

  const detail =
    assignee === null
      ? `unassigned by ${actor.userId}`
      : `assigned to ${assignee.name} (${assignee.id}) by ${actor.userId}`;

  try {
    await commitAssignment({
      caseId,
      assignedTo,
      actorUserId: actor.userId,
      actorRole: actor.role,
      auditDetail: detail,
    });
  } catch (error) {
    const mapped = writeErrorResult(error);
    if (mapped !== null) return mapped;
    throw error;
  }

  revalidatePath(`/case/${caseId}`);
  return success(
    assignee === null
      ? "Case unassigned."
      : `Case assigned to ${assignee.name}.`,
  );
}
