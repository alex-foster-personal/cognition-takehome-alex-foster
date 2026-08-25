# Meridian KYC review queue

> **Quick demo:** `npm ci && npm run db:reset && npm run dev` then open http://localhost:3000.
>
> **Reviewer's map:** this README is the 5-minute read. [docs/DECISIONS.md](docs/DECISIONS.md) is the Key Decisions one-pager (what was chosen, what was cut, what each choice gave up). `contracts/` is the frozen specification the build was verified against, and `tests/acceptance/` is the oracle that did the verifying - `npm run test:acceptance` re-runs it in about 15 seconds. The same documents are served inside the app at `/docs`.

An internal-tools demo: the case queue a compliance analyst at a fictional universal bank ("Meridian Financial Group") would sit in all day. It is a Next.js 16 App Router application over a local SQLite database, styled after J.P. Morgan's open-source Salt design system, and it integrates with none of the ten upstream systems it pretends to sit inside. Section [What is real and what is stubbed](#what-is-real-and-what-is-stubbed) is the honest list, and it is the point of the build rather than a footnote to it.

Meridian is fictional. Every upstream system named here is fictional. Each one is modelled on a publicly documented pattern at a large bank, with the analogue and its citation given in `contracts/external-systems.contract.md`.

## How this was built

This repository is agent-built. The application is produced by orchestrated Devin sessions running state-of-the-art models against the frozen prompt contracts in `playbooks/session-prompts/`: one scaffold session freezes the shared seams, seven feature lanes build in parallel against those frozen seams, and one integration session merges them. `playbooks/session-prompts/README.md` holds the DAG, the ownership and collision policy, and the review policy each session runs. Nothing here was written by hand and then attributed to an agent, and nothing an agent wrote is presented as hand-written work. `docs/DECISIONS.md` records the engineering decisions that shaped it and what each one gave up.

## Build state

This is the integrated product: all seven feature lanes are merged onto the scaffold, in the contract's merge order, with zero textual conflicts (no file was touched by two lanes - the ownership table in `contracts/ui.contract.md` held exactly). The product routes in the route map below (`/queue`, `/case/[id]`, `/audit`) build and serve, along with three supporting pages outside the contract's route map (`/docs`, `/access`, `/integration`), `npm run db:seed` seeds the full 1,200-case adversarial dataset, the read and write seams in `lib/data.ts` run real SQL against SQLite, and the screening seam in `lib/screening/index.ts` replays verified Watchman captures by default with an explicit opt-in live mode.

