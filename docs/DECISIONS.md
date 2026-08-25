# Decisions

Engineering calls in this build, why they were made, and what they cost. A decision with no cost is not a decision.

These are build decisions. The code rules live in `contracts/CONTRACT.md`, seam and ownership rules in `contracts/ui.contract.md`, and upstream estate in `contracts/external-systems.contract.md`. All three are frozen. None are restated here.

## 1. SQLite, not Postgres

**Decision.** One `better-sqlite3` file at the path `lib/config.ts` derives, accessed through Drizzle, created by `npm run db:push`.

**Reason.** The build needs to prove transactionality, exactly-one-audit-row-per-mutation, and database-level append-only enforcement. SQLite proves all three: `commitDecision` is a real transaction that rolls back, and `db/triggers.sql` installs `BEFORE UPDATE` and `BEFORE DELETE` triggers on `audit_events` that `RAISE(ABORT, ...)`. The engine enforces tamper resistance, not developer discipline. It also keeps the demo to a clone and two commands, and makes the seed reproducible: the same file, the same 1,200 rows, every time.

**Given up.** Concurrent writers. SQLite serialises them, so this build says nothing about real write contention, and the scaffold's in-process write queue would need row-level locking on a server engine. No `jsonb`, partial or expression indexes, credible full-text search for the queue's text query, replication, or point-in-time recovery story - all needed by a real KYC system, especially for the audit table. Timestamps are ISO 8601 text, not a native timestamp type, so ordering correctness relies on lexicographic comparison of offset-carrying strings rather than the engine understanding instants.

## 2. No auth library and no live SSO

**Decision.** A visible role switcher, no NextAuth, no OIDC, no session provider, and no directory lookup. The acting user and role are server-derived from a cookie before they reach the write seam.

**Reason.** Real single sign-on cannot be demonstrated without an identity provider to sign in to, and KEYSTONE is not plumbed (`contracts/external-systems.contract.md` section 3). Wiring a real auth library to a fake directory would create login chrome that proves nothing and hide what matters: authorisation is decided **server-side**, per `contracts/CONTRACT.md` criteria 2, 3 and 7. `components/role-gate.tsx` is presentational only. It renders a refusal and names the allowed roles; it does not read cookies, decide access, or gate already-fetched data.

**Given up.** Any authentication claim. No session lifetime, token refresh, step-up authentication for a high-risk approval, real maker-checker separation, or proof that an asserted role is one the user holds. Maker-checker is simulated in application code, where a real deployment would enforce it in the entitlements plane. The switcher is an honest demo control and a total bypass of the identity boundary.

## 3. Frozen contracts

**Decision.** `contracts/**` is written once, then read-only. Every lane compiles against the frozen signatures. A mismatch is a blocker with file-and-line evidence, not a contract edit.

**Reason.** Seven feature lanes build in parallel. Without a freeze, each would drift the shared types in its own direction, leaving integration to merge seven incompatible dialects. The freeze makes the acceptance oracle meaningful: `tests/acceptance/**` tests the criteria in `contracts/CONTRACT.md` through a resolver seam, so it is implementation-agnostic and cannot be quietly rewritten to match the code.

**Given up.** Cheap contract fixes. Two are visible in the shipped result. `AuditEvent.eventType` carries two members this codebase can never write (decision 7), because deleting them would spend the freeze on cosmetics. Case assignment has no signature in `contracts/CONTRACT.md`'s server-action block, so the scaffold specifies it as `commitAssignment` in the seam contract (`contracts/ui.contract.md` section 7), not by widening the frozen file. One app capability is therefore documented in a different contract from its siblings. More broadly, an agent that finds a real contract defect must stop and escalate, turning a two-minute edit into a human round trip.

## 4. Desktop-only, light mode only

**Decision.** One breakpoint's worth of layout for a wide desktop viewport, and the Salt light theme. No dark mode. No theme toggle.

**Reason.** The mimicked users are compliance analysts on managed desktops with large monitors, and the design brief records Salt's defaults as light, medium density, sharp corners, blue accent. `docs/design-brief.md` lists dark-mode token values, so the tokens exist. The second visual QA pass does not. A toggle that produces an unreviewed dark theme in a data-dense grid would be worse than no toggle.

**Given up.** Tablet and phone use, and any reviewer's ability to open the demo on a phone and see something sensible. Dark mode too, which is roughly a token-mapping exercise plus a real review of every badge tone and grid hairline against the dark palette.

## 5. No keyboard shortcuts

