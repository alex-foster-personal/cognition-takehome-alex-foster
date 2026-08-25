# Adversarial review, round 1 - what makes this read as a demo

> These two documents are the design inputs the build was specified from, not a record of
> this repository's own test runs. The rounds below were run against the reference build
> that produced the frozen contracts in `contracts/`, which is why the oracle counts here
> (18/18, 23/23) differ from this repository's acceptance suite (14 tests over 4 files).
> `playbooks/session-prompts/*.md` cite them as required reading for the agent sessions.

Stance: an engineer at the client who uses internal tools every day and has shipped a few, reading this build as one app inside that estate. Reviewed Thu 20 Aug 2026 against `main` as it stood that day.

Method: read `README.md`, `contracts/CONTRACT.md`, `contracts/types.ts`, `app/**`, `components/**`, `lib/**`, `seed/ODDITIES.md`, and screenshots of the rendered screens; then walked the three screens as a daily user would and wrote down every place the app stops behaving like software someone lives in.

---

## 0. The verdict up front

As a three-screen prototype the app is genuinely good: the density is right, the Salt-patterned language is convincing at a glance, the empty states exist, the role gate is enforced server-side before the fetch, and the audit trail is real rather than decorative. Nothing on screen is fake.

As **an internal tool at a bank** it fails on one axis harder than all others combined: **it has no estate around it.** The header carries two links. Real internal tools are one tile inside a portal that carries thirty, and the first thing a daily user's eye goes to is the app switcher, not the grid. Two nav links is the single loudest "this is a demo" signal in the build, and it is also the cheapest one to fix.

The second axis is chrome honesty. The header puts the string `DEMO: ROLE SWITCHER (SSO STUB)` in the exact screen position where a bank tool puts the user's name and avatar. That reads as a prototype apologizing for itself rather than a product with a stubbed dependency. The same content behind an avatar bauble, with an environment chip and an integration-status panel, says something completely different: it says the team knew what the production chrome looks like and deliberately stubbed the parts that need upstream systems.

The third axis is that **the audit log describes a world the UI does not show.** Seeded decision reasons say things like "Sanctions hit cleared by the financial crime team" and "Documents verified against source of funds", and the audit page renders `ASSIGNED assigned to analyst-3` rows. There is no sanctions panel, no document list, and no way to assign a case. A reviewer who reads the audit log for ten seconds finds three systems referenced that do not exist on screen. Every one of those is a natural home for a NOT-PLUMBED modal, which converts the gap from an oversight into a deliberate integration boundary.

The two readings diverge, and the divergence is the whole point. As a bank internal tool: right density, right language, no estate, no user identity object, no environment marking, references systems it does not show. As the artifact of a build-vs-buy argument: contract freeze, oracle suite, adversarial seed and honest cut list are all doing real work that a polished CRUD app would not do.

### The strategic point that should govern every verdict below

Gold-plating is the failure mode to avoid here. Further time on **KYC features** has hit diminishing returns; the app is already past the point where more queue polish adds anything.

Time spent on **shell and modals** still pays, and for a reason that is not aesthetic. A "not built for this demo" modal is a written statement of scope discipline. A "not plumbed into internal systems" modal is a written statement of where the trust boundary sits. Both are the argument, rendered. That is why the shell is the one place where a build-now verdict survives the anti-overbuild test, and why almost everything else below lands on stub or skip.

Second governing rule, and it costs verdicts below: **the frozen contract is load-bearing evidence.** `contracts/CONTRACT.md` has already been widened once (the `actorUserId` filter added Wed 19 Aug, annotated in the file). Widening it a second and third time to add a date filter, a document entity and a pagination surface would quietly retire the repo's strongest claim. Several otherwise-sensible features are skipped below purely on that basis, and the skip is itself the more sophisticated answer.

---

## 1. The two modal types

