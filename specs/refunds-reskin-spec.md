# Refunds reskin - spec

Written Mon 25 Aug 2026 by the coordinating session. Two lanes run this spec IN PARALLEL with zero dependencies between them: **Lane A (UI reskin)** and **Lane B (synthetic data)**. Each lane owns a disjoint file set (ownership table at the end). Final integration and gate re-run happen in the coordinating session after both lanes land.

## Why

The shipped `/refunds` page is functionally correct (server-enforced SoD, append-only audit, 100 tests, 14/14 acceptance) but visually it is a thin single-column CRUD page. The mocked v0.1 front page built on the estate branch is the design spec: a dense three-column payment-operations console. This reskin ports that layout onto the real, gate-verified backend.

**Design source of truth:** `/Users/dev/code/cognition-takehome-alex-foster/app/apps/_pages/refunds.tsx` (457 lines, read it in full before writing any UI). Its header comment explains the design intent: the hero is the dual-control approval tray rendered as decision cards, with the segregation-of-duties lockout stamped in place rather than hidden. Everything in that file is the target look; this spec maps each mock feature to the real backend and adds the detail panes the mock lacks.

## Hard constraints (both lanes)

1. **NEVER push to any remote.** Commit locally on the current branch (`refunds-app`) only. This is non-negotiable; the submission repo is frozen pending a human decision.
2. **The gate must stay green.** Before your final commit run, from the repo root: `npm test` (100 tests), `npm run test:acceptance` (14/14), `npm run quality:check` (PASS). If a metric ratchets better, bank it; never use `--allow-regression` without recording why in your final report.
3. **No backend behaviour changes.** The $250.00 threshold (`REFUND_CHECKER_THRESHOLD_MINOR`), server-side SoD check, in-transaction balance re-read, and append-only audit triggers are correct and verified. Read models may be ADDED to `lib/refunds.ts`; existing exported function signatures and semantics must not change.
4. **Client/server split.** Anything a `"use client"` component imports must live in `lib/refunds-types.ts` (or another client-safe module), never `lib/refunds.ts` (it imports better-sqlite3). This split is load-bearing; the build fails if violated.
5. **Explainer toggle compliance.** Any copy that talks to the demo viewer rather than the app user carries `data-demo-note` (hidden when the top-right toggle is off). Copy that a real ops user would see needs no attribute. If a production string should read differently in "finished build" mode, use `data-demo-note-alt`.
6. **Quality gate file limit is >600 lines** (counter counts `split("\n").length`, i.e. wc + 1). Split components before hitting it; the mock's `RailBlock` / `Labelled` / `ApprovalCard` decomposition is the pattern.
7. **Writing style:** no em-dashes or en-dashes anywhere (use `-` or `--`); dates carry the day-of-week abbreviation (`Tue 25 Aug 2026`).
8. **Commit convention:** conventional messages, atomic commits, sign `-Claude` in the body. Commit only files you own (`git add <paths>`, never `git add -A`). If `git` reports an index.lock conflict, wait 2s and retry: the other lane is committing.
9. Salt-style tokens only: reuse the CSS custom properties and utility classes already in `app/globals.css` and the mock (`--space-*`, `--size-base`, `surface-*`, `content-*`, `separator-*`, tone colours, `numeric`, `notation`, `label-text`, `action-text`, `text-h2..h4`). No new colour literals.

## Shared vocabulary (real backend, do not invent around it)

- Roles: `analyst` / `supervisor` / `admin` from `lib/role-policy.ts`. Maker = anyone who can raise; checker = anyone who can approve another's refund. Map chips accordingly (a supervisor shows `Maker` + `Checker`).
- Refund states: `awaiting_checker` | `approved` | `rejected`. **There is no draft state and Lane A must not add one.** Queue names that assume drafts are remapped (table below).
- Reason codes (5, UPPER_SNAKE): `DUPLICATE_CHARGE`, `GOODS_NOT_RECEIVED`, `GOODS_RETURNED`, `CUSTOMER_REQUEST`, `SERVICE_FAILURE`.
- Multi-currency is real (EUR/GBP/USD in seed). Keep it; format amounts with their currency code. The mock's GBP-only framing does not survive contact with the seed.
- Audit events: `refund_requested` | `refund_auto_approved` | `refund_approved` | `refund_rejected` in `refund_audit_events` (append-only, trigger-enforced).