**Decision.** No single-key navigation, `j`/`k` row movement, approval or rejection shortcut, or command palette.

**Reason.** A queue tool someone lives in all day should have them. This one does not because a shortcut layer only works when it is complete and discoverable: shortcut map, help overlay, focus management that survives a modal, and an escape hatch for assistive-technology users who need the same affordances. Half of that is worse than none - a hidden `a`-approves binding on a page deciding real cases is a hazard, not a feature.

**Given up.** The biggest ergonomic gap between a demo queue and a production one. Every action costs a mouse trip. Standard browser tab navigation and the visible focus ring are the only keyboard support.

## 6. No date-range filter on `/audit`

**Decision.** The global audit log filters by case and actor, matching the frozen `listAuditEvents({ caseId?, actorUserId? })` signature. No from/to date filter.

**Reason.** Adding a range parameter edits a frozen contract mid-flight and breaks the compile for every lane already building against it. The design cost is unresolved too: the seed deliberately carries non-`Z`, non-whole-hour UTC offsets (`seed/ODDITIES.md`), so a date filter must first answer which timezone the operator's "yesterday" means. A silent UTC assumption mis-buckets exactly the rows the seed planted to catch that assumption.

**Given up.** The first auditor request: "show me everything that happened in this window". Today that means paging the log or filtering to a case. Later means a contract amendment plus an explicit timezone decision, not a UI change.

## 7. `case_viewed` and `role_switched`: reserved, never written

**Decision.** `AuditEvent.eventType` in `contracts/types.ts` keeps all four members. This codebase produces only `decision_made` and `case_assigned`. `contracts/CONTRACT.md` documents the other two as reserved and unwritten instead of deleting them from the type.

**Reason for not writing `case_viewed`.** PII read-logging is right for a KYC system, but it is not implemented here. The retention and volume question has no answer in this build, and one row per case open would bury real mutations on `/audit` under view events during a demo.

**Reason for not writing `role_switched`.** The switcher is a demo auth stub. Criterion 4's Wed 19 Aug amendment explicitly excludes role switches: `AuditEvent.caseId` is deliberately non-nullable, and auditing a stub would imply verification that never happened. A real SSO integration would log auth events to a separate `system_events` stream, not a case-scoped audit table.

**Reason for keeping the members.** Deleting them would edit a frozen contract for cosmetics (decision 3), and the reservation preserves information deletion would destroy: these are the two event types a production deployment is expected to add, and the type already has room for them.

**Given up.** A type whose members are all reachable. That is a real cost: someone reading `contracts/types.ts` alone cannot know half the union is unreachable, and a naive exhaustive `switch` carries two branches that never execute. The compensating control is the type's contract file and this record say so in the same words.

## 8. Durable sync: a journaled saga engine in-process, not Temporal

**Decision.** The sync from the estate-of-record (the seam the CASEWORKS row of `contracts/external-systems.contract.md` names) is implemented as a durable execution on the app's own SQLite: a write-ahead run journal (`sync_runs`, `sync_steps`), strict-order steps with per-step retry, a JSON context checkpoint after every step, reverse-order compensation on permanent failure, and forward recovery from the last checkpoint on restart (`lib/sync/engine.ts`). Temporal is not a dependency of this repo.

**Reason.** The property a reviewer should be able to verify is that a sync killed mid-run loses nothing and never leaves the book half-applied - and that property is provable here by actually killing the process, which `tests/sync/crash-resume.test.ts` does with a real SIGKILL at two injected crash points. Adding Temporal would buy the same semantics at the cost of a second runtime (`temporal server start-dev` or another container) in a repo whose value is that `npm install && npm run db:reset && npm run dev` is the whole setup, and whose stack is deliberately boring. The journal tables also keep the durability story inspectable in the same database the reviewer is already reading.

**The contract the engine imposes.** Every step must be idempotent, because a crash between a step's effect and its journal write means re-execution on resume - the same contract Temporal places on activities. The estate sync earns idempotency with deterministic local ids derived from external ids, and takes its prior-state snapshot as a step of its own _before_ the upsert so the checkpointed rewind data is always true.

**Given up.** Everything Temporal adds beyond the core property: horizontal workers, versioned workflow histories, cross-service activities, an operational UI, and battle-tested failure taxonomies. At production scale this engine should be replaced by Temporal rather than grown to meet it - the saga is already expressed as steps with compensations, which is Temporal's own shape, so the migration is a host swap, not a rewrite.

## 9. The second app: refunds, built after the timer