These must be visually distinguishable at a glance, because the distinction between them **is** the environment-mimicry story. A reviewer who opens two modals and cannot tell them apart learns nothing; one who sees two different chromes learns that the team separates "we chose not to build this" from "we built this and the bank has not connected it yet".

| | NOT BUILT FOR DEMO | NOT PLUMBED |
|---|---|---|
| Means | The real product has it. Out of scope for a two-hour proof of concept. | Built in this app. The upstream internal system is stubbed in this environment. |
| Chrome | Neutral: `--color-muted-tint` fill, `--color-muted` 1px border, `--color-muted-text` heading. | Info: `--color-info-tint` fill, `--color-info` 1px left border 2px, `--color-info-text` heading. Matches the existing "prior decision on record" panel treatment on the case page. |
| Eyebrow | `NOT BUILT FOR DEMO` | `NOT PLUMBED IN THIS ENVIRONMENT` |
| Body must name | What the real app does, and where the playbook that would build it lives. | The named upstream system, what it would return, and what this app does without it. |
| Footer link | `Key decisions -> docs/DECISIONS.md` | `Integration status ->` (opens the integration panel, scrolled to that system) |

Every NOT-PLUMBED modal deep-links to the integration status panel, and the panel lists every system with a live/stubbed badge. That loop is what makes the stubbing read as designed rather than absent.

Implementation note: there is no dialog primitive in `components/` today. One accessible `<dialog>`-based component with the two variants as a `kind` prop covers every stub in this document. Build it once, in the shell workstream.

---

## 2. Proposed shell structure

### 2.1 Sidebar: the app estate

Persistent left sidebar, collapsible groups, exactly **13 entries** so the count matches the brief (3 apps on the current platform plus the 10 more they plan). The count matching is deliberate.

```
RISK & COMPLIANCE
  KYC review queue                    [LIVE]
  Sanctions & PEP screening           [PLANNED]
  Transaction monitoring alerts       [PLANNED]
  SAR filing workbench                [PLANNED]

PAYMENTS & OPERATIONS
  Refunds dashboard                   [POWER APPS]
  Chargeback & dispute manager        [PLANNED]
  Payout exceptions                   [PLANNED]
  Reconciliation breaks               [PLANNED]

ENGINEERING
  Feature-flag admin                  [POWER APPS - PILOT]
  Release & change approvals          [PLANNED]
  Service catalog & on-call           [PLANNED]

CUSTOMER OPERATIONS
  Customer 360 lookup                 [PLANNED]

GOVERNANCE
  Access reviews & entitlements       [PLANNED]
```

The status chip is where this stops being decoration and becomes the recommendation. `POWER APPS - PILOT` on the feature-flag panel encodes the migration order the strategy already argues for (migrate the engineer-only, zero-PII app first; leave KYC where the platform earns its keep). A reviewer who reads the sidebar has read the recommendation without opening a document.

Routing: `LIVE` navigates. `POWER APPS` and `PLANNED` both open NOT-BUILT-FOR-DEMO modals, with different copy. The `POWER APPS` copy names the migration position; the `PLANNED` copy names the playbook file and the marginal-cost claim, which is the falling-cost-of-app-N argument delivered at the exact moment the reviewer is wondering about it.

Failure mode to avoid, and it is a real one: twelve gray entries with a lazy shared modal reads as padding, and padding is worse than absence. **The modal copy is the entire value of this feature.** Each of the twelve needs one specific sentence about what that app actually does at a fintech. Generic copy turns an argument into theatre.

### 2.2 Top bar: user bauble

Replaces the naked role-switcher buttons. Circular avatar (the one place the global `border-radius: 0` reset gets its documented pill exception), initials, name, role beneath.

Menu contents:

