# Code quality report

Generated 2026-08-25T02:37:06.641Z by `npm run quality`.

Every number is compared against `ops/quality/baseline.json`. Only a worse
number fails the build; a better number is a ratchet you can bank with
`npm run quality:baseline`.

| metric | value | allowed | status | unit | worst offender |
| ------ | ----: | ------: | ------ | ---- | -------------- |
| `eslint.total` | 0 | 0 | held | findings |  |
| `eslint.complexity` | 0 | 0 | held | findings |  |
| `eslint.coupling` | 0 | 0 | held | findings |  |
| `eslint.safety` | 0 | 0 | held | findings |  |
| `eslint.correctness` | 0 | 0 | held | findings |  |
| `eslint.style` | 0 | 0 | held | findings |  |
| `tsc.errors` | 0 | 0 | held | compile errors |  |
| `arch.contracts_broken` | 0 | 0 (hard) | PASS | boundary violations |  |
| `frontend.import_cycles` | 1 | 1 | held | cyclic module groups | lib/screening/index.ts <-> lib/screening/normalize.ts |
| `frontend.max_fan_in` | 30 | 30 | held | importers of one module | contracts/types.ts |
| `frontend.max_fan_out` | 14 | 14 | held | imports from one module | app/case/[id]/page.tsx |
| `frontend.unused_files` | 2 | 2 | held | orphaned modules | seed/verify.ts, tests/reference-backend.ts |
| `frontend.unused_exports` | 48 | 49 | RATCHET | unreferenced exports |  |
| `frontend.unused_deps` | 0 | 0 | held | unreferenced package.json deps |  |
| `file_size.max_ts` | 1350 | 1350 | held | lines | seed/generate.ts |
| `file_size.over_limit_ts` | 3 | 3 | held | files > 600 lines |  |
| `duplication.percent` | 0 | 0 | held | % duplicated lines | 0 clones |
| `tests.count` | 89 | 86 (floor) | RATCHET | vitest tests (floor: lower is worse) | 89 passed |
| `hotspots.max_score` | 5400 | n/a | report only | churn x lines (90 days) | seed/generate.ts (4 commits x 1350 lines) |

## Change hotspots (last 90 days)

Churn multiplied by size. High-churn big files are where refactoring pays;
a big file nobody edits is not urgent. Report only, never gated.

| file | commits | lines | score |
| ---- | ------: | ----: | ----: |
| `seed/generate.ts` | 4 | 1350 | 5400 |
| `app/case/[id]/page.tsx` | 9 | 450 | 4050 |
| `tests/screening.test.ts` | 7 | 450 | 3150 |
| `lib/backend-sqlite.ts` | 5 | 601 | 3005 |
| `components/case/decision-panel.tsx` | 9 | 246 | 2214 |
| `app/queue/page.tsx` | 9 | 245 | 2205 |
| `lib/data.ts` | 7 | 273 | 1911 |
| `scripts/quality-gate.ts` | 2 | 933 | 1866 |
| `components/shell/user-menu.tsx` | 6 | 213 | 1278 |
| `components/queue/queue-table.tsx` | 4 | 290 | 1160 |
| `components/data-grid.tsx` | 6 | 174 | 1044 |
| `app/audit/page.tsx` | 7 | 142 | 994 |
