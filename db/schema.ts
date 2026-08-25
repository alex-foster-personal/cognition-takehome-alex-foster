// db/schema.ts
// Drizzle schema for the KYC review queue. Shapes are compatible with
// contracts/types.ts - the TypeScript contract stays the single definition of
// the domain types; this file is only how those rows are stored.
//
// Timestamps are stored as ISO 8601 strings, not epoch integers, because
// seed/ODDITIES.md deliberately carries non-`Z`, non-whole-hour UTC offsets
// (e.g. `+05:45`, `+14:00`, `-12:00`) that a numeric column would silently
// normalise away.
//
// Ownership: S2a owns this file after S1 merges.

import { sql } from "drizzle-orm";
import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const users = sqliteTable("users", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  role: text("role", { enum: ["analyst", "supervisor", "admin"] }).notNull(),
  email: text("email").notNull(),
});

export const applicants = sqliteTable("applicants", {
  id: text("id").primaryKey(),
  fullName: text("full_name").notNull(),
  dateOfBirth: text("date_of_birth").notNull(),
  nationality: text("nationality").notNull(),
  email: text("email").notNull(),
});

export const kycCases = sqliteTable(
  "kyc_cases",
  {
    id: text("id").primaryKey(),
    applicantId: text("applicant_id")
      .notNull()
      .references(() => applicants.id),
    status: text("status", {
      enum: ["open", "in_review", "approved", "rejected", "escalated"],
    }).notNull(),
    riskLevel: text("risk_level", {
      enum: ["low", "medium", "high"],
    }).notNull(),
    assignedTo: text("assigned_to"),
    documentCount: integer("document_count").notNull().default(0),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
    slaDueAt: text("sla_due_at").notNull(),
  },
  (table) => [
    index("kyc_cases_applicant_id_idx").on(table.applicantId),
    index("kyc_cases_status_idx").on(table.status),
    index("kyc_cases_risk_level_idx").on(table.riskLevel),
    index("kyc_cases_assigned_to_idx").on(table.assignedTo),
  ],
);

export const decisions = sqliteTable(
  "decisions",
  {
    id: text("id").primaryKey(),
    caseId: text("case_id")
      .notNull()
      .references(() => kycCases.id),
    action: text("action", {
      enum: ["approve", "reject", "escalate"],
    }).notNull(),
    reason: text("reason").notNull(),
    decidedByUserId: text("decided_by_user_id").notNull(),
    decidedByRole: text("decided_by_role", {
      enum: ["analyst", "supervisor", "admin"],
    }).notNull(),
    createdAt: text("created_at").notNull(),
    // Seed-only marker for the 30 pre-compliance-rule rows described in
    // seed/ODDITIES.md. Deliberately absent from contracts/types.ts: it is a
    // property of the seeded history, not of the domain type, and acceptance
    // tests use it to exclude legacy rows instead of tripping over them.
    isLegacyMissingReason: integer("is_legacy_missing_reason", {
      mode: "boolean",
    })
      .notNull()
      .default(false),
  },
  (table) => [
    index("decisions_case_id_idx").on(table.caseId),
    index("decisions_created_at_idx").on(table.createdAt),
  ],
);

export const auditEvents = sqliteTable(
  "audit_events",
  {
    id: text("id").primaryKey(),
    caseId: text("case_id")
      .notNull()
      .references(() => kycCases.id),
    actorUserId: text("actor_user_id").notNull(),
    actorRole: text("actor_role", {
      enum: ["analyst", "supervisor", "admin"],
    }).notNull(),
    // `case_viewed` and `role_switched` are reserved and never written by this
    // codebase (contracts/CONTRACT.md "Reserved and unwritten"). They stay in
    // the enum because deleting them would edit a frozen contract.
    eventType: text("event_type", {
      enum: ["case_viewed", "decision_made", "case_assigned", "role_switched"],
    }).notNull(),
    detail: text("detail").notNull(),
    createdAt: text("created_at")
      .notNull()
      .default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ','now'))`),
  },
  (table) => [
    index("audit_events_case_id_idx").on(table.caseId),
    index("audit_events_actor_user_id_idx").on(table.actorUserId),
    index("audit_events_created_at_idx").on(table.createdAt),
  ],
);

// ---------------------------------------------------------------------------
// Durable sync journal (lib/sync/engine.ts).
//
// The estate-of-record for KYC cases is the external estate API
// (mocks/estate-api/ in this demo); this app is a downstream sync consumer.
// These three tables are the write-ahead journal that makes that sync a
// durable execution: every saga step records itself here before and after it
// runs, so a process killed mid-run resumes (or compensates) from the journal
// on restart instead of losing or double-applying work. tests/sync/ proves
// both paths by actually killing the process.
// ---------------------------------------------------------------------------

export const syncRuns = sqliteTable("sync_runs", {
  id: text("id").primaryKey(),
  sagaName: text("saga_name").notNull(),
  status: text("status", {
    enum: ["running", "succeeded", "compensated", "failed"],
  }).notNull(),
  startedAt: text("started_at").notNull(),
  finishedAt: text("finished_at"),
  error: text("error"),
});

