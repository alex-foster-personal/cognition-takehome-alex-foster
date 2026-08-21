# Meridian KYC review queue

An internal-tools demo: the case queue a compliance analyst at a fictional universal bank ("Meridian Financial Group") would sit in all day. It is a Next.js 16 App Router application over a local SQLite database, styled after J.P. Morgan's open-source Salt design system, and it integrates with none of the ten upstream systems it pretends to sit inside. Section [What is real and what is stubbed](#what-is-real-and-what-is-stubbed) is the honest list, and it is the point of the build rather than a footnote to it.

Meridian is fictional. Every upstream system named here is fictional. Each one is modelled on a publicly documented pattern at a large bank, with the analogue and its citation given in `contracts/external-systems.contract.md`.

## How this was built

This repository is agent-built. The application is produced by orchestrated Devin sessions running state-of-the-art models against the frozen prompt contracts in `playbooks/session-prompts/`: one scaffold session freezes the shared seams, seven feature lanes build in parallel against those frozen seams, and one integration session merges them. `playbooks/session-prompts/README.md` holds the DAG, the ownership and collision policy, and the review policy each session runs. Nothing here was written by hand and then attributed to an agent, and nothing an agent wrote is presented as hand-written work. `docs/DECISIONS.md` records the engineering decisions that shaped it and what each one gave up.

## Build state

This document is written by the docs lane (`S2g`) on the frozen scaffold base, in parallel with the six other feature lanes. What exists on this branch is the scaffold: the design tokens, the shared `DataGrid` and `Badge` components, the pass-through shell, the database schema with its append-only audit triggers, and the frozen read, write and screening seams in `lib/data.ts` and `lib/screening/index.ts`, backed by a 40-case in-memory fixture. `app/page.tsx` is a placeholder.

The product routes in the route map below (`/queue`, `/case/[id]`, `/audit`) and the 1,200-case seeded database are owned by the other lanes and are not on this branch. `npm run db:seed` therefore fails loudly with a `TODO S2a` message rather than pretending to seed; that is the scaffold behaving as designed, and it resolves when the data lane merges. Anything in this file that depends on a lane that has not merged is flagged where it appears rather than described in the present tense.

## Running it

Node `>=20.9.0` and npm. `package.json` runs a version gate on `preinstall`, so an older runtime fails at install rather than at build.

```bash
npm ci            # install; the preinstall gate checks the Node version
npm run db:push   # create data/kyc.db from db/schema.ts and install the audit triggers
npm run db:seed   # populate it (fails with TODO S2a until the data lane merges)
npm run dev       # http://localhost:3000
```

Everything else:

| Command | What it does |
|---|---|
| `npm run lint` | ESLint over the repository. |
| `npm test` | Vitest: the acceptance oracle plus lane tests. |
| `npm run test:acceptance` | The acceptance oracle only (`tests/acceptance/**`). |
| `npm run build` | Production build; `next.config.ts` sets `output: "standalone"`. |
| `npm run start` | Serve a production build. It answers on port 3000, and Next prints a warning that `next start` is not the intended server for `output: "standalone"`; the container runs `node server.js` from the standalone output instead. |
| `npm run db:reset` | `db:push` then `db:seed`. |

