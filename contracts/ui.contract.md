# UI and seam contract

**Status: FROZEN when the S1 PR merges.** Added by S1 (`s1-scaffold`). Every
other file under `contracts/` is frozen as of S0 and must not be edited by any
lane. The single permitted post-S1 edit under `contracts/` is the integration
lane's resolver swap in `contracts/harness-resolver.ts` (see §9).

This file is the contract the seven parallel S2 lanes build against. If a lane
needs a signature that is not here, it does not exist yet: raise it rather than
inventing it, because another lane is compiling against the version below.

---

## 1. Ownership

One owner per path. A lane may read anything and may edit only what it owns.

| Path | Owner | Notes |
|---|---|---|
| `package.json`, `package-lock.json` | S1 | Frozen. No later lane adds, removes, or bumps a dependency. |
| `next.config.ts`, `tsconfig.json`, `postcss.config.mjs`, `eslint.config.mjs` | S1 | Frozen. |
| `scripts/check-node-version.mjs`, `.gitignore` | S1 | Frozen. |
| `vitest.config.mts` | S1, except the marked block | Frozen except the `TODO S2a` global-setup activation block, which S2a owns. |
| `drizzle.config.ts` | S1 | Frozen. |
| `drizzle.config.test.ts` | S2a | Does not exist yet. |
| `lib/config.ts` | S1 | Frozen. All database paths derive from `DATA_DIR`. |
| `contracts/**` | S0 | Frozen. S1 added only this file; integration may change only the resolver (§9). |
| `db/**`, `seed/**` | S2a | S1 created the initial shape; S2a owns it after merge. |
| `lib/db.ts`, `lib/data.ts`, `lib/backend-sqlite.ts` | S2a | S2a replaces the bodies in `lib/data.ts`; the signatures in §6–§8 stay identical. |
| `components/badge.tsx`, `components/data-grid.tsx`, `components/role-gate.tsx`, `lib/display.ts` | S1 | Read-only after S1. Shared by every UI lane. |
| `app/layout.tsx`, `app/error.tsx`, `app/not-found.tsx`, `app/globals.css`, `components/shell/**`, `components/modal/**` | S2d | S1 wrote the initial layout, tokens, and pass-through shell; S2d owns them after merge. |
| `app/page.tsx`, `app/queue/**`, `components/queue/**` | S2b | `app/page.tsx` is an S1 placeholder that S2b replaces with the `/queue` redirect. |
| `app/case/**`, `app/actions.ts`, `components/case/**` | S2c | |
| `app/audit/**`, `components/audit/**` | S2e | |
| `lib/screening/**`, `fixtures/watchman/**`, `components/screening/**` | S2f | S1 wrote the stub body only; the signature in §8 is frozen. |
| `README.md`, `docs/**`, `justfile`, `Dockerfile`, `compose.yaml`, `.dockerignore`, `AGENTS.md`, `CLAUDE.md` | S2g | |
| `app/fonts/**`, `public/**` | S1 | Self-hosted font binaries. Read-only. |

**Feature branches must rebase onto the merged S1 base before any product
implementation proceeds.** Contract-only preparation may run while S1 is in
flight; implementation against an unmerged guess is not permitted.

---

## 2. Design tokens

`app/globals.css` carries the complete token set from `docs/design-brief.md` as
`:root` custom properties, mapped into Tailwind v4 via `@theme inline`. Consume
tokens; do not hardcode hex values in components.

- Font tokens are named `--font-sans` (Open Sans), `--font-serif`, and
  `--font-mono` (PT Mono), fed by `next/font/local` variables set in
  `app/layout.tsx`. `next/font/google` is banned: it fetches CSS at build time
  and fails in a network-blocked build.
- Global `border-radius: 0` is enforced by a universal reset. The only element
  permitted to opt back in is the shell avatar, via `.avatar-circle`.