This document was first written by the docs lane (`S2g`) in parallel with the six other lanes, against its own pre-merge branch; the integration pass re-verified every claim below against the merged tree and corrected the ones the merge had made stale. The [Verification status](#verification-status) section states exactly what was re-run.

## Running it

Node `>=20.9.0` and npm. `package.json` runs a version gate on `preinstall`, so an older runtime fails at install rather than at build.

```bash
npm ci            # install; the preinstall gate checks the Node version
npm run db:push   # create data/kyc.db from db/schema.ts and install the audit triggers
npm run db:seed   # populate it: 1,200 cases, 1,161 applicants, deterministic
npm run dev       # http://localhost:3000
```

Everything else:

| Command                   | What it does                                                                                                                                                                                                                  |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run lint`            | ESLint over the repository.                                                                                                                                                                                                   |
| `npm test`                | Vitest (the acceptance oracle, the lane tests and the quality-gate tests), then the chained audit-access guard, `npm run test:audit-guard`.                                                                                   |
| `npm run quality`         | The quality ratchet: measures lint debt, type errors, architecture contracts, dead code, file size and duplication against `ops/quality/baseline.json`, and fails only if a number got worse. See `ops/quality/README.md`.    |
| `npm run mock:estate`     | Starts the mock estate-of-record API on port 3702: 240 deterministic case records plus a `POST /chaos` endpoint for arming fault injection.                                                                                   |
| `npm run sync`            | Durable sync from the estate API: resumes any interrupted run from its journal, then syncs one page. `npm run sync:status` prints the run journal.                                                                            |
| `npm run test:acceptance` | The acceptance oracle only (`tests/acceptance/**`).                                                                                                                                                                           |
| `npm run build`           | Production build; `next.config.ts` sets `output: "standalone"`.                                                                                                                                                               |
| `npm run start`           | Serve a production build. It answers on port 3000, and Next prints a warning that `next start` is not the intended server for `output: "standalone"`; the container runs `node server.js` from the standalone output instead. |
| `npm run db:reset`        | `db:push` then `db:seed`.                                                                                                                                                                                                     |

`just` ([casey/just](https://github.com/casey/just)) is a convenience layer over those scripts: `just --list` prints the recipes, `just check` runs lint and tests together, and `just quality` runs the ratchet. Every recipe is a one-line delegation to an npm script, so `just build` and `npm run build` cannot drift apart. `just` is optional; read the `justfile` and run the npm script directly if you would rather not install it.

### Containers

```bash
docker compose up --build   # first boot creates and seeds the database
docker compose restart      # same volume, same rows, no reseed
docker compose down -v      # discard the volume; the next boot seeds again
```

The image is a multi-stage `node:22-slim` build serving the Next standalone output. The entrypoint seeds **only** on a first boot that has not already completed one, and it resolves the database path by reading the `DB_PATH` export from `lib/config.ts` rather than hardcoding one, so the file it works on is always the file the application opens. The guard is a marker written after `db:reset` succeeds rather than the database file itself, because `db:push` creates that file before a single row is seeded: a seed that dies half way is retried on the next boot instead of being mistaken for a finished one. Deploying that standalone output by hand rather than through this image needs one step Next does not do for you: `.next/static` is not traced into `.next/standalone`, so it must be copied in alongside the generated `server.js` (`cp -r .next/static .next/standalone/.next/static`) or every asset 404s. The `runner` stage does exactly that copy. For the same reason `npm run start` is not the way to serve a production build here - with `output: "standalone"` set in `next.config.ts` it prints a warning and Next directs you to `node .next/standalone/server.js`, which is what the container's `CMD` runs. `compose.yaml` mounts a named volume at `/app/data`, which is the directory `lib/config.ts` derives from the image's `/app` working directory; restarting the container preserves the database because the volume outlives it, and `docker compose down -v` is the only documented way to lose it.

The top bar also carries an **Explainers** toggle. The app's working screens include inline notes addressed to the demo reviewer - integration boundary markers, seed provenance, override mechanics - that a finished build would not ship. The toggle hides them instantly to preview the app as it would actually ship; the choice persists in the `demo-explainers` cookie (`on`/`off`, default on), so it survives refreshes and is settable by automation without the UI, the same pattern as the `demo-role` cookie behind the role switcher.

Verification status is stated exactly in [Verification status](#verification-status), including the compose run on a remote Linux host that exercised first-boot seeding, the skip-seed restart, and the volume round-trip end to end.

## What the app does

Route map, from `contracts/CONTRACT.md` (which is frozen; the table below is a summary of it, not a second source of truth):

| Route        | Purpose                                                                  | Roles                      |
| ------------ | ------------------------------------------------------------------------ | -------------------------- |
| `/`          | Redirects to `/queue`.                                                   | analyst, supervisor, admin |
| `/queue`     | Filterable case queue (status, risk, assignee, text query).              | analyst, supervisor, admin |
| `/case/[id]` | Applicant info, document metadata, decision panel, per-case audit trail. | analyst, supervisor, admin |
| `/audit`     | Global append-only audit event log across all cases.                     | supervisor, admin          |

The rules those routes are held to are the ten acceptance criteria in `contracts/CONTRACT.md`, executed as an implementation-agnostic oracle in `tests/acceptance/**` through the harness in `contracts/harness.ts`. The criteria worth knowing before reading any code:

- A decision with an empty or whitespace-only reason is rejected and writes neither a decision row nor an audit row.
- An analyst cannot override a supervisor's decision, and the rejection happens **server-side**. The UI hiding a control is a convenience, never the enforcement boundary.
- Every successful case mutation appends exactly one `audit_events` row - never zero, never two.
- `audit_events` is append-only by construction: `db/triggers.sql` installs `BEFORE UPDATE` and `BEFORE DELETE` triggers that `RAISE(ABORT, ...)`, and `npm run db:push` counts them in `sqlite_master` and throws if either is missing.
- A query matching all 1,200 seeded cases returns all 1,200. Silent top-N truncation is a defect, not a performance choice.

### The data is deliberately hostile

`seed/ODDITIES.md` is the seed's own inventory of the adversarial rows it plants: RTL and non-Latin applicant names, duplicate applicants with conflicting dates of birth, one applicant holding 40 cases, stale `in_review` cases past SLA, legacy decisions with blank reasons from before the mandatory-reason rule existed, non-`Z` and non-whole-hour UTC offsets, and supervisor decisions superseding analyst ones. Read it there; it is not restated here.

**Stale-id check.** Re-run at integration against the merged tree and the seeded database: `app-0113`, `case-1161` and `dec-00001` all resolve, and the table counts match the seed's documented totals (1,200 cases, 1,161 applicants, 3,968 audit events). One count needs a caveat: `seed/ODDITIES.md` describes its 4 deliberately planted duplicate-applicant pairs, but the generated name pool also produces 256 names shared by more than one applicant with conflicting dates of birth. The 4 are the curated hazards with stable ids; the rest are incidental collisions that make the duplicate-detection problem harder than the inventory alone suggests.

## What is real and what is stubbed

Real: the case state machine, the decision write path and its transactionality, the role-rank rule, the append-only audit trail and its database-level enforcement, the filters and the ordering semantics, and the seeded data with all of its hazards. Those are the parts a reviewer can attack, so those are the parts that are actually built.

Not real: every upstream system. The list below is reproduced from `contracts/external-systems.contract.md` section 3, which is a frozen contract and the single source of these words:

| System                              | Status in this demo                                                                                                                                                                                                                                                                                                                                                                |
| ----------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **CASEWORKS**                       | Not plumbed. Cases are seeded into a local database and the case state machine is reimplemented in this app. In production the queue would be a view onto CASEWORKS and would not own case state at all.                                                                                                                                                                           |
| **PARTYVIEW**                       | Not plumbed. Applicant details are static seeded fields. There is no golden source behind them, no ownership graph, and no way to see the same party's other cases.                                                                                                                                                                                                                |
| **SENTRY**                          | Not plumbed. No screening call is made. Any sanctions, PEP or adverse-media indicator visible in the UI is seeded fixture data, and nothing rescreens when a list changes.                                                                                                                                                                                                         |
| **VAULTHOUSE**                      | Not plumbed. Document rows carry metadata only. There are no files, no signed access grants, and no access events, so "viewing a document" in this demo is not an access event that an audit would ever see.                                                                                                                                                                       |
| **KEYSTONE**                        | Not plumbed. The role switcher is a visible demo control, not authentication. Entitlements are not checked against any directory, maker-checker separation is simulated in application code, and no auth event is recorded (see `CONTRACT.md` acceptance criterion 4 and its Wed 19 Aug amendment).                                                                                |
| **CONDUIT**                         | Not plumbed. Nothing is published and nothing is consumed. State changes are local database writes, so no downstream system learns that a decision was made.                                                                                                                                                                                                                       |
| **AGORA**                           | Not plumbed. There is no gateway, no registered API, no issued scope and no quota. The server actions in this app are called directly by its own UI.                                                                                                                                                                                                                               |
| **STRATA**                          | Not plumbed. No data product is published, so nothing in this demo is available to analytics, model training, or regulatory reporting.                                                                                                                                                                                                                                             |
| **LEDGERCORE**                      | Not plumbed. No account or product data is joined to a case, which means the risk tier shown is seeded rather than derived from the client's actual footprint.                                                                                                                                                                                                                     |
| **BEACON**                          | Not plumbed. No email, no webhook, no subscription. SLA breaches and overdue periodic reviews are visible in the UI only if someone happens to be looking at it.                                                                                                                                                                                                                   |
| **HELIOS** (adjacent)               | Out of scope entirely. Meridian's firm-wide Python analytics and risk platform, the kind of estate-scale internal platform documented publicly at J.P. Morgan as Athena: ~35 million lines of Python, 150,000+ modules, and thousands of internal developers [25][26]. A KYC review queue would never call it, and this line exists only so nobody later assumes it was forgotten. |
| Regulatory reporting and SAR filing | Out of scope entirely. A rejection in this demo ends at a database row. In production a rejection with a financial-crime rationale starts a separate, tightly controlled filing workflow that this tool would hand off to and never own.                                                                                                                                           |

Ten systems are not plumbed; the last two rows are the adjacent systems the contract rules out of scope entirely, kept here so the inventory matches the contract line for line. The `[25][26]` markers are the contract's own source references and resolve in its section 4.

The screening seam is the sharpest example of the convention, and it is the one row the build went beyond. The frozen table above still reads "not plumbed" because that is what the contract froze; the sanctions lane then implemented the seam for real behind it. By default `screenApplicant()` replays verified captures of real Moov Watchman OFAC responses committed under `fixtures/watchman/` - no network call is possible in this mode, and an applicant no verified capture covers returns `status: "not_run"` rather than a fabricated `"clear"`, because claiming a screening happened when it did not is exactly the failure a KYC tool must never have. An explicit opt-in live mode (`SENTRY_LIVE_SCREENING=1` plus a base URL, no fallback in either direction) makes the same call against a real Watchman instance; the captures were taken from one. `fixtures/watchman/README.md` documents the capture protocol and the threshold calibration.

The case-ingestion seam is the second row the build went beyond, and it is where durability lives. The contract is blunt that this app does not own case data - CASEWORKS does - so `lib/sync/` implements the sync as a durable execution: a journaled saga (`lib/sync/engine.ts`) that pulls pages from an estate-of-record API into the local book through five steps (fetch, transform, snapshot-priors, upsert, advance-cursor), each journaled to `sync_runs`/`sync_steps` before and after it runs. Kill the process at any point and `npm run sync` resumes from the journal's last checkpoint; a step that fails permanently after the upsert has landed triggers compensation in reverse - fresh rows deleted, overwritten rows restored byte for byte from the pre-step snapshot, cursor rolled back - so the book is never left half-applied. The frozen table above still reads "not plumbed" because no _real_ upstream exists here: the estate API is `mocks/estate-api/`, a deterministic 240-record server with armable fault injection (transient 500s, latency, sockets cut mid-body). That is what makes the durability claims testable rather than asserted: `tests/sync/` SIGKILLs a real CLI child process at injected crash points and proves both recovery paths - checkpoint resume without re-executing the landed upsert, and idempotent re-execution when the kill lands inside the step. Temporal is the production-grade home for these semantics; `docs/DECISIONS.md` decision 8 records why this build carries them in-process instead.

## Layout

| Path                             | What lives there                                                                                                                                                                       |
| -------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `contracts/`                     | Frozen contracts: domain types, the server-action contract and its acceptance criteria, the upstream estate, the UI and seam contract, and the test harness. Read-only for every lane. |
| `tests/acceptance/`              | The oracle: the ten criteria as implementation-agnostic tests behind `contracts/harness-resolver.ts`.                                                                                  |
| `lib/data.ts`                    | The frozen read and write seam. Pages and server actions go through it; nothing imports the database directly.                                                                         |
| `db/`                            | Drizzle schema, the append-only trigger SQL, and the push entrypoint.                                                                                                                  |
| `seed/`                          | Deterministic adversarial seed and its `seed/ODDITIES.md` inventory.                                                                                                                   |
| `app/`, `components/`            | Routes and shared UI. `components/data-grid.tsx` and `components/badge.tsx` are shared and read-only after the scaffold.                                                               |
| `docs/`                          | `docs/DECISIONS.md` and the Salt design brief (`docs/design-brief.md`) the tokens come from.                                                                                           |
| `playbooks/session-prompts/`     | The prompt contract for every agent session in the build, plus the DAG.                                                                                                                |
| `ops/quality/`                   | The quality ratchet's baseline, its design note, and the generated report.                                                                                                             |
| `lib/sync/`, `mocks/estate-api/` | The durable sync lane: journaled saga engine, the estate sync saga and its CLI, and the fault-injecting mock estate-of-record it runs against.                                         |
| `app/refunds/`, `lib/refunds.ts` | The second app: the refunds dashboard. See below.                                                                                                                                      |

Who owns which path, and what is frozen against edits, is the ownership table in `contracts/ui.contract.md` section 1.

## Second app: refunds dashboard

`/refunds` is a working refunds dashboard - the Power Apps entry the sidebar has always listed, rebuilt on this platform. Issue a refund against a settled payment, watch anything above the checker threshold land in the approval tray, approve or reject it as someone other than the person who raised it, and read the append-only trail either path writes.

It was built agent-first on this scaffold **after the prototype timer had stopped**, and it is not part of the timed submission. It exists to test one claim the timed build could only assert: that the second app is cheap because the platform seams are already paid for. `docs/DECISIONS.md` decision 9 records what it cost and what it borrowed.

What it reuses, unmodified: the shell and its role chip, `components/data-grid.tsx` and `components/badge.tsx` (both still frozen), the token set, the cookie-derived server-side identity, the `npm run db:reset` seed-and-prove pipeline, and the quality ratchet. What is genuinely new is the refunds domain itself.

Three controls, and all three are enforced in the database layer rather than in the UI:

- **Threshold.** `REFUND_CHECKER_THRESHOLD_MINOR` in `lib/refunds.ts` is stated once, at $250. At or below it a refund is approved as it is raised; above it the refund is held. The header says so in words, on the screen, to the person the rule constrains.
- **Segregation of duties.** The checker must outrank an analyst and must not be the maker. The tray disables the control for the maker and writes the reason on it, but that is teaching, not enforcement: `decideRefund` compares the stored maker against the acting identity inside the transaction, and refuses whatever the browser sent.
- **Append-only audit.** `refund_audit_events` carries the same `BEFORE UPDATE` / `BEFORE DELETE` `RAISE(ABORT)` triggers as `audit_events` (`db/refund-triggers.sql`), applied and then actually attacked by `npm run db:reset`. Every state change writes exactly one audit row in the same transaction as the mutation.

Plus one guard that is not a policy at all: the refundable balance is re-read inside the transaction, so two operators refunding the same payment at once cannot both pass a check made before either wrote.

`tests/refunds.test.ts` drives the server actions through the same cookie-forging pattern as `tests/authorization.test.ts` and proves each of the above, including that a refused write leaves the state and the audit trail untouched.

## Verification status

Verified on the merged tree at integration, by running it:

- `npm test`: `Tests 61 passed (61)` (the acceptance oracle, the lane tests and the quality-gate tests), followed by the chained audit-access guard, `7 cases passed`. The oracle subset held across three consecutive runs.
- `npm run test:acceptance`: `Test Files 4 passed (4)` / `Tests 14 passed (14)`. The scaffold's baseline was `13 passed | 1 skipped` against the in-memory reference backend; the one-file swap in `contracts/harness-resolver.ts` now registers the real SQLite backend, and the capability-conditional skip converted to a pass exactly as `contracts/ui.contract.md` section 9 specifies. No other number in the oracle moved.
- `npm run lint` and `npm run build`: both exit 0; the four contract routes and the three supporting pages all build.
- `npm run db:reset` (`db:push` then `db:seed`): seeds 1,200 cases / 1,161 applicants / 3,968 audit events deterministically. The push step installs the append-only audit triggers and refuses to continue unless both are present in `sqlite_master`; the seed step then proves they actually fire, by running the forbidden `UPDATE` and `DELETE` against a real row, requiring both to throw, and re-counting `audit_events` afterwards to confirm nothing moved (`seed/reset.ts`). A trigger that exists but does not fire would pass the first check and fail the second.
- `npm run dev`: serves `/`, `/queue`, `/case/[id]` and `/audit` with the shell mounted, plus `/docs`, `/access` and `/integration`.
- The `just` recipes were not separately re-run; each is a one-line delegation to the npm script above it, which is the property that makes re-running them redundant.

- Containers, verified Sat 22 Aug 2026 on a remote Linux host against the merged tree (`7b5c86d`): `docker compose build` and first boot seeded on the fresh volume (1,200 cases; both append-only triggers re-verified in the boot log), `/queue` and `/audit` served 200 with real content and `/` issued its contract 307 to `/queue`, `docker compose down` without `-v` then `up` kept the database (entrypoint logged "already initialised - keeping it. Not seeding."), and the process list confirmed Next's standalone `node server.js`, not `next start`.

Not verified, stated rather than assumed:

- Live-mode screening against a running Watchman instance was exercised during the sanctions lane's capture protocol (that is where `fixtures/watchman/` comes from), but no live call is made by any test or by the default configuration, by design.