| Item | Verdict | Notes |
|---|---|---|
| Signed in as / role / user id | build | Real data from the role context. |
| Switch role (analyst / supervisor / admin) | build | The existing switcher, relocated and labeled `Demo control` inside the menu rather than shouted in the header. |
| My permissions | build | Static table derived from the route map and `canOverride`. Genuinely real, genuinely small. |
| Integration status | build | Section 3 below. The centerpiece. |
| Help & documentation | build | Links to the repo's own `README.md`, `docs/DECISIONS.md`, `contracts/CONTRACT.md`. A help menu that opens the actual frozen contract is a flex, not filler. |
| Keyboard shortcuts | skip | See finding 11. |
| Sign out | stub, NOT BUILT | SSO is already a named cut in `docs/DECISIONS.md`. The modal says so and links there. |

### 2.3 Environment marking

An `ENV: DEMO` chip in the top bar, plus a footer line replacing the current one. Banks band every non-production environment; its absence is a quiet tell and its presence costs one component.

---

## 3. Findings

Verdict key: **build** = build now. **stub(NB)** = non-functioning control opening a NOT-BUILT-FOR-DEMO modal. **stub(NP)** = non-functioning control opening a NOT-PLUMBED modal. **skip** = leave absent, deliberately.

### 3.1 Global shell

| # | Finding | Where | Verdict | Rationale |
|---|---|---|---|---|
| 1 | No app-estate navigation; the header carries two links | Global | **build** | The loudest demo tell and the cheapest fix. Also the only feature that renders the 13-app argument instead of asserting it. |
| 2 | No user bauble; the role switcher occupies the identity slot and announces itself as a stub | Header right | **build** | Same content, different reading. A stub behind an avatar reads as a known dependency; a stub in the header reads as an apology. |
| 3 | No environment indicator | Top bar | **build** | One chip. Every bank internal tool bands non-prod, and its absence is noticed unconsciously. |
| 4 | No integration status panel | Bauble menu | **build** (after round 2 lands `contracts/external-systems.contract.md`) | The registry every NOT-PLUMBED modal points at. Without it the stubs are twelve unrelated excuses; with it they are one documented boundary. Blocked on the round 2 contract, so sequence it second. |
| 5 | Footer text is factually stale: "in-memory decisions" is no longer true (decisions persist to SQLite via `lib/backend-sqlite.ts`), and "fixture data" understates a 1,200-row deterministic seed | `app/layout.tsx` | **build** | An honesty artifact that is currently dishonest is worse than no footer. A reviewer who checks one claim and finds it stale discounts the rest. |
| 6 | No classification marking, retention line, or support contact in the footer | Footer | **build** (merge with 5) | `INTERNAL - CONFIDENTIAL / Meridian Financial / audit events retained per policy / #kyc-tooling` is one line and instantly genre-correct. |
| 7 | No sign-out | Bauble menu | **stub(NB)** | SSO is an existing named cut. The modal restates it and links to `docs/DECISIONS.md`. |
| 8 | No session timeout notice | Global | **skip** | Adversarial call: an idle-timeout warning is correct for the genre and actively harmful in a demo, because it can fire mid-walkthrough. Name it in the sign-out modal copy instead of building a control that sabotages the recording. |
| 9 | No notifications bell | Top bar | **stub(NP)** | Escalations and SLA breaches would push here. Build the bell with **no unread count** - a fabricated badge count is exactly the theatre this review exists to prevent. Opens a NOT-PLUMBED modal naming the notification service. |
| 10 | No help or documentation entry point | Bauble menu | **build** | Points at the repo's own docs. Small, real, and it puts the frozen contract one click from the reviewer. |
| 11 | No keyboard shortcuts and no shortcut hint | Global | **skip** | A `?` modal listing shortcuts that mostly do not work is worse than silence, and three real shortcuts is a half-feature a power user immediately outgrows. Defer wholesale to round 4 or drop. |
| 12 | No global search-everywhere | Top bar | **skip** | A cross-app omnibox is meaningless with one app in the estate. Name it as a platform primitive in the sidebar's group-level modal copy; do not render a box that searches one thing. |
| 13 | No `error.tsx` or styled `not-found.tsx` | `app/` | **build** (fold into shell) | `notFound()` is called in the case page and lands on the unstyled Next default. A demo that white-screens or shows framework chrome on a bad case id is a needless risk during a live walkthrough. |
| 14 | No skip-to-content link | Global | **build** (fold into shell) | Three lines. The dotted focus ring already signals an accessibility-audited build; a missing skip link contradicts it. |
| 15 | No mobile or narrow layout | Global | **skip** | Desktop-only is correct for the genre. Worth one sentence in `docs/DECISIONS.md` so it reads as a decision rather than an omission. |
| 16 | No dark mode | Global | **skip** | Salt supports it, the design brief says the screenshot ships light. A toggle is pure gold-plating here. |

