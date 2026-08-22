# Decisions

Engineering decisions taken in this build, each with the reason it was taken and the capability or flexibility it gave up. A decision with no cost listed would be a decision nobody actually made.

These are the build's decisions. The rules the code is held to live in `contracts/CONTRACT.md`, the seam and ownership rules in `contracts/ui.contract.md`, and the upstream estate in `contracts/external-systems.contract.md`; all three are frozen and none of them are restated here.

## 1. SQLite, not Postgres

**Decision.** One `better-sqlite3` file at the path `lib/config.ts` derives, accessed through Drizzle, created by `npm run db:push`.

**Reason.** The interesting claims in this build are transactionality, exactly-one-audit-row-per-mutation, and database-level append-only enforcement. SQLite proves all three: a `commitDecision` call is a real transaction that rolls back, and `db/triggers.sql` installs `BEFORE UPDATE` and `BEFORE DELETE` triggers on `audit_events` that `RAISE(ABORT, ...)`, so tamper resistance is enforced by the engine rather than by developer discipline. It also makes the demo a clone and two commands rather than a service to provision, and it makes the seed reproducible: the same file, the same 1,200 rows, every time.

**Given up.** Concurrent writers - SQLite serialises them, so nothing here demonstrates behaviour under real write contention, and the scaffold's in-process write queue would have to become row-level locking on a server engine. No `jsonb`, no partial or expression indexes, no full-text search worth the name for the queue's text query, and no replication or point-in-time recovery story, which a real KYC system needs for the audit table specifically. The schema also stores timestamps as ISO 8601 text rather than a native timestamp type, so ordering correctness depends on lexicographic comparison of offset-carrying strings instead of the engine understanding instants.

## 2. No auth library and no live SSO

**Decision.** A visible role switcher, no NextAuth, no OIDC, no session provider, and no directory lookup. The acting user and role are server-derived from a cookie before they reach the write seam.

**Reason.** Real single sign-on cannot be demonstrated without an identity provider to sign in to, and KEYSTONE is not plumbed (`contracts/external-systems.contract.md` section 3). Wiring a real auth library against a fake directory would produce login chrome that proves nothing while hiding the thing that does need proving: that authorisation is decided **server-side**, per `contracts/CONTRACT.md` criteria 2, 3 and 7. `components/role-gate.tsx` is therefore presentational only - it renders a refusal and names the roles that would be allowed; it does not read cookies, decide access, or gate already-fetched data.

**Given up.** Any claim about authentication whatsoever. There is no session lifetime, no token refresh, no step-up authentication for a high-risk approval, no real maker-checker separation (it is simulated in application code, where a real deployment would enforce it in the entitlements plane), and no proof that the role a request asserts is the role the user actually holds. The switcher is an honest demo control and it is also a total bypass of the identity boundary.

## 3. Frozen contracts

**Decision.** `contracts/**` is written once and then read-only. Every lane compiles against the frozen signatures; a mismatch is raised as a blocker with file-and-line evidence rather than resolved by editing the contract.

**Reason.** Seven feature lanes build in parallel. Without a freeze they would each drift the shared types a little in their own direction, and integration would be a merge of seven incompatible dialects. The freeze also makes the acceptance oracle meaningful: `tests/acceptance/**` tests the criteria in `contracts/CONTRACT.md` through a resolver seam, so it is implementation-agnostic and cannot be quietly rewritten to match whatever the code happens to do.

**Given up.** The ability to fix a contract's mistakes cheaply. Two are visible in the shipped result. `AuditEvent.eventType` carries two members this codebase can never write (decision 7), because deleting them would spend the freeze on cosmetics. Case assignment has no signature in `contracts/CONTRACT.md`'s server-action block at all, so it is specified as `commitAssignment` in the seam contract the scaffold added (`contracts/ui.contract.md` section 7) rather than by widening the frozen file - which means one capability the app has is documented in a different contract from its siblings. More generally, an agent that finds a genuine contract defect must stop and escalate instead of fixing it, which converts a two-minute edit into a human round trip.

## 4. Desktop-only, light mode only

**Decision.** One breakpoint's worth of layout, aimed at a wide desktop viewport, and the Salt light theme with no dark mode and no theme toggle.

**Reason.** The users being mimicked are compliance analysts on managed desktops with large monitors, and the design brief records Salt's own defaults as light, medium density, sharp corners, blue accent. `docs/design-brief.md` lists the dark-mode token values, so the tokens exist; what does not exist is a second visual QA pass. Shipping a toggle that produces an unreviewed dark theme in a data-dense grid would be worse than not shipping one.

**Given up.** Tablet and phone use, and any reviewer's ability to open the demo on a phone and see something sensible. Also the dark mode itself, which is roughly a token-mapping exercise plus a real review of every badge tone and grid hairline against the dark palette.

## 5. No keyboard shortcuts