export const syncSteps = sqliteTable(
  "sync_steps",
  {
    id: text("id").primaryKey(),
    runId: text("run_id")
      .notNull()
      .references(() => syncRuns.id),
    stepIndex: integer("step_index").notNull(),
    stepName: text("step_name").notNull(),
    status: text("status", {
      enum: ["started", "done", "failed", "compensated"],
    }).notNull(),
    attempts: integer("attempts").notNull().default(1),
    // JSON snapshot of the saga context AFTER this step completed. Resume
    // rebuilds its context from the last done step's checkpoint, so every
    // saga context must stay JSON-serialisable.
    checkpointJson: text("checkpoint_json"),
    error: text("error"),
    startedAt: text("started_at").notNull(),
    finishedAt: text("finished_at"),
  },
  (table) => [index("sync_steps_run_id_idx").on(table.runId)],
);

// Single-row-per-key durable state the sagas advance (e.g. the estate API
// sync cursor). Kept out of the run journal because it outlives any one run.
export const syncState = sqliteTable("sync_state", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});

// ---------------------------------------------------------------------------
// Refunds (app/refunds - the second application built on this scaffold).
//
// Strictly additive: nothing above this line changed to make room for it, and
// that is the point being demonstrated. The refund tables reuse the same
// conventions as the KYC tables - text ids, ISO 8601 timestamps as TEXT, enums
// declared on the column - so one mental model covers both apps.
//
// Money is stored in MINOR UNITS as an integer. A float column would make the
// over-refund guard in lib/refunds.ts (`sum(refunds) + new <= payment`) an
// approximate comparison, and an approximate comparison is not a control.
// ---------------------------------------------------------------------------

export const payments = sqliteTable("payments", {
  id: text("id").primaryKey(),
  customerName: text("customer_name").notNull(),
  amountMinor: integer("amount_minor").notNull(),
  currency: text("currency").notNull(),
  method: text("method").notNull(),
  settledAt: text("settled_at").notNull(),
});

export const refunds = sqliteTable(
  "refunds",
  {
    id: text("id").primaryKey(),
    paymentId: text("payment_id")
      .notNull()
      .references(() => payments.id),
    amountMinor: integer("amount_minor").notNull(),
    reasonCode: text("reason_code", {
      enum: [
        "DUPLICATE_CHARGE",
        "GOODS_NOT_RECEIVED",
        "GOODS_RETURNED",
        "CUSTOMER_REQUEST",
        "SERVICE_FAILURE",
      ],
    }).notNull(),
    // Not nullable, and not defaulted: a refund with no written reason is the
    // row a reconciliation asks about six months later.
    note: text("note").notNull(),
    state: text("state", {
      enum: ["awaiting_checker", "approved", "rejected"],
    }).notNull(),
    makerUserId: text("maker_user_id").notNull(),
    makerRole: text("maker_role", {
      enum: ["analyst", "supervisor", "admin"],
    }).notNull(),
    // Null on a refund still awaiting a checker, and null on one auto-approved
    // under the threshold. Those two are distinguished by `state`, and the
    // audit row says which of them happened.
    checkerUserId: text("checker_user_id"),
    checkerRole: text("checker_role", {
      enum: ["analyst", "supervisor", "admin"],
    }),
    createdAt: text("created_at").notNull(),
    decidedAt: text("decided_at"),
  },
  (table) => [
    index("refunds_payment_id_idx").on(table.paymentId),
    index("refunds_state_idx").on(table.state),
    index("refunds_created_at_idx").on(table.createdAt),
  ],
);

export const refundAuditEvents = sqliteTable(
  "refund_audit_events",
  {
    id: text("id").primaryKey(),
    refundId: text("refund_id")
      .notNull()
      .references(() => refunds.id),
    actorUserId: text("actor_user_id").notNull(),
    actorRole: text("actor_role", {
      enum: ["analyst", "supervisor", "admin"],
    }).notNull(),
    eventType: text("event_type", {
      enum: [
        "refund_requested",
        "refund_auto_approved",
        "refund_approved",
        "refund_rejected",
      ],
    }).notNull(),
    detail: text("detail").notNull(),
    createdAt: text("created_at")
      .notNull()
      .default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ','now'))`),
  },
  (table) => [
    index("refund_audit_events_refund_id_idx").on(table.refundId),
    index("refund_audit_events_created_at_idx").on(table.createdAt),
  ],
);

export type UserRow = typeof users.$inferSelect;
export type ApplicantRow = typeof applicants.$inferSelect;
export type KycCaseRow = typeof kycCases.$inferSelect;
export type DecisionRow = typeof decisions.$inferSelect;
export type AuditEventRow = typeof auditEvents.$inferSelect;
export type SyncRunRow = typeof syncRuns.$inferSelect;
export type SyncStepRow = typeof syncSteps.$inferSelect;
export type PaymentRow = typeof payments.$inferSelect;
export type RefundRow = typeof refunds.$inferSelect;
export type RefundAuditEventRow = typeof refundAuditEvents.$inferSelect;