### 3.2 Queue page

| # | Finding | Where | Verdict | Rationale |
|---|---|---|---|---|
| 17 | No column sorting | Queue grid header | **build** | The single most-used control in any review queue. Its absence is the queue's loudest tell. One `searchParams` pair plus an `orderBy`; does not touch the contract. |
| 18 | The `466 past SLA` figure is a dead number with nowhere to click | Queue header | **build** | A prominent stat that is not a filter is a dashboard tile pasted onto a work tool. Fix it as part of finding 19. |
| 19 | No saved views or quick presets; a daily user lives in "my open high-risk cases" | Above the filter panel | **build** | One row of four preset links (`My queue`, `Past SLA`, `High risk`, `Unassigned`), each writing existing URL params. Absorbs finding 18, needs no new state, and is the highest value-per-line item in the whole review. |
| 20 | 1,200 rows render as 1,200 DOM nodes; no pagination, no page-size control, no virtualization | Queue grid | **build, optional sixth** | Knowingly over the five-item cap, hence last. Constraint that matters: acceptance criterion 6 forbids a silent top-N, so paginate **in the page component** over the full `listCases` result with a visible `showing 1-100 of 1,200`. Do not widen the contract's `listCases` signature. |
| 21 | No bulk actions or multi-select | Above the grid | **stub(NB)** | A single `Bulk actions` button opening a modal. Explicitly **not** a checkbox column: half-live checkboxes that select rows and then refuse to act on them are more irritating than no checkboxes. |
| 22 | No CSV export | Above the grid | **stub(NP)** | Highest-value stub on this page. Export from a KYC tool is a DLP-controlled egress. The modal names the control (approval, watermarking, egress logging) and turns a missing button into a security position. |
| 23 | No last-refreshed timestamp or manual refresh | Queue header | **skip** | Defer to round 4. Real, but low signal next to sort and presets. |
| 24 | No density toggle | Global | **skip** | Salt treats density as a first-class axis, which makes this tempting. It is still gold-plating. |

### 3.3 Case page