**Decision.** `/refunds` is a working refunds dashboard built on this scaffold, with a value threshold, a maker-checker step, and its own append-only audit trail. It was built **after the prototype timer had stopped** and is not part of the timed submission. It is disclosed here rather than folded quietly into the build, and the sidebar entry says the same thing on the screen.

**Reason.** The submission makes a claim it cannot prove from one app: that the expensive part is the platform - the contracts, the seams, the shared grid, the token set, the seed-and-prove pipeline - and that app number two is therefore cheap. Ten of the thirteen sidebar entries open a modal that asserts exactly this. An assertion behind a modal is a sales line. So I built the second app and measured it: it reuses the shell, the role chip, `components/data-grid.tsx` and `components/badge.tsx` unmodified, the cookie-derived identity, `db/apply-triggers.ts`, and the quality ratchet, and it adds one domain module, one route, three components, one trigger file, one seed module, and three tables. Nothing frozen was edited to make room for it: not `contracts/`, not `tests/acceptance/`, not the two shared components. The acceptance oracle stayed at 14/14 throughout, which is the check that the second app did not quietly bend the first one's contract.

**How it was built, honestly.** By Claude agents, in the same agent-first way as the rest of this work, and not by Devin - the Devin org ran out of credits on Fri 21 Aug 2026 and none were left for a second app. That matters to how the result should be read: it is evidence about the _scaffold_, which is the thing being tested, and it is not a second data point about Devin specifically. The workflow was the same discipline either way: a written prompt contract, additive-only boundaries, and the gates below run before the commit.

**What the controls buy, and where they live.** All three are enforced in `lib/refunds.ts`, not in the UI. The threshold is one exported constant. The dual-control rule compares the stored maker against the acting identity _inside_ the deciding transaction, because "the checker is not the maker" is a comparison against a stored row - it cannot be pushed up to the caller the way the KYC lane pushes role rank, without a read-then-write race. The audit trail is append-only by trigger, in the database, and `npm run db:reset` attacks it for real rather than counting rows in `sqlite_master`.

**Given up.** Three things, deliberately. There is no refund-detail page: the tray, the form and the recent-refunds grid are the whole app, and a fourth zone would answer a question nobody in operations asks. There is no acceptance oracle for refunds, so its controls are proved by `tests/refunds.test.ts` driving the server actions rather than by a contract a builder never saw - a weaker instrument than the one the KYC lane is held to, and named as such. And nothing is plumbed to LEDGERCORE: an approved refund here moves a state column and writes an audit row. It does not move money, and the app does not pretend otherwise.

## The rebuild, measured

The from-scratch Devin rebuild ran against the frozen harness on Fri 21 Aug 2026. These are measured build-vs-buy numbers, not estimates:

- Oracle pass rate: 14/14 acceptance tests on a suite the builder never saw, held across three consecutive runs (full suite 36/36). The scaffold baseline was 13 passed / 1 skipped; the skip converted to a pass at the SQLite swap exactly as the contract specified.
- Merge cost: zero textual conflicts across seven parallel lanes - no file was touched by two lanes, so integration was the designed one-file resolver swap plus a documentation re-verification pass, not conflict resolution.
- Compute: [PENDING - M ACUs / $X from the org usage page; the run consumed the remaining ACU pool].
- Wall time: 2h 27m from the scaffold session's first prompt (13:37) to a green integrated suite on main (16:04), with one human-review round of all seven lanes in between.

One app is a sample of one. Harness cost is front-loaded - contracts, seed, and acceptance suite were built before Devin wrote a line. The honest unit economics are the marginal numbers: apps two onward reuse the harness pattern and pay only the build cost above.

## How this was produced

I used a SotA model and harness in support mode to keep work moving quickly - drafting, research, screenshot passes, review punch lists, and this document included. The decisions, scope calls, and every quoted figure are mine and were checked by me. The Devin runs behind the rebuild numbers above followed a written prompt plan with human review between stages, not fire-and-forget. The supporting harness executed integration - the resolver swap and post-merge documentation re-verification - under that same review.

After the Devin org ran out of credits (Fri 21 Aug, late afternoon), the supporting harness completed the remaining finishing work as ordinary commits on `main` under the same review discipline: wiring the audit-access guard into `npm test`, closing two review P1s in the queue seam, verifying the container claims on a remote Linux host, and a design-alignment pass that brought the rebuilt UI to visual parity with my reference build. The quoted oracle result is the Devin rebuild's own, recorded at merge time before that finishing pass. The acceptance suite has stayed green through every commit since.