- Focus is a 2px dotted `--accent-700` (#00457E) ring via `:focus-visible`,
  per the design brief; it is applied centrally, so no lane re-implements it. When
  checking a focus colour on an element carrying `transition-colors`, sample
  after the transition settles or the computed value will read as the previous
  colour.
- Handwritten rules live in `@layer components` (`.surface-panel`,
  `.label-text`, `.notation`, `.action-text`, `.numeric`, `.avatar-circle`).

---

## 3. DataGrid (`components/data-grid.tsx`)

```ts
export interface DataGridColumn<Row> {
  key: string;
  header: ReactNode;
  width?: string;
  align?: "left" | "right";
  render: (row: Row) => ReactNode;
}

export interface DataGridProps<Row> {
  variant?: "grid" | "record";        // default "grid"
  columns: readonly DataGridColumn<Row>[];
  rows: readonly Row[];
  rowKey: (row: Row) => string;
  rowTone?: (row: Row) => Tone | null;
  selectedRowKey?: string | null;
  onRowClick?: (row: Row) => void;
  emptyMessage?: ReactNode;
  caption?: ReactNode;
}
```

- 36px header height and 36px row height in both variants.
- No zebra striping. Rows are separated by a single hairline; column separators
  are half-height rules.
- `grid` truncates overflowing cell content on one line; `record` wraps
  naturally over multiple lines. Truncation exists only in `grid`.
- Numeric and identifier columns use `align: "right"` plus the `.numeric` class
  so figures line up in PT Mono.
- `emptyMessage` renders instead of an empty body. A grid never renders zero
  rows silently.
- Every row carries a transparent 2px `border-y` reservation so selecting a row
  recolours the border instead of adding height and shifting the grid.
- Selection outranks `rowTone`: a selected row shows the selection blue and the
  accent top/bottom border, never the tone tint. Lanes must not re-add a tone
  background on a selected row.

`components/badge.tsx` exposes `Badge({ tone, emphasis?, children })` with
`Tone = "positive" | "negative" | "warning" | "info" | "neutral"`. Default
emphasis is the tinted, square-cornered treatment; `"loud"` is the solid
variant. Tone selection for domain values comes from `lib/display.ts`
(`statusTone`, `riskTone`, `actionTone`) so two lanes cannot disagree about
what colour "escalated" is.

---

## 4. Shell (`components/shell/app-shell.tsx`)

```ts
export function AppShell({ children }: { children: ReactNode }): ReactNode;
```

S1 ships a pass-through marked `TODO S2d`. S2d replaces the body with the real
chrome. **Pages render content only** — no lane adds a sidebar, header, or page
frame inside a route; that would double the chrome the moment S2d lands.

---

## 5. Role gate (`components/role-gate.tsx`)

```ts
export function RestrictedView({ allowed }: { allowed: readonly Role[] }): ReactNode;
```

Presentational only. It does **not** read cookies, decide access, accept
children, or fetch protected data. It renders the "you do not have access"
affordance and names the roles that do. Authorisation is a server decision made
before the protected data is loaded (`contracts/CONTRACT.md` criteria 2, 3, 7);
a component that hides already-fetched data is not access control.

---

## 6. Read seam (`lib/data.ts`) — FROZEN

```ts
listCases(filters: CaseFilters, sort?: CaseSort): Promise<KycCase[]>;
getCase(caseId: string): Promise<KycCase | null>;
getLatestDecision(caseId: string): Promise<Decision | null>;
getApplicantContext(applicantId: string): Promise<ApplicantContext>;
listAuditEvents(filters?: { caseId?: string; actorUserId?: string }): Promise<AuditEvent[]>;
listUsers(): Promise<User[]>;

type CaseSortField = "createdAt" | "updatedAt" | "slaDueAt" | "riskLevel" | "status" | "id";
interface CaseSort { field: CaseSortField; direction: "asc" | "desc" }
interface ApplicantContext { applicant: Applicant | null; cases: KycCase[] }
interface User { id: string; name: string; role: Role; email: string }
```

- `listCases` returns **every** matching row. No hidden limit and no default
  top-N (`contracts/CONTRACT.md` criterion 6). If pagination is ever added it is
  an explicit parameter plus a total, never a silent cap.
- Filters intersect: `status`, `riskLevel`, `assignedTo`, and `query` are ANDed,
  and `query` matches case id or applicant name, case-insensitively.
- Default order is `updatedAt` descending when `sort` is omitted.
- `getCase` returns `null` for an unknown id — not a throw, not an
  empty-but-truthy object (criterion 8).
- `getLatestDecision` returns the most recent decision by `createdAt`, or `null`.
- `listAuditEvents` returns events ascending by `createdAt` (criterion 10).
- Every ordering compares `createdAt`/`updatedAt`/`slaDueAt` as **raw strings**,
  never as parsed instants. They live in a TEXT column, the oracle orders them
  with `localeCompare`, and S2a orders them with SQLite's lexicographic
  `ORDER BY`; the fixture carries non-`Z` offsets for which the two orders
  disagree.
- No page or component imports from `db/**` or `lib/db.ts` directly. The seam is
  the only door.

**S1 implementation:** a 40-case in-memory fixture containing all six acceptance
anchor ids — `case-fresh-open`, `case-supervisor-decided`, `case-analyst-decided`,
`case-admin-decided`, `case-approved-1`, `case-query-target` — plus a deliberate
sample of `seed/ODDITIES.md` hazards (non-Latin and RTL names, a duplicate
applicant with conflicting DOBs, one applicant holding several cases, stale
in-review cases past SLA, non-`Z` UTC offsets, a legacy empty-reason decision,
and superseded analyst decisions). S2a replaces the bodies with SQLite queries
and changes nothing above.

**Frozen audit sentinels (R24/AC6).** These two `detail` substrings are part of
the contract, not incidental fixture prose. S2a's seed must carry them forward
verbatim, and audit-lane assertions may match on them:

| `listAuditEvents({ caseId })` | Exact substring that must appear in some `detail` |
|---|---|
| `case-supervisor-decided` | `needs a second look` |
| `case-analyst-decided` | `flagged for supervisor review` |

---

## 7. Write seam (`lib/data.ts`) — FROZEN

```ts
interface DecisionWrite {
  caseId: string;
  action: DecisionAction;
  reason: string;                        // trimmed, non-empty
  actorUserId: string;                   // server-derived
  actorRole: Role;                       // server-derived
  auditDetail: string;
  expectedPriorDecisionId: string | null;
}

interface AssignmentWrite {
  caseId: string;
  assignedTo: string | null;
  actorUserId: string;                   // server-derived
  actorRole: Role;                       // server-derived
  auditDetail: string;
}

type WriteErrorCode =
  | "case_not_found"
  | "empty_reason"
  | "stale_prior_decision"
  | "unknown_assignee";

class WriteError extends Error { readonly code: WriteErrorCode }

commitDecision(write: DecisionWrite): Promise<Decision>;
commitAssignment(write: AssignmentWrite): Promise<KycCase>;
```

Transaction rules:

- `commitDecision` runs **one** transaction: insert exactly one decision, map
  `approve → approved`, `reject → rejected`, `escalate → escalated` inside the
  seam, update the case, and append exactly one `decision_made` audit event. It
  re-reads the latest decision inside the transaction and throws
  `stale_prior_decision` when it does not match `expectedPriorDecisionId`.
- `commitAssignment` runs **one** transaction: update `assignedTo` and
  `updatedAt`, then append exactly one `case_assigned` audit event.
- Check-and-mutate is **atomic**: two concurrent `commitDecision` calls carrying
  the same `expectedPriorDecisionId` must produce exactly one success and one
  `stale_prior_decision`, one decision row and one audit row. S1 serializes the
  writes through an in-process queue; S2a must preserve this with a single
  SQLite transaction per commit, not by re-reading and hoping.
- Every successful write appends exactly one audit row (criterion 4). Every
  failure rolls back and leaves every table byte-identical.
- Decision ids, audit ids, and timestamps are generated **inside** the seam.
  Callers never supply them.
- The **caller** owns role-rank policy and `revalidatePath`. `WriteErrorCode`
  deliberately has no role member: an unauthorised call must be rejected in the
  server action before it reaches the seam.
- `actorUserId` and `actorRole` are server-derived from the session cookie.
  A form field carrying either value is a forgery vector and must be ignored.

---

## 8. Screening seam (`lib/screening/index.ts`) — FROZEN

```ts
interface ScreeningHit { matchedName: string; score: number; sourceList: string; program?: string }
interface ScreeningResult {
  applicantId: string;
  status: "not_run" | "clear" | "hit";
  hits: readonly ScreeningHit[];
  screenedAt?: string;                   // ISO 8601, absent when never screened
}

screenApplicant(applicantId: string): Promise<ScreeningResult>;
```

S1 ships a stub returning `{ status: "not_run", hits: [] }` with no timestamp,
matching `contracts/external-systems.contract.md` §3, which records SENTRY as
NOT PLUMBED. A fabricated `clear` would assert a screening that never ran. S2f
replaces the body; the case page consuming this seam does not change.

---

## 9. Oracle and the clean-main baseline

`contracts/harness-resolver.ts` points at `tests/reference-backend.ts` and stays
there until the integration lane, which changes **only** the resolver's import
and registration to `lib/backend-sqlite.ts`. No lane edits the harness, the
acceptance tests, or any other contract file.

Clean-main baseline recorded on `s1-scaffold` at the S1 head commit — later
lanes must match this exactly, not a prose test total:

```text
 Test Files  4 passed (4)
      Tests  13 passed | 1 skipped (14)
```

Inventory (`npx vitest run --reporter=verbose`):

| File | Test | Status |
|---|---|---|
| decisions | criterion 1: rejects reason `""` loudly and writes no rows | passed |
| decisions | criterion 1: rejects reason `"   "` loudly and writes no rows | passed |
| decisions | criterion 2: analyst cannot override a supervisor decision | passed |
| decisions | criterion 3: supervisor override succeeds and supersedes an analyst decision | passed |
| decisions | criterion 7: supervisor cannot override an admin decision | passed |
| decisions | decideCase on an unknown case id throws | passed |
| audit | criterion 4: decideCase increases the audit count by exactly one | passed |
| audit | criterion 5: raw UPDATE/DELETE rejected by the DB-level trigger | **skipped** |
| audit | criterion 5: the `KycBackend` interface exposes no update/delete method | passed |
| audit | criterion 10: audit events returned ascending by `createdAt` | passed |
| queue | criterion 6: returns all 1,200 seeded rows | passed |
| queue | criterion 9: an open/in_review filter excludes an approved case | passed |
| queue | filters intersect rather than OR | passed |
| cases | criterion 8: unknown id returns `null` | passed |

The single skip is capability-conditional, not a hidden failure: the test calls
`backend.attemptRawAuditMutation?.()`, which the in-memory reference backend
does not implement because there is no database to attack. The skip converts to
a pass at the integration ORACLE GATE, when the resolver points at the SQLite
backend and the `audit_events` triggers (§10) execute the attack for real.
**A lane that turns 13/1 into 14/0 before that swap has changed the oracle and
is wrong.**

---

## 10. Database invariants

- `lib/config.ts` exports `DB_PATH` and `TEST_DB_PATH`, both derived from a
  single `DATA_DIR`.
- `lib/db.ts` exposes `createDbConnection(dbPath?)`, a cheap factory. There is no
  module-level singleton: Next route handlers and the CLI must be able to open
  and close independently.
- `db/triggers.sql` installs `audit_events_no_update` (BEFORE UPDATE) and
  `audit_events_no_delete` (BEFORE DELETE) on `audit_events`, both
  `RAISE(ABORT, …)`. `npm run db:push` applies them with `sqlite.exec()`, counts
  them in `sqlite_master`, and throws when the count is wrong. Append-only is a
  database guarantee, not an application convention.
- `decisions.is_legacy_missing_reason` is seed-only. It exists so the seeded
  pre-compliance-rule rows in `seed/ODDITIES.md` can be excluded rather than
  tripping over the mandatory-reason rule, and it is deliberately absent from
  `contracts/types.ts`.
- Timestamps are stored as ISO 8601 **text**, not epoch integers, because the
  seed carries non-`Z`, non-whole-hour offsets that a numeric column would
  silently normalise away.
