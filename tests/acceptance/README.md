# Acceptance oracle

This suite is the regression oracle for the KYC review queue (BUILD-PLAN.md section 2, GATE A). It tests CONTRACT.md's acceptance criteria against the `KycBackend` interface in `contracts/harness.ts`, never against app internals.

To point the oracle at a different implementation (P3's real SQLite-backed server actions, or Devin's independent rebuild): edit ONLY `contracts/harness-resolver.ts` - swap its import and `registerBackend()` call for the new implementation's factory. Nothing in `contracts/harness.ts` or `tests/acceptance/*.test.ts` changes.

Run with `npm run test:acceptance`.
