# justfile - command recipes for the Meridian KYC review queue.
#
# `just` is a command runner: https://github.com/casey/just
# Install it if you do not have it, or read the recipes below and run the npm
# script directly - every recipe here is a one-line delegation to a script in
# package.json and nothing else. Recipes never contain build logic of their
# own, so `just build` and `npm run build` can never drift apart.
#
# package.json is frozen (contracts/ui.contract.md section 1). A recipe that
# needs a new script is a request to the scaffold lane, not an edit here.

# Show every recipe.
default:
    @just --list

# One-command demo: seed if needed, start the server in the background, open
# the queue in your browser. Works on macOS, Linux and Windows.
demo:
    npm run demo

# Next development server on http://localhost:3000.
dev:
    npm run dev

# Production build (Next standalone output).
build:
    npm run build

# Serve a production build. Run `just build` first.
start:
    npm run start

# ESLint over the whole repository.
lint:
    npm run lint

# Full vitest run: the acceptance oracle plus any lane tests.
test:
    npm run test

# The acceptance oracle only (tests/acceptance).
test-acceptance:
    npm run test:acceptance

# Create data/kyc.db from db/schema.ts and install the append-only triggers.
db-push:
    npm run db:push

# Seed the database: 1,200 cases, deterministic, fails loudly on any drift.
db-seed:
    npm run db:seed

# Rebuild the schema and reseed: db:push followed by db:seed.
db-reset:
    npm run db:reset

# Quality ratchet: fail if any metric got worse than ops/quality/baseline.json.
quality:
    npm run quality

# Bank improvements: rewrite the baseline at today's numbers (full run only).
quality-baseline:
    npm run quality:baseline

# Ratchet without the slow evaluators (skips knip and jscpd).
quality-fast:
    npm run quality:fast

# Lint and test in one command - what CI runs.
check: lint test