---

# Lane A - UI reskin (Fable orchestrator + subagents)

Owns: `app/refunds/**`, `components/refunds/**` (new files welcome), additions to `lib/refunds.ts`, `lib/refunds-types.ts`, `lib/config.ts`, refunds-scoped additions to `tests/refunds.test.ts` (new test files allowed). Does NOT touch `seed/**`, `db/**`, KYC lanes, or `contracts/`.

## A1. Page layout

Replace the single column of `app/refunds/page.tsx` with the mock's structure inside the existing shell chrome (top bar, sidebar, footer stay as they are):

- Full-width **header strip** panel (A2).
- Below it a three-column grid `216px / minmax(0,1fr) / 340px`: left rail (A3), centre column (A4 + A5), right pane (A6).
- Server component page; client components only where interaction demands (form, countdown, drawer trigger).

## A2. Header strip

Five stat blocks plus the identity cluster, mirroring the mock's `CLOCKS` row:

| Block                   | Real source                                                                                                                                                           |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Value date              | today, from the server clock, formatted `Tue 25 Aug 2026`                                                                                                             |
| Ledger cutoff 17:00     | countdown to 17:00 local, small client component ticking per minute; `text-warning-text` under 3h, `text-negative-text` under 30m; after cutoff shows `Cutoff passed` |
| Approvals breaching SLA | count of `awaiting_checker` older than `REFUND_APPROVAL_SLA_MINUTES` (new config value, pick 120)                                                                     |
| Your approval limit     | display-only from new config map `REFUND_DISPLAY_APPROVAL_LIMIT_MINOR` per role (A8 covers honesty)                                                                   |
| Above limit routes to   | named team lead from the seeded user set, display-only                                                                                                                |

Right side: current user's display name + role chips (`Maker` / `Checker` per role policy) + `UAT` neutral chip carrying `data-demo-note`.

## A3. Left rail

