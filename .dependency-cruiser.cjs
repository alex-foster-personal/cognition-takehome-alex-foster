/**
 * Dependency rules for the quality gate (scripts/quality-gate.ts).
 *
 * The five named "contract" rules below feed arch.contracts_broken, which is
 * HARD-GATED AT ZERO regardless of ops/quality/baseline.json. An architecture
 * rule with a growing allowance is not a rule. Any legitimate exception must
 * be named here, in a pathNot, where a reviewer can read it in a diff.
 *
 * The no-circular rule is severity "info": cycles feed the ratcheted metric
 * frontend.import_cycles instead of the hard gate.
 */
module.exports = {
  forbidden: [
    {
      name: "contracts-frozen-boundary",
      comment:
        "contracts/ is the frozen boundary: the oracle and its types must not " +
        "reach into app code. harness-resolver.ts is carved out below because " +
        "it is, by design, the one file that binds the oracle to an implementation.",
      severity: "error",
      from: {
        path: "^contracts",
        pathNot: "^contracts/harness-resolver\\.ts$",
      },
      to: { path: "^(app|components|lib|db|seed|tests|scripts)" },
    },
    {
      name: "contracts-resolver-swap-point",
      comment:
        "Named exception, kept exact: harness-resolver.ts is the documented " +
        "one-file swap point (see its header) and may import only the SQLite " +
        "backend seam (lib/db.ts, lib/backend-sqlite.ts) and the reference " +
        "backend it can be pointed back at (tests/reference-backend.ts). " +
        "Anything beyond those three files breaks the boundary.",
      severity: "error",
      from: { path: "^contracts/harness-resolver\\.ts$" },
      to: {
        path: "^(app|components|lib|db|seed|tests|scripts)",
        pathNot:
          "^(lib/db\\.ts|lib/backend-sqlite\\.ts|tests/reference-backend\\.ts)$",
      },
    },
    {
      name: "acceptance-only-contracts",
      comment:
        "tests/acceptance/ is frozen and talks to the product only through " +
        "contracts/harness-resolver.ts. Today it imports nothing local except " +
        "contracts/ (verified before this rule was written); keep it that way.",
      severity: "error",
      from: { path: "^tests/acceptance" },
      to: {
        path: "^(app|components|lib|db|seed|scripts|tests)",
        pathNot: "^tests/acceptance",
      },
    },
    {
      name: "lib-no-ui-imports",
      comment:
        "lib/ is the data and domain layer; it must not depend upward on " +
        "routes or components.",
      severity: "error",
      from: { path: "^lib" },
      to: { path: "^(app|components)" },
    },
    {
      name: "no-db-from-components",
      comment:
        "Component files (.tsx) never touch the database module or the sqlite " +
        "driver directly; data reaches them through lib/data.ts via server " +
        "code. Client components importing better-sqlite3 would not even build.",
      severity: "error",
      from: { path: "^(app|components).*\\.tsx$" },
      to: { path: "^lib/db\\.ts$|better-sqlite3" },
    },
    {
      name: "no-circular",
      comment: "Feeds frontend.import_cycles (ratcheted, not hard-gated).",
      severity: "info",
      from: {},
      to: { circular: true },
    },
  ],
  options: {
    doNotFollow: { path: "node_modules" },
    exclude: { path: "(^|/)(node_modules|\\.next)($|/)" },
    tsConfig: { fileName: "tsconfig.json" },
    tsPreCompilationDeps: true,
    enhancedResolveOptions: {
      exportsFields: ["exports"],
      conditionNames: ["import", "require", "node", "default", "types"],
      mainFields: ["module", "main", "types", "typings"],
    },
  },
};
