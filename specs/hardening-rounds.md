# Hardening rounds - experiment log

Per the numbered-rounds convention: each round records what changed, before/after on the same scorer, findings, next target. Rounds continue across sessions; stamp "round N" in commits. Started Thu 20 Aug 2026 from Alex's sufficiency review: "too simple - show the adversarial hardening and environment mimicry we discussed."

## Scoring (fixed)

Scorer = the acceptance oracle (tests/acceptance, must stay green every round) + a credibility rubric: would a JPM internal-tools engineer accept this as one of their apps (shell, integration surface, detail density), judged by blinded review.

## Round 1 - adversarial feature review (REVIEW DONE + BUILD DONE Thu 20 Aug)

Target: find features that are missing and should exist, or missing and should be a NON-FUNCTIONING control routing to a "Not built for demo" modal. Known hypotheses to verify and extend:

- Unified shell: persistent sidebar/header with the client's whole internal-tool estate as expanding/collapsing groups - including the brief's named apps (refunds dashboard, feature-flag panel) and the 10 planned ones - each linking to a "not-built-for-demo" or "demo-app-not-plumbed-into-internal-systems" modal.
- User bauble (avatar) menu -> developer/admin panels: integration status flow (which upstream systems connected/stubbed), env indicator, role/permissions view. Salt has avatar/menu equivalents - use the design language already in place.
- Two distinct modal types: NOT-BUILT (feature exists in a real deployment, out of demo scope) vs NOT-PLUMBED (feature built, upstream system stubbed). The distinction IS the environment-mimicry story.
  Output: reviewed feature list with build-now / stub-with-modal / skip verdicts. Build follows verdicts.

## Round 2 - environment mimicry: frozen upstream contract (DRAFTED - freeze PENDING ALEX approval)

Target: the interface to the client's systems is researched, then SET IN STONE - defined once in contracts/external-systems.contract.md and UNEDITABLE BY AGENTS thereafter (enforcement: contract file listed in a pre-commit/CI check that fails any diff touching it without a HUMAN-APPROVED marker; plus a one-line rule in CLAUDE.md/AGENTS.md).
Research (opus, running): what is publicly known about JPM's internal systems and API landscape (Athena, Fusion, API marketplace, developer.jpmorgan.com patterns, engineering blogs, job postings) -> plausible named upstream systems for the fictional Meridian estate, and the list of systems a KYC tool would integrate that we are NOT plumbed into (core banking, case management, sanctions screening, document store, identity/SSO, notifications, data warehouse).

## Round 3 - real integration: Moov Watchman sanctions screening

Target: plumbing realism. Wire the KYC case view's sanctions check to a self-hosted Moov Watchman container (OSS, OFAC/SDN lists). Cost per run: $0 beyond compute - Watchman runs locally against downloaded public lists. After first run, snapshot API responses as fixtures (fixtures/watchman/) so tests and demos run without the container; live mode behind one explicit flag.
E2E happy-path dataset: DECIDED (Alex, Thu 20 Aug): OFAC SDN entries as should-fail + synthetic finance-realistic profiles as should-pass. No real private individuals in the repo.

## Round 4 - detail-density fan-out (sonnet)

Target: sweep every screen for missing real-world details (empty states, timestamps, pagination affordances, export buttons, help links, session/user chrome, legal footer, loading states) - stub-with-modal where functional would be scope creep. Runs after Round 1 verdicts are built.

## Log