Three `RailBlock`s (port the mock's component):

**Work queues** - counts from a new read model `getRefundQueueCounts(userId)` in `lib/refunds.ts`. Remap the mock's queue list to real states:

| Mock queue           | Real queue                                                                                   |
| -------------------- | -------------------------------------------------------------------------------------------- |
| Awaiting my approval | `awaiting_checker` NOT raised by me                                                          |
| Breaching SLA        | `awaiting_checker` past SLA                                                                  |
| My drafts            | **replaced by** `Raised by me, awaiting` (my `awaiting_checker` items, i.e. the locked ones) |
| Returned by issuer   | **replaced by** `Rejected today`                                                             |
| Approved, unposted   | **replaced by** `Approved today` (incl. auto-approved)                                       |
| All refunds today    | all refunds today                                                                            |

Queue rows are links that set a `?queue=` search param filtering the tray and the in-flight grid (server-rendered filtering; aria-current on the active row). Zero counts render as plain numerals, warning/negative tones per the mock.

**Reason code** - counts by reason code over today's refunds, from the same read model.

**Upstream systems** - LEDGERCORE (balances), KEYSTONE (roles and SoD), CONDUIT (refund statuses) with static lag badges from a config constant. This is legitimate production UI (ops consoles surface upstream health); the fact the lags are synthetic gets one `data-demo-note` line, matching the integration-status page's honesty pattern.

## A4. Approval tray (the hero)

Port `ApprovalCard` from the mock, driven by real rows. Each card shows:

- Refund id against payment id, counterparty (customer name), meta line: `acct`, method, settled date - from the payment row.
- Amount large, right-aligned, with currency code.
- Status badge + SLA badge (`SLA 41m` remaining, computed from `requested_at` + SLA config; negative tone when breached).
- Balance strip `dl`: Original payment / Refunded to date / This refund / Balance after - all four derivable from existing balance logic; expose a read model `getRefundCardContext(refundId)` rather than recomputing client-side.
- Reason line: human label + posting line `GL 4102-00 / recon bucket REF-DUP` from a new display map in `lib/refunds-types.ts` (A7).
- Raised-by line with maker display name and timestamp, and the maker's note as the mock's bordered blockquote.
- **Dual-control lock**: when the current user raised the card, render the mock's lock treatment exactly - greyed card, disabled Approve/Reject with title text, lock bar naming who it routes to, `Recall` button only if a real action exists (it does not: omit, do not stub a fake one). This replaces the current build's plainer "DUAL CONTROL: YOU RAISED THIS REFUND" treatment.
- Rule line under the note for unlocked cards: `Above $250.00 - second signature required` (the REAL threshold, not the mock's GBP 2,500).
- Actions row: `Approve and post` / `Reject` wired to the EXISTING server actions unchanged; `Ledger preview` opens the existing stub-modal pattern (`components/modal`); audit-trail count link (`Audit trail (6)`) opens the detail pane (A5) - count from real audit events.

Tray header: `Awaiting your approval` + `Dual control` badge + summary notation (`N items / oldest 1h 19m / sorted by SLA remaining`). Sort by SLA remaining ascending. Show up to 5 cards with a footer `Showing 5 of N` linking to the filtered in-flight grid below.

## A5. In-flight grid + detail pane

- DataGrid (existing component) of today's refunds: refund id, counterparty, reason, amount w/ currency, maker/checker, status badge. Footer aggregates: count, gross by currency, rejected count, awaiting count.
- **Detail pane (beyond the mock - required):** each row links to `/refunds/[id]`, a server-rendered detail page: full card context (as A4) plus the complete audit timeline for that refund from `refund_audit_events` (event type, actor, timestamp, note verbatim), and the payment context with all refunds ever raised against it. This is the agent-native parity surface too: everything visible in the tray is reachable by URL.
- Back link returns to the filtered queue.

## A6. Issue-a-refund pane (right)

Upgrade the existing form to the mock's flow, keeping the existing server action:

- **Payment lookup**: input + `Resolve` button replacing the bare `<select>`. Resolve renders the resolved-payment card: payment id + `Settled` badge + method badge, customer name, acct/settled/value-date line, then the `dl`: Original amount / Refunded to date / Pending approval / Holds or blocks / **Refundable balance** (large). Values from a new read model `getPaymentRefundContext(paymentId)`; `Pending approval` is the sum of `awaiting_checker` against that payment and the refundable balance EXCLUDES it, with the mock's source notation line. Implement resolve as a server round trip (form GET with `?payment=` param or server action), not a client-side data dump of all payments.
- Keep a datalist/recent-payments affordance so the demo does not require typing blind ids.
- **Refund type** Full balance / Partial segmented control (Full prefills amount with refundable balance, Partial frees the input).
- Amount, reason code select (labels carry GL + bucket suffix per A7), note textarea (label: `Internal note (the checker sees this)`), required as today.
- **Routes-to-checker warning**: when amount > threshold, the mock's warning panel: `$X is above the $250.00 dual control threshold. You will not be able to approve your own item.` Live-updates with the amount field (client component).
- Submit button + notation line with the caller identity. Do not display a fake idempotency key; show the KEYSTONE-style identity only.

## A7. Display metadata additions (`lib/refunds-types.ts`)

Extend the reason-code display map so each code carries: human label, GL account, recon bucket, e.g. `DUPLICATE_CHARGE -> { label: "Duplicate charge", gl: "GL 4102-00", bucket: "REF-DUP" }`. Invent stable plausible GL codes for all five. Everything client-safe.

## A8. Honesty rails

- The approval limit and routes-to line are DISPLAY-ONLY (no server enforcement). Mark the block with `data-demo-note` copy saying so, mirroring how the integration page declares synthetic feeds. If time remains after everything else is green, a stretch (S1): enforce the limit in the approve action + a test; only take S1 if the gate is already green and committed.
- No dead buttons: every control either works, opens the stub-modal explainer pattern, or does not exist. The links-to-nowhere modal convention from the estate is the fallback.

## A9. Verification (Lane A definition of done)

1. `npm test`, `npm run test:acceptance`, `npm run quality:check` all green.
2. Add tests for each new read model (queue counts, card context, payment refund context: correct exclusion of pending, SLA breach boundary).
3. `npm run build` clean.
4. With the dev server on :3413 (`npm run dev -- -p 3413`), screenshot `/refunds` at 1280x800 as supervisor: three-column layout present, a locked self-raised card visible, tray cards dense per A4. Screenshot `/refunds/[id]` detail. Screenshot with explainers toggled OFF: no demo-viewer copy visible.
5. Final commit(s) on `refunds-app`, no push.

---

# Lane B - synthetic data (parallel, independent)

Owns: `seed/refunds-seed.ts`, `seed/verify.ts` (refund expectations only), `seed/ODDITIES.md` (append). Does NOT touch `app/`, `components/`, `lib/` (except nothing), other seed files unless a count constant forces it.

## B1. Density targets (the current reseed leaves ONE awaiting card - unacceptable)

Deterministic (seeded PRNG in `seed/prng.ts`), stable across runs of `npm run db:reset`:

- **~90 refunds dated today** (relative to seed run time) spread across states: 7-9 `awaiting_checker` NOT raised by supervisor-1, 2-3 `awaiting_checker` RAISED BY supervisor-1 (so the signed-in supervisor sees locked cards), 2-3 of the awaiting set older than 120 minutes (SLA breach), ~55 approved (mix of auto-approved at-or-under $250.00 and checker-approved above it), ~12 rejected, remainder spread over the last 7 days for history depth.
- All five reason codes represented with a plausible skew (duplicate charge most common).
- Multi-currency mix as the payment seed provides; at least one awaiting card per currency.
- **Partially-refunded payments**: at least 6 payments with prior approved refunds AND remaining refundable balance, including at least one with an additional `awaiting_checker` refund pending (so the resolve card's `Pending approval` exclusion line has real data).
- At least one payment refunded to exactly zero balance.
- Maker/checker spread across the seeded user set with real display names; notes on every refund written as an ops analyst writes (short, factual, reference numbers), never lorem.
- Timestamps: raised at plausible working-hours offsets; approvals minutes-to-hours after raise; every audit event consistent with its refund's state (requested -> approved/rejected chains intact; the triggers will reject inconsistencies anyway - do not fight them).

## B2. Constraints

- The existing hand-written showcase refunds may be kept or absorbed; whatever the tests pin must keep passing UNCHANGED - read `tests/refunds.test.ts` and `tests/acceptance` first to learn which fixtures are test-owned vs seed-owned. Tests create their own fixtures; if any test reads the seed, its expectations are the contract.
- `seed/verify.ts` must be updated to assert the new counts (fail-fast on drift) - keep its style.
- Never exceed a payment's refundable balance (the guard will throw; that is correct).
- `npm run db:reset` twice in a row produces identical databases (determinism check).

## B3. Verification (Lane B definition of done)

1. `npm run db:reset` twice, diff row counts, verify determinism.
2. `npm test` + `npm run test:acceptance` + `npm run quality:check` green.
3. Print the final state/queue count table to your report.
4. Commit on `refunds-app` (own files only), no push.

---

# Ownership table

| Path                                                                          | Owner  |
| ----------------------------------------------------------------------------- | ------ |
| `app/refunds/**`, `components/refunds/**`, `components/modal/**` (reuse only) | Lane A |
| `lib/refunds.ts`, `lib/refunds-types.ts`, `lib/config.ts`                     | Lane A |
| `tests/refunds*.test.ts`, new Lane-A test files                               | Lane A |
| `seed/refunds-seed.ts`, `seed/verify.ts`, `seed/ODDITIES.md`                  | Lane B |
| Everything else                                                               | frozen |

Both lanes commit to `refunds-app` in the same working tree: stage by explicit path, retry on index.lock. Neither lane waits for the other; the coordinating session runs the final integrated gate.
