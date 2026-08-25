# Code quality evaluators

```bash
just quality          # or: npm run quality
```

Scores the tree, writes `ops/quality/report.md`, and exits non-zero if anything got worse than `ops/quality/baseline.json` allows.

## The one design decision

This is a **ratchet**, not a standard. Nothing is required to be clean; things are required not to get worse. A gate that demands zero on day one gets switched off by day two, and a gate that is switched off measures nothing.

So every metric has a recorded allowance. Exceed it and the run fails. Come in under it and the run prints `RATCHET AVAILABLE`, which you bank with:

```bash
just quality-baseline    # rewrites baseline.json at today's numbers
```

Allowances only ever shrink (and floors only ever rise). Raising an allowance by hand is a decision someone has to defend in a diff, which is the point. `baseline.json` is always written by `--update-baseline`, never by hand.

Three metric classes bend the plain ratchet, each in a different direction:

- `arch.contracts_broken` is **hard-gated at zero** regardless of baseline. An architecture rule with a growing allowance is not a rule. The legitimate exceptions are carried as named `pathNot` carve-outs in [`.dependency-cruiser.cjs`](../../.dependency-cruiser.cjs), so you can read the debt rather than just count it.
- `hotspots.max_score` is **report only**: measured and printed every run, never gated, and deliberately absent from `baseline.json` (that file lists allowances, and a number nothing is allowed to exceed is not one). Churn is counted over a sliding 90-day git window, so the number moves when the clock does and shrinks in a shallow clone. A ratchet on it would fail on the passage of time, and a gate that fails for non-code reasons gets switched off. To gate a metric like this, first make it reproducible; do not just delete it from `REPORT_ONLY`.
- `tests.count` is **lower-is-worse**: a floor, not a ceiling. Dropping below the recorded count fails (somebody deleted or skipped tests); rising above it is the ratchet you bank.

## What each evaluator answers

| evaluator  | tool                 | the question it answers                                                                                                                                                                                                                                        |
| ---------- | -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `eslint`   | eslint (repo config) | How much lint debt, split by _intent_: complexity, coupling, safety, correctness, style. A rising `eslint.safety` means new `any` and non-null assertions landing.                                                                                             |
| `tsc`      | tsc `--noEmit`       | Compile errors. Zero today; gated so it stays visible if that ever changes.                                                                                                                                                                                    |
| `arch`     | dependency-cruiser   | Do the boundary rules hold (`contracts/` frozen, acceptance tests reach the product only through the resolver, `lib/` never imports UI, component files never touch `lib/db` or better-sqlite3), how many import cycles exist, and the worst fan-in / fan-out. |
| `deadcode` | knip (Next plugin)   | Orphaned modules, unreferenced exports, unreferenced package.json dependencies.                                                                                                                                                                                |
| `size`     | local line counter   | Longest `.ts`/`.tsx` file and how many exceed the 600-line review threshold.                                                                                                                                                                                   |
| `dup`      | jscpd                | Percentage of duplicated lines (clones of 30+ lines / 100+ tokens).                                                                                                                                                                                            |
| `tests`    | vitest               | How many tests run green. The floor metric described above.                                                                                                                                                                                                    |
| `hotspots` | git log x line count | Where churn meets size over 90 days: the files where refactoring actually pays. Report only.                                                                                                                                                                   |

## Running it

```bash
npm run quality                # full run, writes ops/quality/report.md
npm run quality:fast           # skips the slow evaluators (knip, jscpd)
npm run quality:baseline       # full run + rewrite baseline.json
npx tsx scripts/quality-gate.ts --only eslint,tsc     # any subset
npx tsx scripts/quality-gate.ts --json out.json       # machine-readable
npx tsx scripts/quality-gate.ts --list                # list evaluators
```

`--update-baseline` refuses to run with `--only`: a baseline recorded from a partial run would silently erase the allowances of every evaluator that did not run.

## Named exceptions, and why they are named

`arch.contracts_broken` is zero **with** two carve-outs, both in `.dependency-cruiser.cjs` where a reviewer sees them in a diff:

- `contracts/harness-resolver.ts` may import exactly `lib/db.ts`, `lib/backend-sqlite.ts` and `tests/reference-backend.ts`. It is the documented one-file swap point that binds the frozen acceptance oracle to an implementation; that is its whole job, and the rule pins it to those three files so it cannot quietly grow a fourth.
- `knip.json` ignores `dependency-cruiser` and `jscpd` as "unused" dependencies. They are used, by this gate, through `node_modules/.bin` inside `scripts/quality-gate.ts`, which knip's static analysis of package.json scripts cannot see.

## Pins, and why they are exact

`dependency-cruiser`, `knip` and `jscpd` are pinned to exact versions in `package.json` (no carets). A ratchet compares a number today against a number recorded last month, so the measurement has to be identical; a minor bump that widens a rule set turns into a phantom regression. Bumping a pin is fine. It is a deliberate act, and the same commit should re-record the baseline, because the new tool measures a different thing.

## The two rules, restated

1. **Never gate at zero on day one.** Record what the tree measures now and only refuse to get worse. The exception is architecture contracts, which are hard rules with their debt carried as named exceptions, not counts.
2. **Irreproducible metrics are REPORT_ONLY.** If a number can change without the code changing (clock, host, clone depth), gating it produces false failures, false failures produce a switched-off gate, and a switched-off gate measures nothing.

## Tests

The ratchet logic itself (comparison directions, the three metric classes, bucket order, the partial-run refusal) is covered by `tests/quality-gate.test.ts`, which runs with `npm test`. The evaluator tools are trusted to measure themselves.

---

## Snippet for the main README (drop-in section)

> ### Quality ratchet
>
> `npm run quality` (or `just quality`) scores the tree with eslint, tsc, dependency-cruiser, knip, jscpd and vitest, then compares every number against `ops/quality/baseline.json`. It is a ratchet, not a standard: nothing has to be clean, nothing is allowed to get worse. Architecture boundaries (frozen `contracts/`, acceptance-suite isolation, `lib/` never importing UI, components never touching the database driver) are hard-gated at zero; the test count is a floor that only rises; everything else carries a recorded allowance that only shrinks. When a run prints `RATCHET AVAILABLE`, bank it with `npm run quality:baseline`. Details in `ops/quality/README.md`.

## Two honest notes about the metric set

`eslint.complexity` and `eslint.coupling` read 0 today and structurally cannot read anything
else. They bucket rules (`complexity`, `max-depth`, `import/no-cycle` and friends) that
`eslint.config.mjs` does not enable, and that file is frozen by `contracts/ui.contract.md`
section 1. The buckets stay because they cost nothing and would start reporting the moment
those rules are switched on, but do not read a zero there as evidence of low complexity.
What actually covers that ground today is `frontend.import_cycles` (dependency-cruiser),
`file_size.*`, and `duplication.percent`.

`--update-baseline` refuses to record a value worse than the one already in the file. That
is the whole point of a ratchet, and it was missing from the first version of this tool:
the writer recorded whatever it measured, so anyone who ran it after a regression banked
the looser number as the new normal without noticing. Moving a floor the wrong way now
takes `--allow-regression`, which says so loudly in the output. `tests/quality-gate.test.ts`
covers both directions.