| # | Finding | Where | Verdict | Rationale |
|---|---|---|---|---|
| 25 | Documents are a bare count. "6 documents on file" with no filenames, types, upload dates, or verification status | Section 02 | **stub(NP)** | The most obviously demo-shaped element on the page. Do **not** invent a document list: `KycCase.documentCount` is a frozen `number` with no `Document` entity, so a rendered list would be both a contract widening and fabricated data. A `View documents (6)` button opening a NOT-PLUMBED modal that names the document store is honest, cheap, and stronger than a fake table. |
| 26 | No sanctions or PEP screening panel, while seeded decision reasons reference sanctions hits and the financial crime team | New section | **stub(NP)**, becomes real in round 3 | The best single finding in this review. The audit log already talks about a screening system the UI never shows. Add the panel now reading "Screening not run in this environment", and round 3's Moov Watchman work flips the same component live. That sequence - stub the panel, then plumb it - is the environment-mimicry story demonstrated rather than described. |
| 27 | No case assignment control, while `case_assigned` audit events exist in the seed and render on the audit page | Case header | **build** | A visible contradiction: the audit log proves assignments happen and the app offers no way to make one. `CONTRACT.md` criterion 4 already names "an assignment change" as a case mutation, so this is contract-anticipated and unbuilt rather than new scope. Roughly thirty lines, writes exactly one audit row, reuses the existing transaction pattern. |
| 28 | The seed's adversarial oddities are invisible in the UI | Case header / applicant section | **build** | `seed/ODDITIES.md` is the strongest asset in the repo and the UI surfaces none of it. `app-1161` has 40 linked cases and its case pages say nothing; four duplicate-applicant pairs with conflicting DOBs carry no flag; and 30 legacy decisions have `reason: ""`, which the case page renders as a **blank paragraph** (`app/case/[id]/page.tsx`, the prior-decision block) rather than a marker. That blank is a live rendering defect on 30 cases. An applicant context strip (`40 linked cases`, `possible duplicate identity`) plus a `no reason on record (pre-policy decision)` marker fixes the defect and makes the seed pay for itself on screen. |
| 29 | Escalate has no destination: it sets status and nothing else happens | Decision panel | **stub(NP)** | An escalation that notifies nobody and lands in no queue is the sort of thing an ops lead notices in the first minute. A one-line NOT-PLUMBED note under the escalate action naming the financial crime queue and the notification service costs nothing. |
| 30 | No case notes or comment thread | New section | **stub(NB)** | Reviewers annotate before deciding, and notes are a genuine product feature rather than an integration gap. |
| 31 | No print or case-pack export | Case header | **stub(NP)** | Regulators request case packs. Fold into finding 22's export modal rather than shipping a second one. |
| 32 | Case page shows only the single latest prior decision | Prior-decision block | **skip** | The audit trail section already carries the full history, and 29 seeded cases exercise the supersede path. Adding a second history view is duplication. |
| 33 | No SLA countdown on the case page | Case header | **skip** | `SLA DUE 25.07.26` in red already carries it. |

### 3.4 Audit page

| # | Finding | Where | Verdict | Rationale |
|---|---|---|---|---|
| 34 | No date-range filter | Audit filters | **skip** | Correct for the genre and still a skip. `listAuditEvents`'s filter surface is contract-frozen and has already been widened once; widening it again for a demo convenience spends the freeze, which is the repo's central evidential claim. Say this out loud rather than quietly adding the filter. |
| 35 | No audit export | Audit header | **stub(NP)** | Auditors export by definition. Same DLP framing as finding 22, same modal. |
| 36 | 1,809 events render unpaginated | Audit grid | **build, with 20** | Same treatment, same constraint. |
| 37 | No tamper-evidence surface | Audit header | **stub(NB)** | Strong and cheap. A `Verify integrity` button whose modal explains what the SQLite trigger does guarantee and what a hash chain would add converts a known, already-admitted weakness into a stated design position. Putting it on the screen where an auditor would look for it is worth far more than leaving it in prose. |
| 38 | No event-type filter | Audit filters | **skip** | Two event types exist in practice. Not worth a control. |

### 3.5 Contract and type hygiene

| # | Finding | Where | Verdict | Rationale |
|---|---|---|---|---|
| 39 | Half the `AuditEvent.eventType` union is unreachable | `contracts/types.ts` | **document, do not delete, do not implement** | `case_viewed` is never written anywhere. `role_switched` is never written and criterion 4's Wed 19 Aug amendment explicitly forbids writing it. A reviewer who opens `types.ts` sees a four-member vocabulary of which two members no code can produce. Deleting them is tidier but touches the frozen contract for cosmetics; the right move is one line in `CONTRACT.md` marking both as reserved-and-unwritten, with the reason. Implementing `case_viewed` is separately wrong: PII read-logging is genuinely correct for KYC, and it would also flood the audit page with view events during a demo. |

---

## 4. Top 10, ranked by build priority