| Round | Status                                                                                                                                                                                    | Delta                                                               | Oracle                                                          |
| ----- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- | --------------------------------------------------------------- |
| 1     | review done (39 findings); BUILD DONE on `af--r1-shell-and-stubs`                                                                                                                         | specs/adversarial-review-r1.md + round 1 build notes below          | 18/18 at start -> 23/23 (5 new assignment tests, 0 regressions) |
| 2     | contract DRAFTED (contracts/external-systems.contract.md, 26 sources) - freeze awaits Alex sign-off; round 1 build already renders it at /integration                                     | 10-system Meridian estate                                           | -                                                               |
| 3     | dataset decided (SDN + synthetic); Watchman wiring queued. Round 1 shipped the screening panel as a NOT-PLUMBED stub, so round 3 replaces one component body rather than adding a section | -                                                                   | -                                                               |
| 4     | DONE (merged as the "Impeccable pass", Thu 20 Aug - see L0061-L0065)                                                                                                                      | SLA clarity, explanatory hovers, per-route titles, count formatting | 23/23                                                           |
| 5     | BUILD DONE Fri 21 Aug on `af--ui-enrich-r2` (Alex's "ui enrich R2" feedback batch)                                                                                                        | round 5 build notes below                                           | 23/23 at start -> 23/23, 0 regressions                          |

### Round 1 build notes (Thu 20 Aug 2026)

Built all six build-now verdicts plus the fold-ins, and every stub the review asked for.

Shipped: app-estate sidebar with 13 entries and status chips (#1); user bauble replacing the shouted role switcher, with permissions, integration status and help (#2, #10); ENV: DEMO chip (#3); /integration rendering the frozen estate contract (#4); honest footer with classification line (#5, #6); notifications bell with deliberately no unread count (#9); styled error.tsx and not-found.tsx (#13); skip link (#14); column sort (#17); quick views absorbing the dead past-SLA number (#18, #19); explicit pagination on queue and audit (#20, #36); case assignment writing exactly one audit row (#27); applicant context strip splitting live linked-case count from not-plumbed duplicate detection (#28); legacy blank-reason marker (#28); /docs serving the repo's own markdown (#10).

Stubs: bulk actions and case notes and sign out and tamper-evidence as NOT-BUILT (#21, #30, #7, #37); documents, screening, escalate destination, export in three places, notifications, duplicate identity as NOT-PLUMBED (#25, #26, #29, #22/#31/#35, #9, #28).

Skipped as the review directed: #8, #11, #12, #15, #16, #23, #24, #32, #33, #34, #38. #39 documented in CONTRACT.md as reserved-and-unwritten rather than deleted.

Two judgement calls worth flagging. The review's section 2.2 gives sign-out a NOT-BUILT verdict while its section 5 mapping table assigns it KEYSTONE, which is a NOT-PLUMBED treatment; the explicit verdict won, with KEYSTONE named in the body. And `assignCase` was added to the app's own backend rather than to contracts/harness.ts, because the frozen CONTRACT.md server-action block has no assignment signature and widening it would spend the freeze - its tests live in tests/assignment.test.ts, deliberately outside the oracle directory.

One live defect found and fixed while screenshotting: the case page rendered a prior decision as `${action}d`, which produced "REJECTD" on every rejected case. Now a stated past-tense map in lib/display.ts.

Fonts are self-hosted from app/fonts via next/font/local. next/font/google downloads the face during `next build`, which fails in a network-blocked container - the bifrost2 failure in .learnings.

## Round 5 - UI enrichment from Alex's review feedback (BUILD DONE Fri 21 Aug 2026, branch `af--ui-enrich-r2`)

Target: Alex's seven-item feedback batch (labelled "R2" in the work order; logged here as round 5 to keep this file's counter honest). Scorer unchanged: acceptance oracle green every commit, credibility rubric on the rendered screens.

What changed, in his priority order. (1) The case audit trail renders as a vertical Salt rail-and-node timeline - synthetic "case opened" node from case data (not a fabricated audit row), actor + role per node with hover explanations, PT Mono absolute + relative timestamps, accent squares on decision nodes. (2) A case-actions rail above the decision panel: Request information (NOT-PLUMBED, CONDUIT), Escalate to Financial Crime (NOT-BUILT - the SAR handoff the frozen contract rules out of scope), Add note (NOT-BUILT, relocated from the standalone section 05 card), Order re-screening (NOT-PLUMBED, SENTRY). (3) Queue row hover preview: 400ms intent delay, fixed-position panel (no layout shift), party/status/risk/SLA/last-event/docs/owner plus an honest "screening not run" line; dismissed on mouseleave and first scroll tick; keyboard users lose nothing because every fact is also on the row or case page. (4) Tooltip gap-fill: column headers explain their column, role switcher explains each role, event-type labels explain themselves; the title-attr convention kept per the brief's stated minimum. (5) Pagination 100 -> 50 per page with a "1-50 of N · page X of Y" rows count. (6) Footer: DEMO chip, "Internal - contains synthetic data only" classification, git build stamp (sha/date, visible honest fallback when no VCS in runtime), estate links. (7) Sidebar was already the portal directory round 1 built; added per-group app counts.

Sol's ux-copy-review landed mid-round (specs/ux-copy-review--sol.md, 165 Rewrite / 19 Delete / 89 Keep verdicts). Applied the three genuinely mechanical ones (Support label, metadata description, verb-led duplicate-identity button). Deferred the rest deliberately: the review's standard demands a focusable tooltip component (the work order set title-attr as the acceptable minimum) and its rewrites/deletes strip the honesty-artifact register this build's whole argument runs on (e.g. deleting "decisions persist to SQLite" from the footer). That is a voice decision for Alex, not an agent's uncontroversial-fix pass.

Findings: most of the feedback batch was partially pre-built by rounds 1 and 4 - the diff-first read of the live screens (L0064's lesson applied prospectively) turned "build seven features" into "build three, restyle one, top up three", which is what made the 90-minute timebox hold. Oracle: 23/23 before, 23/23 after every commit; lint 0 errors; production build green. Screenshots: docs/ui/iter7-*.png (six, including the hover preview open and the timeline).

Next target: round 3 (Moov Watchman wiring) remains the open plumbing-realism round; the deferred Sol verdicts need an Alex accept/reject pass.