**Decision.** No single-key navigation, no `j`/`k` row movement, no shortcut to approve or reject, no command palette.

**Reason.** A queue tool that a person lives in all day should have them, and this one does not, because a shortcut layer is only worth having if it is complete and discoverable: a shortcut map, a help overlay, focus management that survives a modal, and an escape hatch for users of assistive technology who need the same affordances. Half of that is worse than none of it - a hidden `a`-approves binding on a page that decides real cases is a hazard, not a feature.

**Given up.** The single biggest ergonomic difference between a demo queue and a production one. Every action costs a mouse trip. Standard browser tab navigation and the visible focus ring are the only keyboard support present.

## 6. No date-range filter on `/audit`

**Decision.** The global audit log filters by case and by actor, matching the frozen `listAuditEvents({ caseId?, actorUserId? })` signature. There is no from/to date filter.

**Reason.** The signature is frozen and adding a range parameter would edit a frozen contract mid-flight, breaking the compile for every lane already building against it. The design cost is also non-trivial and unresolved: the seed deliberately carries non-`Z`, non-whole-hour UTC offsets (`seed/ODDITIES.md`), so a date filter has to answer which timezone the operator's "yesterday" is expressed in before it can be correct. A filter that silently assumes UTC would mis-bucket exactly the rows the seed planted to catch that assumption.

**Given up.** The first thing an auditor asks for: "show me everything that happened in this window". Today that means paging the log or filtering to a case. Adding it later is a contract amendment plus an explicit timezone decision, not a UI change.

## 7. `case_viewed` and `role_switched`: reserved, never written

**Decision.** `AuditEvent.eventType` in `contracts/types.ts` keeps all four members. Only `decision_made` and `case_assigned` are ever produced by this codebase. The other two are documented as reserved and unwritten in `contracts/CONTRACT.md` rather than deleted from the type.

**Reason for not writing `case_viewed`.** PII read-logging is genuinely correct for a KYC system, and it is not implemented here for two reasons: the retention and volume question has no answer in this build, and one row per case open would bury every real mutation on `/audit` under view events during a demo.

**Reason for not writing `role_switched`.** The switcher is a demo auth stub. Criterion 4's Wed 19 Aug amendment excludes role switches explicitly: `AuditEvent.caseId` is deliberately non-nullable, and auditing a stub would imply a verification that never happened. A real SSO integration would log auth events into a separate `system_events` stream, not into a case-scoped audit table.

**Reason for keeping the members.** Deleting them would edit a frozen contract for cosmetics (decision 3), and the reservation carries information a deletion would destroy: these are the two event types a production deployment is expected to add, and the type already has room for them.

**Given up.** A type whose members are all reachable, which is a real cost - a reader of `contracts/types.ts` alone cannot tell that half the union is unreachable, and a naive exhaustive `switch` will carry two branches that never execute. The compensating control is that both the type's own contract file and this record say so in the same words.

## The rebuild, measured

The from-scratch Devin rebuild ran against the frozen harness on Fri 21 Aug 2026. The numbers that matter for a build-vs-buy decision, measured rather than estimated:

- Oracle pass rate: 14/14 acceptance tests on a suite the builder never saw, held across three consecutive runs (full suite 36/36). The scaffold baseline was 13 passed / 1 skipped; the skip converted to a pass at the SQLite swap exactly as the contract specified.
- Merge cost: zero textual conflicts across seven parallel lanes - no file was touched by two lanes, so integration was the designed one-file resolver swap plus a documentation re-verification pass, not conflict resolution.
- Compute: [PENDING - M ACUs / $X from the org usage page; the run consumed the remaining ACU pool].
- Wall time: 2h 27m from the scaffold session's first prompt (13:37) to a green integrated suite on main (16:04), with one human-review round of all seven lanes in between.

One app is a sample of one, and the harness cost is front-loaded - contracts, seed, and acceptance suite were built before Devin wrote a line. The honest unit economics are therefore the marginal numbers: apps two onward reuse the harness pattern and pay only the build cost above.

## How this was produced

I used a SotA model and harness in support mode to keep everything moving quickly - drafting, research, screenshot passes, review punch lists, and this document included. The decisions themselves, the scope calls, and every figure quoted are mine and were checked by me. The Devin runs that produced the rebuild numbers above were driven from a written prompt plan with human review between stages, not fire-and-forget; the integration step (the resolver swap and the post-merge documentation re-verification) was executed by the supporting harness under that same review.

After the Devin org ran out of credits (Fri 21 Aug, late afternoon), the remaining finishing work was done by the supporting harness as ordinary commits on `main` under the same review discipline: wiring the audit-access guard into `npm test`, closing two review P1s in the queue seam, verifying the container claims on a remote Linux host, and a design-alignment pass that brought the rebuilt UI to visual parity with my reference build. The oracle result quoted above is the Devin rebuild's own, recorded at merge time before that finishing pass; the acceptance suite has stayed green through every commit since.
