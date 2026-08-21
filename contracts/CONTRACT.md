# CONTRACT.md - KYC review queue

Frozen contract for the app. Every phase after P1's first iteration codes to
this file, not to each other's WIP. See `BUILD-PLAN.md` section 4 for why
(integration debt is accepted and cleaned in P3; serialization is expensive).

Types referenced below live in `contracts/types.ts`.

## Route map

| Route        | Purpose                                                                  | Roles                      |
| ------------ | ------------------------------------------------------------------------ | -------------------------- |
| `/`          | Redirects to `/queue`.                                                   | analyst, supervisor, admin |
| `/queue`     | Filterable case queue (status, risk, assignee, text query).              | analyst, supervisor, admin |
| `/case/[id]` | Applicant info, document metadata, decision panel, per-case audit trail. | analyst, supervisor, admin |
| `/audit`     | Global append-only audit event log across all cases.                     | supervisor, admin          |

The role switcher is a visible context control (auth stub, no real SSO - see
`BUILD-PLAN.md` section 1). It is not a route.

## Server-action signatures

```ts
import type {
  KycCase,
  CaseFilters,
  Decision,
  DecisionAction,
  AuditEvent,
  Role,
} from "@/contracts/types";

// Returns ALL rows matching filters - callers must not silently truncate.
// Pagination, if implemented, is explicit (page/pageSize params + a total
// count), never a hidden top-N.
function listCases(filters: CaseFilters): Promise<KycCase[]>;

function getCase(caseId: string): Promise<KycCase | null>;

// Writes exactly one Decision row and exactly one AuditEvent row, or throws
// and writes neither (no partial mutation). Rejects (does not silently
// ignore) a role that is not permitted to act, per the role-enforcement
// acceptance criteria below.
function decideCase(input: {
  caseId: string;
  action: DecisionAction;
  reason: string;
  actingUserId: string;
  actingRole: Role;
}): Promise<Decision>;

function listAuditEvents(filters?: {
  caseId?: string;
  actorUserId?: string;
}): Promise<AuditEvent[]>;
// (actorUserId added Wed 19 Aug - the /audit page filters by actor; the
// original contract could not express the requirement it exists to serve.)
```

## Reserved and unwritten

`AuditEvent.eventType` has four members and only two of them can ever be
produced by this codebase. Both gaps are deliberate, and the note is here
rather than fixed by deleting the members, because deleting them would edit
the frozen contract for cosmetics.

- `case_viewed` - **reserved, never written.** PII read-logging is genuinely
  correct for a KYC system, and it is not implemented here for two reasons:
  it needs a retention and volume answer this build has not made, and writing
  one row per case open would bury every real mutation on `/audit` under view
  events during a demo.
- `role_switched` - **reserved, never written**, and criterion 4's Wed 19 Aug
  amendment forbids writing it. The switcher is a demo auth stub; auditing it
  would imply a verification that never happened.

`case_assigned` and `decision_made` are the two that real code paths produce.

## Acceptance criteria

1. [if] `decideCase` is called with `reason: ""` or `reason: "   "` [then] it
   throws and writes no `Decision` or `AuditEvent` row.
2. [if] an `analyst` calls `decideCase` on a case whose most recent decision
   was made by a `supervisor` [then] the call is rejected server-side (not
   merely hidden in the UI) and no new `Decision` row is written.
3. [if] a `supervisor` calls `decideCase` on a case whose most recent
   decision was made by an `analyst` [then] the call succeeds and the new
   decision supersedes the prior one.
4. [if] any CASE mutation (a decision, an assignment change) runs
   successfully [then] exactly one row is appended to `audit_events` for it -
   never zero, never more than one. (Amended Wed 19 Aug: role switches are
   excluded - the switcher is a demo-only auth stub, `AuditEvent.caseId` is
   deliberately non-nullable, and auditing a stub would imply a verification
   that never happened. A real SSO integration would log auth events in a
   separate `system_events` stream, not here. See .learnings L0009 gap.)
5. [if] code anywhere attempts to update or delete an existing row in
   `audit_events` [then] no such code path exists in server actions; audit
   history is append-only by construction, not by convention.
6. [if] the seeded database has 1,200 `kyc_cases` rows and `listCases` is
   called with a filter matching all of them [then] the returned array (or
   the reported count alongside a paginated result) reflects all 1,200 rows,
   not a silently truncated subset.
7. [if] a request reaches a server action with a `Role` that the action does
   not permit (e.g. `analyst` calling an admin-only path) [then] the server
   action itself rejects the call; the UI hiding the control is a
   convenience, never the enforcement boundary.
8. [if] `getCase` is called with an id that does not exist [then] it returns
   `null`, not a thrown error and not an empty-but-truthy object.
9. [if] a case has `status: "approved"` or `"rejected"` [then] it does not
   appear in a queue filter for `status: ["open", "in_review"]`.
10. [if] `listAuditEvents({ caseId })` is called for a case with N decisions
    made against it [then] the result contains at least N audit events (one
    per decision), ordered by `createdAt` ascending, and never fewer than N.