`just` ([casey/just](https://github.com/casey/just)) is a convenience layer over exactly those scripts and nothing else: `just --list` prints the recipes, `just check` runs lint and tests together. Every recipe is a one-line delegation to an npm script, so `just build` and `npm run build` cannot drift apart. `just` is optional; read the `justfile` and run the npm script directly if you would rather not install it.

### Containers

```bash
docker compose up --build   # first boot creates and seeds the database
docker compose restart      # same volume, same rows, no reseed
docker compose down -v      # discard the volume; the next boot seeds again
```

The image is a multi-stage `node:22-slim` build serving the Next standalone output. The entrypoint seeds **only** on a first boot that has not already completed one, and it resolves the database path by reading the `DB_PATH` export from `lib/config.ts` rather than hardcoding one, so the file it works on is always the file the application opens. The guard is a marker written after `db:reset` succeeds rather than the database file itself, because `db:push` creates that file before a single row is seeded: a seed that dies half way is retried on the next boot instead of being mistaken for a finished one. Deploying that standalone output by hand rather than through this image needs one step Next does not do for you: `.next/static` is not traced into `.next/standalone`, so it must be copied in alongside the generated `server.js` (`cp -r .next/static .next/standalone/.next/static`) or every asset 404s. The `runner` stage does exactly that copy. For the same reason `npm run start` is not the way to serve a production build here - with `output: "standalone"` set in `next.config.ts` it prints a warning and Next directs you to `node .next/standalone/server.js`, which is what the container's `CMD` runs. `compose.yaml` mounts a named volume at `/app/data`, which is the directory `lib/config.ts` derives from the image's `/app` working directory; restarting the container preserves the database because the volume outlives it, and `docker compose down -v` is the only documented way to lose it.

Verification status is stated exactly in [Verification status](#verification-status). The restart-persistence claim above is reasoned from the volume configuration; it has not been executed end to end.

## What the app does

Route map, from `contracts/CONTRACT.md` (which is frozen; the table below is a summary of it, not a second source of truth):

| Route | Purpose | Roles |
|---|---|---|
| `/` | Redirects to `/queue`. | analyst, supervisor, admin |
| `/queue` | Filterable case queue (status, risk, assignee, text query). | analyst, supervisor, admin |
| `/case/[id]` | Applicant info, document metadata, decision panel, per-case audit trail. | analyst, supervisor, admin |
| `/audit` | Global append-only audit event log across all cases. | supervisor, admin |

The rules those routes are held to are the ten acceptance criteria in `contracts/CONTRACT.md`, executed as an implementation-agnostic oracle in `tests/acceptance/**` through the harness in `contracts/harness.ts`. The criteria worth knowing before reading any code:

- A decision with an empty or whitespace-only reason is rejected and writes neither a decision row nor an audit row.
- An analyst cannot override a supervisor's decision, and the rejection happens **server-side**. The UI hiding a control is a convenience, never the enforcement boundary.
- Every successful case mutation appends exactly one `audit_events` row - never zero, never two.
- `audit_events` is append-only by construction: `db/triggers.sql` installs `BEFORE UPDATE` and `BEFORE DELETE` triggers that `RAISE(ABORT, ...)`, and `npm run db:push` counts them in `sqlite_master` and throws if either is missing.
- A query matching all 1,200 seeded cases returns all 1,200. Silent top-N truncation is a defect, not a performance choice.

### The data is deliberately hostile

`seed/ODDITIES.md` is the seed's own inventory of the adversarial rows it plants: RTL and non-Latin applicant names, duplicate applicants with conflicting dates of birth, one applicant holding 40 cases, stale `in_review` cases past SLA, legacy decisions with blank reasons from before the mandatory-reason rule existed, non-`Z` and non-whole-hour UTC offsets, and supervisor decisions superseding analyst ones. Read it there; it is not restated here.

**Stale-id check.** The ids in `seed/ODDITIES.md` (`app-0113`, `case-1161`, `dec-00001` and the rest) are produced by `seed/seed.ts`, which is owned by the data lane and does not exist on this branch, so none of them can be resolved today and none is claimed to resolve. They are not stale, they are unbuilt; the distinction matters and re-running this check is on the integration lane's list. The scaffold fixture in `lib/data.ts` is a separate 40-case sample carrying the same hazards under its own anchor ids (`case-fresh-open`, `case-supervisor-decided`, `case-analyst-decided`, `case-admin-decided`, `case-approved-1`, `case-query-target`).

## What is real and what is stubbed

Real: the case state machine, the decision write path and its transactionality, the role-rank rule, the append-only audit trail and its database-level enforcement, the filters and the ordering semantics, and the seeded data with all of its hazards. Those are the parts a reviewer can attack, so those are the parts that are actually built.

Not real: every upstream system. The list below is reproduced from `contracts/external-systems.contract.md` section 3, which is a frozen contract and the single source of these words:

| System | Status in this demo |
|---|---|
| **CASEWORKS** | Not plumbed. Cases are seeded into a local database and the case state machine is reimplemented in this app. In production the queue would be a view onto CASEWORKS and would not own case state at all. |
| **PARTYVIEW** | Not plumbed. Applicant details are static seeded fields. There is no golden source behind them, no ownership graph, and no way to see the same party's other cases. |
| **SENTRY** | Not plumbed. No screening call is made. Any sanctions, PEP or adverse-media indicator visible in the UI is seeded fixture data, and nothing rescreens when a list changes. |
| **VAULTHOUSE** | Not plumbed. Document rows carry metadata only. There are no files, no signed access grants, and no access events, so "viewing a document" in this demo is not an access event that an audit would ever see. |
| **KEYSTONE** | Not plumbed. The role switcher is a visible demo control, not authentication. Entitlements are not checked against any directory, maker-checker separation is simulated in application code, and no auth event is recorded (see `CONTRACT.md` acceptance criterion 4 and its Wed 19 Aug amendment). |
| **CONDUIT** | Not plumbed. Nothing is published and nothing is consumed. State changes are local database writes, so no downstream system learns that a decision was made. |
| **AGORA** | Not plumbed. There is no gateway, no registered API, no issued scope and no quota. The server actions in this app are called directly by its own UI. |
| **STRATA** | Not plumbed. No data product is published, so nothing in this demo is available to analytics, model training, or regulatory reporting. |
| **LEDGERCORE** | Not plumbed. No account or product data is joined to a case, which means the risk tier shown is seeded rather than derived from the client's actual footprint. |
| **BEACON** | Not plumbed. No email, no webhook, no subscription. SLA breaches and overdue periodic reviews are visible in the UI only if someone happens to be looking at it. |
| **HELIOS** (adjacent) | Out of scope entirely. Meridian's firm-wide Python analytics and risk platform, the kind of estate-scale internal platform documented publicly at J.P. Morgan as Athena: ~35 million lines of Python, 150,000+ modules, and thousands of internal developers [25][26]. A KYC review queue would never call it, and this line exists only so nobody later assumes it was forgotten. |
| Regulatory reporting and SAR filing | Out of scope entirely. A rejection in this demo ends at a database row. In production a rejection with a financial-crime rationale starts a separate, tightly controlled filing workflow that this tool would hand off to and never own. |

Ten systems are not plumbed; the last two rows are the adjacent systems the contract rules out of scope entirely, kept here so the inventory matches the contract line for line. The `[25][26]` markers are the contract's own source references and resolve in its section 4.

The screening seam is the sharpest example of the convention. `screenApplicant()` returns `status: "not_run"` with no hits and no timestamp, because SENTRY was never called. Returning `"clear"` would be a fabricated assertion that a screening happened.

## Layout

| Path | What lives there |
|---|---|
| `contracts/` | Frozen contracts: domain types, the server-action contract and its acceptance criteria, the upstream estate, the UI and seam contract, and the test harness. Read-only for every lane. |
| `tests/acceptance/` | The oracle: the ten criteria as implementation-agnostic tests behind `contracts/harness-resolver.ts`. |
| `lib/data.ts` | The frozen read and write seam. Pages and server actions go through it; nothing imports the database directly. |
| `db/` | Drizzle schema, the append-only trigger SQL, and the push entrypoint. |
| `seed/` | Deterministic adversarial seed and its `seed/ODDITIES.md` inventory. |
| `app/`, `components/` | Routes and shared UI. `components/data-grid.tsx` and `components/badge.tsx` are shared and read-only after the scaffold. |
| `docs/` | `docs/DECISIONS.md` and the Salt design brief (`docs/design-brief.md`) the tokens come from. |
| `playbooks/session-prompts/` | The prompt contract for every agent session in the build, plus the DAG. |
| `specs/` | The adversarial review and the hardening-round log. |

Who owns which path, and what is frozen against edits, is the ownership table in `contracts/ui.contract.md` section 1.

## Verification status

Verified on this branch, by running it:

- `npm run lint`, `npm test`, `npm run test:acceptance`, `npm run build`, `npm run db:push`, `npm run dev` and `npm run start`, plus the `just` recipe for each.
- The acceptance oracle baseline is `Test Files 4 passed (4)` / `Tests 13 passed | 1 skipped (14)`, matching the clean-main baseline recorded in `contracts/ui.contract.md` section 9. The single skip is capability-conditional and documented there; it converts to a pass at the integration lane's oracle gate.
- `npm run db:seed` fails with the `TODO S2a` message quoted above. That is the expected scaffold behaviour, not a defect in these instructions.
Container assets, stated exactly: the image build and one first boot were exercised once on the build machine's pre-existing Docker daemon - the build succeeded, and the entrypoint resolved the database path from `lib/config.ts`, created the schema and both audit triggers there, and then stopped on the expected `TODO S2a` seed failure. Container validation was subsequently restricted to an authorised host, and no such validation has been run, so treat the container as reviewed rather than certified.

Not verified, and listed for the integration lane rather than assumed:

- Container restart persistence, the skip-seed-when-already-initialised branch, and the reseed-after-`down -v` behaviour. The volume configuration is stated above; none of the three has been executed end to end.
- The container serving a request at all. The one boot that ran stopped at the `TODO S2a` seed failure before `exec node server.js`, so the standalone server start, the overlay of the standalone `node_modules` and `package.json` by the full dependency tree, and `.next/static` resolution behind the server are all unexercised. The first boot after the data lane merges is the test of this, and it belongs to whoever has an authorised Docker host.
- Every claim about a product route, since none of them are on this branch. The route map is the frozen contract, not an observation.
- Every id in `seed/ODDITIES.md`, for the reason given in the stale-id check.