| Rank | Finding | Verdict | Why it ranks here |
|---|---|---|---|
| 1 | App-estate sidebar, 13 entries with status chips (#1) | build | Kills the loudest demo tell and renders the 13-app argument, including the migration order, without a document. |
| 2 | Sanctions / PEP screening panel (#26) | stub(NP) -> real in R3 | Closes the widest gap between what the audit log claims and what the UI shows; round 3 flips the same component live. |
| 3 | User bauble with integration status (#2, #4) | build | Turns "stubbed identity" from an apology into a documented boundary, and gives every NOT-PLUMBED modal somewhere to point. |
| 4 | Queue quick views, absorbing the dead SLA number (#19, #18) | build | Highest value per line in the review. Four links, existing URL params, no new state. |
| 5 | Case assignment control (#27) | build | Removes a contradiction the audit page puts on screen, and the contract already anticipates it. |
| 6 | Column sort (#17) | build | The control a queue user reaches for first. |
| 7 | Applicant context strip and legacy-reason marker (#28) | build | Makes `seed/ODDITIES.md` visible and fixes a live blank-paragraph defect on 30 cases. |
| 8 | Export as a DLP-controlled action (#22, #31, #35) | stub(NP) | One modal, three call sites; converts three missing buttons into a security position the README already argues. |
| 9 | Documents as a NOT-PLUMBED modal (#25) | stub(NP) | Removes the case page's most demo-shaped element without fabricating data or widening the contract. |
| 10 | Audit tamper-evidence modal (#37) | stub(NB) | Converts an admitted weakness into a design position, at the exact place an auditor would look. |

Build-now count in that list: six (#1, #2/#4, #19, #27, #17, #28). One over the five-item cap, and the overrun is the shell, which is one workstream rather than one control. Pagination (#20) sits deliberately outside the top ten as an optional seventh.

---

## 5. Mapping the stubs onto round 2's named systems

`contracts/external-systems.contract.md` landed during this review with ten named upstream systems and a "Status in this demo" table. Every NOT-PLUMBED verdict above should name its system rather than gesture at "an upstream system", and the integration status panel (#4) should render that table directly rather than maintain a second copy of it.

| Finding | System | Modal names |
|---|---|---|
| 26, sanctions / PEP panel | **SENTRY** | Screening not run in this environment; no rescreening when lists change. Round 3 plumbs this one for real. |
| 25, documents | **VAULTHOUSE** | Metadata only; content is released under a short-lived signed grant this environment cannot mint. |
| 29, escalate destination | **BEACON** | The escalation writes local state and publishes nothing; no subscriber is notified. |
| 7, sign out and SSO | **KEYSTONE** | Identity and entitlements, including maker-checker separation, live upstream and are stubbed by the role switcher. |
| 22 / 31 / 35, export | **STRATA** via **AGORA** | Egress is a controlled data-product path, not a browser download. |
| 9, notifications bell | **BEACON** | Same subscription plane as the escalation path. |
| 28, duplicate identity flag | **PARTYVIEW** | See the split below. |

One refinement this forces on finding 28. The linked-case count for an applicant is a local query over this app's own seeded rows, so it is real and should render as real. Duplicate-identity detection is genuinely PARTYVIEW's job, and the contract already states there is no golden source behind the applicant fields. So split the strip: render `40 linked cases` as live data, and render the possible-duplicate indicator as a NOT-PLUMBED affordance naming PARTYVIEW. That split is more honest than either half alone, and it demonstrates the distinction between the two modal types inside a single component.

The contract also sharpens finding 1's sidebar copy. CASEWORKS being unplumbed means this queue reimplements a case state machine it would not own in production, which is exactly the kind of caveat the `LIVE` entry's own tooltip should carry.

## 6. What this round did not cover

Loading and pending states, empty-state copy consistency, timestamp formatting under the seeded non-UTC offsets, and per-screen detail density belong to round 4 and are deliberately left alone here.

The integration status panel (#4) is blocked on round 2's `contracts/external-systems.contract.md`. Everything else in the build-now list is unblocked today.

## 7. Round 1 result

Review complete, no code changed, nothing committed. Verdicts above are the input to the build step. Acceptance oracle untouched at 18/18 at time of review.
