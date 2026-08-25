---
node: new-app
kind: playbook
depends_on: [S-integration]
owns: ["db/<app>-triggers.sql", "lib/<app>.ts", "lib/<app>-types.ts", "app/<app>/**", "components/<app>/**", "seed/<app>-seed.ts", "tests/<app>.test.ts"]
review:
  - name: self-verify
    criteria: "Paste real output for lint, tsc, test, test:acceptance, quality and build. test:acceptance must read 14 passed (14) exactly as before the branch."
  - name: control proof
    criteria: "For each control in the roles-by-actions matrix, show the refusal test and show that the refused path wrote no row to any table."
  - name: "Devin Review, fix loop <=2"
    criteria: "Mark the PR ready, run Analyze, fix P0 and P1 findings. Stop after two fix passes and report anything left."
---

# Add an estate application to the Meridian scaffold

## Overview

This playbook produces one working internal application on the existing Meridian scaffold, gate-green, in a single session, on its own branch, behind a PR.

The scaffold already pays for the expensive parts: frozen contracts, a deterministic seeded SQLite database, an append-only audit pattern enforced by database triggers, a cookie-derived server-side identity, a shared grid and badge, a token set, and a quality ratchet. A new application inherits all of it and adds a domain module, a route, a few components, a trigger file, a seed module, a test file, and its tables. Nothing frozen is edited to make room for it.

The worked example is `/refunds`. It added three tables, one trigger file, one domain module plus its types, one route, three components, one seed module, and one test file. Every structural piece it renders was borrowed unmodified.

## What is needed from the user

Do not start without all six. Each one is a decision the session cannot make for itself.

1. **App name and estate entry.** The `id` of the entry in `components/shell/nav-data.ts` this app replaces, and the route it will own (`/<app>`). Every unbuilt entry there already carries a `not-built` modal describing what the app is and which upstream systems it would call. That modal text is the brief.
2. **The entity model.** One or two new tables, plus the audit table. Refunds used `payments` (the thing acted on), `refunds` (the action), `refund_audit_events` (the trail). More than two substantive tables means the scope is wrong for one session.
3. **The roles-by-actions matrix.** For each action, which of `analyst`, `supervisor`, `admin` may perform it, and what the refusal says. This becomes the test file, so write it as rows before writing code.
4. **The one distinctive hero element.** The single screen zone that is not a grid. Refunds had an approval tray. Take the concept from a validated first-screen study rather than inventing one: `cognition/estate-mock-research/` in the jobseeking repo holds researched concepts for twelve unbuilt estate apps, each with a persona, the top three first-screen jobs, and a rendered mock.
5. **Threshold and dual-control rules, if money or irreversible state moves.** The threshold value, stated once as an exported constant, and whether the checker must differ from the maker.
6. **Whether it is inside or outside the timed submission.** If outside, it must say so on the screen and in `docs/DECISIONS.md`. Undisclosed work is worse than no work.

## Procedure

1. **Report the repo state first.** Branch from the current `main`. Read `README.md`, `docs/DECISIONS.md`, `contracts/ui.contract.md`, `lib/data.ts`, `app/actions.ts`, `db/schema.ts`, `db/triggers.sql`, `tests/authorization.test.ts`, and the whole `/refunds` slice. Confirm the baseline by running the full gate before writing anything, and record the numbers. A later regression is only attributable against a recorded start.
2. **Add the schema, additively.** Append the new tables to the bottom of `db/schema.ts` under a commented section header. Do not alter a line above it. Reuse the existing conventions: text ids, ISO 8601 timestamps stored as TEXT, enums declared on the column. Money is an integer in minor units, never a float, because an approximate comparison is not a control.
3. **Add the audit table and its trigger file.** Copy `db/triggers.sql` to `db/<app>-triggers.sql` and change the table name. Register it in `db/apply-triggers.ts` through the shared `applyAppendOnlyTriggers` helper rather than a second hand-written copy of apply-then-count. Wire the new apply function into `db/push.ts` and `seed/reset.ts`. `reset.ts` must attack the new table for real, running a forbidden UPDATE and DELETE and requiring both to throw, then re-counting rows.
4. **Write the domain module `lib/<app>.ts`.** All reads and writes live here and callers never touch the database. Every mutation and its audit row go in one transaction, so a thrown error leaves every table unchanged. Push simple role rank up to the server action, as `lib/data.ts` does. Keep any rule that compares against a stored row inside the transaction, as `decideRefund` keeps segregation of duties, because a read-then-write check is a race. Re-read derived limits inside the transaction too. Refusals are one error class carrying a code; nothing returns a falsy success.
5. **Split the types out into `lib/<app>-types.ts`.** Enumerations, view types, formatters, and the threshold constant, with no database import. Client components import only this file. A `"use client"` component reaching into `lib/<app>.ts` pulls `better-sqlite3` into the browser bundle and the build fails.
6. **Write the server actions in `app/<app>/actions.ts`.** Follow `app/actions.ts` exactly. Identity is derived here from the `demo-role` cookie through `resolveActor()` and is never read from the submitted form. Parse the form, call the domain module, map each error code to copy an operator can act on, then `revalidatePath`.
7. **Write the deterministic seed `seed/<app>-seed.ts`.** Seeded PRNG, no `Math.random`, no `Date.now`. Export the seeding function and a count reader. Call it from inside the existing `runSeed` transaction in `seed/seed.ts` so a failure in either dataset leaves the database untouched, and add its counts to the returned summary. It must not move a single count that `seed/ODDITIES.md` pins.
8. **Build the page under `app/<app>/`.** Reuse `components/data-grid.tsx` and `components/badge.tsx` unmodified, and the tokens in `app/globals.css`. Three zones is the ceiling: what is waiting on me, what I want to raise, what has happened. Set `export const dynamic = "force-dynamic"` and fetch through the domain module in the server component.
9. **Wire the estate entry.** In `components/shell/nav-data.ts`, replace the entry's `not-built` modal with an `href` and a `title` that says plainly what the link opens. Check the active-route logic in `components/shell/sidebar.tsx` still lights exactly one entry.
10. **Write `tests/<app>.test.ts`.** Follow the cookie-forging pattern in `tests/authorization.test.ts`: `vi.hoisted` session object, mock `next/headers` to return the forged `demo-role`, mock `next/cache` because `revalidatePath` throws outside a request scope. Drive the server actions, not the domain module, for anything role-dependent, because a control that only holds when called directly is not a control. Cover at minimum: threshold routing both sides, the dual-control refusal, an actor smuggled in through the form, a second decision on an already-decided item, and a raw UPDATE and DELETE against the new audit table. Every refusal test must also assert that nothing was written.
11. **Run the full gate and paste real output.** `npm run db:reset`, `npm run lint`, `npx tsc --noEmit`, `npm test`, `npm run test:acceptance`, `npm run quality`, `npm run build`. `test:acceptance` must stay at 14 passed (14). That number moving is the signal that the second app bent the first app's contract, and it is the single most important check in this playbook.
12. **Bank the ratchet, then open the PR.** Run `npm run quality:baseline` only if every metric improved or held. Record the app in `docs/DECISIONS.md` with what it reuses, what it adds, and what was deliberately given up. Open the PR, run Analyze, fix P0 and P1 findings for at most two passes, and hand off. Do not merge.

## Specifications

- `contracts/**` and `tests/acceptance/**` are frozen. A mismatch is a blocker reported with exact evidence, not an edit.
- `components/data-grid.tsx` and `components/badge.tsx` are frozen shared UI. Compose them; do not fork them.
- `lib/` never imports from `app/` or `components/`. `.dependency-cruiser.cjs` enforces this and the gate runs it.
- No component may import `lib/db.ts` or `better-sqlite3`. Data reaches the UI through the domain module via a server component or a server action.
- Every UI action needs a server-enforced path. A disabled button is teaching, not a permission check.
- Any new audit-bearing table gets `BEFORE UPDATE` and `BEFORE DELETE` `RAISE(ABORT)` triggers, applied by `db/apply-triggers.ts` and proved by `seed/reset.ts` actually attacking it.
- Fail fast. One error class per domain, carrying a code. No silent catch, no fallback data, no default that hides a missing row.
- No em-dashes or en-dashes anywhere, in code comments or prose. Use a hyphen or a comma.
- The new app owns only its own paths. Edits outside them are limited to the additive registration points named in the procedure: schema tail, `apply-triggers.ts`, `push.ts`, `seed.ts`, `reset.ts`, `nav-data.ts`, `sidebar.tsx`.

## Advice and pointers

- A constant exported from a `"use client"` module reaches a server component as a client-reference proxy, not as its value, and the failure is a confusing runtime error rather than a type error. This is why the types module exists and why the threshold constant lives there.
- The repository formatter reflows on write. Touching one line in `db/schema.ts` or `seed/seed.ts` produces a diff spanning lines nobody edited. That is expected. Do not fight it, and do not let it hide a real change: read the diff for semantics, not size.
- The quality ratchet refuses to loosen. A worse number fails the build, and `--allow-regression` is the only way past it. Reach for it only when the floor genuinely has to move, and say why in the PR.
- `npm run db:reset` replaces the database file while `next dev` holds an open handle to the old one. The dev server keeps serving stale rows until it is restarted. Restart it before believing a screenshot.
- Read the derived limit back inside the transaction, not before it. Two operators acting on the same row at once is the case that makes a check taken outside the transaction worthless.
- Money read back for a confirmation message comes from the stored row, never from the submitted form. A confirmation quoting the wrong currency is worse than one quoting no amount.
- Parse decimal money by pattern and multiply as an integer. `Number(value) * 100` turns 12.29 into 1228.9999999999998 and quietly refunds a penny less than the operator typed.
- Do not reach into `contracts/` for shared types. Re-export what is genuinely platform-wide through `lib/role-policy.ts`, so a second app does not look coupled to the first app's acceptance boundary.
- Report the cheap checkpoint early. Repo state, baseline numbers, owned paths, intended plan, then continue. A session that discovers a wrong assumption in hour three has spent the cap.

## Forbidden actions

- Do not merge your own PR.
- Do not edit `contracts/**`, `tests/acceptance/**`, `components/data-grid.tsx`, `components/badge.tsx`, or any frozen signature.
- Do not mock the database in tests. The only permitted mocks are `next/headers` and `next/cache`.
- Do not invent fallback data, placeholder rows, or a default that stands in for a missing record.
- Do not change `package.json` or the lockfile. Report a missing dependency instead.
- Do not change the acceptance oracle's expected totals, and do not skip a test to make the gate pass.
- Do not present agent-built work as hand-built, and do not omit the disclosure if the app was built outside the timed window.

---

Worked example: the refunds app (branch `refunds-app`) was built from this procedure by a Claude agent after the prototype timer; the procedure is harness-agnostic - Devin runs it the same way.
