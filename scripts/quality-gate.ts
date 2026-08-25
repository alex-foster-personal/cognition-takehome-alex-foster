// scripts/quality-gate.ts -- code-quality evaluators with a regression ratchet.
//
// Answers one question on every run: "is this tree messier or more tangled
// than it was last time?" It does NOT try to answer "is this tree clean?",
// because a gate that fails on day one gets switched off by day two. Every
// metric is compared against ops/quality/baseline.json and only a WORSE
// number fails. Better numbers print as RATCHET AVAILABLE and are written
// down by --update-baseline, so the allowance only ever shrinks.
//
// Ported from music-dj-tools scripts/quality_gate.py; the ratchet semantics
// are identical, the evaluators are this stack's (eslint, tsc,
// dependency-cruiser, knip, jscpd, vitest). One addition over the source:
// LOWER_IS_WORSE, for floor-style metrics such as tests.count where a DROP
// is the regression.
//
// Usage:
//   npm run quality                            gate against baseline
//   npx tsx scripts/quality-gate.ts --only eslint,tsc
//   npm run quality:baseline                   ratchet down (full run only)
//   npx tsx scripts/quality-gate.ts --report ops/quality/report.md
//   npx tsx scripts/quality-gate.ts --json out.json
//   npx tsx scripts/quality-gate.ts --list

import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

// ----- config ---------------------------------------------------------------

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const BASELINE = path.join(REPO, "ops", "quality", "baseline.json");
const BIN = path.join(REPO, "node_modules", ".bin");

const CFG = {
  // Directories that count as "ours" for sizing, duplication and the graph.
  SRC_DIRS: [
    "app",
    "components",
    "lib",
    "contracts",
    "db",
    "seed",
    "tests",
    "scripts",
  ],
  SRC_EXTS: new Set([".ts", ".tsx", ".mts"]),
  // "This file is too long to hold in your head" line.
  TS_FILE_LIMIT: 600,
  // jscpd: a clone has to be this big before it is worth naming.
  DUP_MIN_LINES: 30,
  DUP_MIN_TOKENS: 100,
  // Hotspot report window.
  CHURN_DAYS: 90,
  HOTSPOT_COUNT: 12,
} as const;

// Metrics that must be exactly zero, with no baseline allowance. An
// architecture rule with a growing allowance is not a rule. The debt is
// carried instead as named pathNot exceptions in .dependency-cruiser.cjs,
// where a reviewer reads it in a diff.
export const HARD_ZERO: ReadonlySet<string> = new Set([
  "arch.contracts_broken",
]);

// Metrics that are measured and printed but never gated and never written to
// baseline.json, because their value is not reproducible run to run. The
// hotspot score is churn over a sliding 90-day git window multiplied by file
// size: it moves when the clock does and shrinks in a shallow clone, so a
// ratchet on it would fail on the passage of time rather than on a code
// change. To gate a metric like this, first make it reproducible; do not
// just delete it from this set.
export const REPORT_ONLY: ReadonlySet<string> = new Set(["hotspots.max_score"]);

// Floor-style metrics: LOWER is the regression. tests.count dropping means
// somebody deleted or skipped tests; rising is the ratchet you bank.
export const LOWER_IS_WORSE: ReadonlySet<string> = new Set(["tests.count"]);

export interface Metric {
  key: string;
  value: number;
  unit: string;
  detail?: string;
}

interface Evaluator {
  name: string;
  title: string;
  run: () => Metric[];
}

interface HotspotRow {
  file: string;
  commits: number;
  lines: number;
  score: number;
}

// ----- process helpers -------------------------------------------------------

function run(
  cmd: string,
  args: string[],
  opts: { allowFail?: boolean; cwd?: string } = {},
): { code: number; stdout: string } {
  const proc = spawnSync(cmd, args, {
    cwd: opts.cwd ?? REPO,
    encoding: "utf8",
    maxBuffer: 256 * 1024 * 1024,
  });
  if (proc.error) {
    throw new Error(`${cmd} failed to start: ${proc.error.message}`);
  }
  const code = proc.status ?? 1;
  if (code !== 0 && !opts.allowFail) {
    throw new Error(
      `${cmd} ${args.slice(0, 3).join(" ")}... exited ${code}\n` +
        `stdout: ${proc.stdout.slice(-2000)}\nstderr: ${proc.stderr.slice(-2000)}`,
    );
  }
  return { code, stdout: proc.stdout };
}

function bin(tool: string): string {
  const full = path.join(BIN, tool);
  if (!fs.existsSync(full)) {
    throw new Error(
      `${tool} is not installed in node_modules/.bin; run npm install`,
    );
  }
  return full;
}

function tmpDir(): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), "quality-gate-"));
}

function sourceFiles(): string[] {
  const out: string[] = [];
  const walk = (dir: string): void => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else if (entry.isFile() && CFG.SRC_EXTS.has(path.extname(entry.name))) {
        out.push(full);
      }
    }
  };
  for (const dir of CFG.SRC_DIRS) {
    const full = path.join(REPO, dir);
    if (fs.existsSync(full)) walk(full);
  }
  return out;
}

// ----- evaluator: eslint ------------------------------------------------------

// Rule-name prefix to the question the rule answers. Order matters: first
// match wins, so specific prefixes are listed before the broad plugin
// prefixes that would otherwise swallow them ("@typescript-eslint/
// no-explicit-any" is a safety question, not a generic correctness one).
export const ESLINT_BUCKETS: ReadonlyArray<
  readonly [string, readonly string[]]
> = [
  [
    "complexity",
    [
      "complexity",
      "max-depth",
      "max-lines",
      "max-nested-callbacks",
      "max-params",
      "max-statements",
    ],
  ],
  [
    "coupling",
    [
      "import/no-cycle",
      "import/no-restricted-paths",
      "import/max-dependencies",
      "import/no-internal-modules",
      "no-restricted-imports",
      "@typescript-eslint/no-restricted-imports",
    ],
  ],
  [
    "safety",
    [
      "@typescript-eslint/no-explicit-any",
      "@typescript-eslint/no-non-null-assertion",
      "@typescript-eslint/no-unsafe-",
      "react/no-danger",
      "no-eval",
      "no-implied-eval",
      "no-new-func",
    ],
  ],
  [
    "correctness",
    [
      "react-hooks/",
      "react/",
      "@next/next/",
      "@typescript-eslint/",
      "import/",
      "no-undef",
      "no-unused-vars",
      "no-cond-assign",
      "fatal",
    ],
  ],
  ["style", []],
] as const;

export function eslintBucket(ruleId: string): string {
  for (const [bucket, prefixes] of ESLINT_BUCKETS) {
    if (prefixes.some((p) => ruleId.startsWith(p))) return bucket;
  }
  return "style";
}

interface EslintFileResult {
  messages: Array<{ ruleId: string | null }>;
}

function evalEslint(): Metric[] {
  const { stdout } = run(bin("eslint"), [".", "-f", "json"], {
    allowFail: true,
  });
  const results = JSON.parse(stdout) as EslintFileResult[];
  const byCode = new Map<string, number>();
  const byBucket = new Map<string, number>();
  let total = 0;
  for (const file of results) {
    for (const msg of file.messages) {
      const code = msg.ruleId ?? "fatal";
      total += 1;
      byCode.set(code, (byCode.get(code) ?? 0) + 1);
      const bucket = eslintBucket(code);
      byBucket.set(bucket, (byBucket.get(bucket) ?? 0) + 1);
    }
  }
  const top = (bucket: string | null): string =>
    [...byCode.entries()]
      .filter(([code]) => bucket === null || eslintBucket(code) === bucket)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([code, n]) => `${code}=${n}`)
      .join(", ");
  const metrics: Metric[] = [
    { key: "eslint.total", value: total, unit: "findings", detail: top(null) },
  ];
  for (const [bucket] of ESLINT_BUCKETS) {
    metrics.push({
      key: `eslint.${bucket}`,
      value: byBucket.get(bucket) ?? 0,
      unit: "findings",
      detail: top(bucket),
    });
  }
  return metrics;
}

// ----- evaluator: tsc ----------------------------------------------------------

function evalTsc(): Metric[] {
  const { stdout } = run(bin("tsc"), ["--noEmit", "--pretty", "false"], {
    allowFail: true,
  });
  const errors = stdout.split("\n").filter((line) => /error TS\d+:/.test(line));
  return [
    {
      key: "tsc.errors",
      value: errors.length,
      unit: "compile errors",
      detail: errors[0]?.slice(0, 120) ?? "",
    },
  ];
}

// ----- evaluator: architecture (dependency-cruiser) ------------------------------

// The rules in .dependency-cruiser.cjs that make up the frozen boundary.
// Their violation count is arch.contracts_broken, hard-gated at zero.
const CONTRACT_RULES: ReadonlySet<string> = new Set([
  "contracts-frozen-boundary",
  "contracts-resolver-swap-point",
  "acceptance-only-contracts",
  "lib-no-ui-imports",
  "no-db-from-components",
]);

interface CruiseViolation {
  from: string;
  to: string;
  rule: { name: string };
  cycle?: Array<{ name: string } | string>;
}

interface CruiseModule {
  source: string;
  dependencies: Array<{ resolved: string }>;
}

interface CruiseResult {
  modules: CruiseModule[];
  summary: { violations: CruiseViolation[] };
}

function isLocalModule(source: string): boolean {
  return CFG.SRC_DIRS.some((d) => source.startsWith(`${d}/`));
}

function evalArch(): Metric[] {
  const { stdout } = run(
    bin("depcruise"),
    [
      ...CFG.SRC_DIRS,
      "--config",
      ".dependency-cruiser.cjs",
      "--output-type",
      "json",
    ],
    { allowFail: true },
  );
  const result = JSON.parse(stdout.slice(stdout.indexOf("{"))) as CruiseResult;
  if (result.modules.length === 0) {
    throw new Error(
      "dependency-cruiser saw zero modules; the invocation is wrong",
    );
  }

  const broken = result.summary.violations.filter((v) =>
    CONTRACT_RULES.has(v.rule.name),
  );
  const cycleGroups = new Set<string>();
  for (const v of result.summary.violations) {
    if (v.rule.name !== "no-circular" || !v.cycle) continue;
    const names = v.cycle.map((c) => (typeof c === "string" ? c : c.name));
    cycleGroups.add([...names].sort().join(" <-> "));
  }

  const fanIn = new Map<string, number>();
  const fanOut = new Map<string, number>();
  for (const mod of result.modules) {
    if (!isLocalModule(mod.source)) continue;
    const localDeps = mod.dependencies.filter((d) => isLocalModule(d.resolved));
    fanOut.set(mod.source, localDeps.length);
    for (const dep of localDeps) {
      fanIn.set(dep.resolved, (fanIn.get(dep.resolved) ?? 0) + 1);
    }
  }
  const maxOf = (m: Map<string, number>): [string, number] =>
    [...m.entries()].reduce(
      (best, cur) => (cur[1] > best[1] ? cur : best),
      ["", 0],
    );
  const [inName, inMax] = maxOf(fanIn);
  const [outName, outMax] = maxOf(fanOut);

  return [
    {
      key: "arch.contracts_broken",
      value: broken.length,
      unit: "boundary violations",
      detail: broken
        .slice(0, 3)
        .map((v) => `${v.rule.name}: ${v.from} -> ${v.to}`)
        .join("; "),
    },
    {
      key: "frontend.import_cycles",
      value: cycleGroups.size,
      unit: "cyclic module groups",
      detail: [...cycleGroups].slice(0, 2).join("; "),
    },
    {
      key: "frontend.max_fan_in",
      value: inMax,
      unit: "importers of one module",
      detail: inName,
    },
    {
      key: "frontend.max_fan_out",
      value: outMax,
      unit: "imports from one module",
      detail: outName,
    },
  ];
}

// ----- evaluator: dead code (knip) ------------------------------------------------

interface KnipIssue {
  files?: Array<{ name: string }>;
  dependencies?: unknown[];
  devDependencies?: unknown[];
  exports?: unknown[];
  types?: unknown[];
}

function evalDeadcode(): Metric[] {
  const { stdout } = run(bin("knip"), ["--reporter", "json"], {
    allowFail: true,
  });
  const report = JSON.parse(stdout.slice(stdout.indexOf("{"))) as {
    issues: KnipIssue[];
  };
  const unusedFiles = report.issues.flatMap((i) =>
    (i.files ?? []).map((f) => f.name),
  );
  const unusedExports = report.issues.reduce(
    (n, i) => n + (i.exports?.length ?? 0) + (i.types?.length ?? 0),
    0,
  );
  const unusedDeps = report.issues.reduce(
    (n, i) =>
      n + (i.dependencies?.length ?? 0) + (i.devDependencies?.length ?? 0),
    0,
  );
  return [
    {
      key: "frontend.unused_files",
      value: unusedFiles.length,
      unit: "orphaned modules",
      detail: unusedFiles.slice(0, 3).join(", "),
    },
    {
      key: "frontend.unused_exports",
      value: unusedExports,
      unit: "unreferenced exports",
    },
    {
      key: "frontend.unused_deps",
      value: unusedDeps,
      unit: "unreferenced package.json deps",
    },
  ];
}

// ----- evaluator: file size ---------------------------------------------------------

function evalSize(): Metric[] {
  const files = sourceFiles();
  if (files.length === 0) {
    throw new Error("no source files found to size; the path config is wrong");
  }
  let maxLines = 0;
  let worst = "";
  let overLimit = 0;
  for (const file of files) {
    const lines = fs.readFileSync(file, "utf8").split("\n").length;
    if (lines > CFG.TS_FILE_LIMIT) overLimit += 1;
    if (lines > maxLines) {
      maxLines = lines;
      worst = path.relative(REPO, file);
    }
  }
  return [
    { key: "file_size.max_ts", value: maxLines, unit: "lines", detail: worst },
    {
      key: "file_size.over_limit_ts",
      value: overLimit,
      unit: `files > ${CFG.TS_FILE_LIMIT} lines`,
    },
  ];
}

// ----- evaluator: duplication (jscpd) ----------------------------------------------

function evalDup(): Metric[] {
  const out = tmpDir();
  run(
    bin("jscpd"),
    [
      ...CFG.SRC_DIRS,
      "--reporters",
      "json",
      "--output",
      out,
      "--silent",
      "--min-lines",
      String(CFG.DUP_MIN_LINES),
      "--min-tokens",
      String(CFG.DUP_MIN_TOKENS),
    ],
    { allowFail: true },
  );
  const reportPath = path.join(out, "jscpd-report.json");
  if (!fs.existsSync(reportPath)) {
    throw new Error("jscpd produced no JSON report; the invocation is wrong");
  }
  const report = JSON.parse(fs.readFileSync(reportPath, "utf8")) as {
    statistics: { total: { percentage: number; clones: number } };
  };
  return [
    {
      key: "duplication.percent",
      value: Math.round(report.statistics.total.percentage * 100) / 100,
      unit: "% duplicated lines",
      detail: `${report.statistics.total.clones} clones`,
    },
  ];
}

// ----- evaluator: test count (vitest) -----------------------------------------------

function evalTests(): Metric[] {
  const outputFile = path.join(tmpDir(), "vitest.json");
  const { code } = run(
    bin("vitest"),
    ["run", "--reporter=json", `--outputFile=${outputFile}`],
    { allowFail: true },
  );
  if (!fs.existsSync(outputFile)) {
    throw new Error(
      `vitest wrote no JSON output (exit ${code}); the invocation is wrong`,
    );
  }
  const report = JSON.parse(fs.readFileSync(outputFile, "utf8")) as {
    numTotalTests: number;
    numPassedTests: number;
    success: boolean;
  };
  if (!report.success) {
    throw new Error(
      `vitest reports failing tests (${report.numPassedTests}/${report.numTotalTests} passed); ` +
        "fix the suite before scoring quality",
    );
  }
  return [
    {
      key: "tests.count",
      value: report.numTotalTests,
      unit: "vitest tests (floor: lower is worse)",
      detail: `${report.numPassedTests} passed`,
    },
  ];
}

// ----- evaluator: hotspots (report only) ---------------------------------------------

// Cached by evalHotspots for the markdown report.
let hotspotRows: HotspotRow[] = [];

function computeHotspots(): HotspotRow[] {
  const { stdout } = run("git", [
    "log",
    `--since=${CFG.CHURN_DAYS}.days`,
    "--name-only",
    "--pretty=format:",
  ]);
  const churn = new Map<string, number>();
  for (const line of stdout.split("\n")) {
    const rel = line.trim();
    if (rel) churn.set(rel, (churn.get(rel) ?? 0) + 1);
  }
  const rows: HotspotRow[] = [];
  for (const [rel, commits] of churn) {
    const full = path.join(REPO, rel);
    if (!CFG.SRC_EXTS.has(path.extname(rel))) continue;
    if (!fs.existsSync(full) || !fs.statSync(full).isFile()) continue;
    const lines = fs.readFileSync(full, "utf8").split("\n").length;
    rows.push({ file: rel, commits, lines, score: commits * lines });
  }
  rows.sort((a, b) => b.score - a.score);
  return rows.slice(0, CFG.HOTSPOT_COUNT);
}

function evalHotspots(): Metric[] {
  hotspotRows = computeHotspots();
  const top = hotspotRows[0];
  return [
    {
      key: "hotspots.max_score",
      value: top?.score ?? 0,
      unit: "churn x lines (90 days)",
      detail: top
        ? `${top.file} (${top.commits} commits x ${top.lines} lines)`
        : "",
    },
  ];
}

// ----- registry ------------------------------------------------------------------

export const EVALUATORS: readonly Evaluator[] = [
  { name: "eslint", title: "Lint debt by intent", run: evalEslint },
  { name: "tsc", title: "TypeScript compile errors", run: evalTsc },
  {
    name: "arch",
    title: "Architecture contracts, cycles and fan-in/out",
    run: evalArch,
  },
  {
    name: "deadcode",
    title: "Unused files, exports and deps (knip)",
    run: evalDeadcode,
  },
  { name: "size", title: "File bloat", run: evalSize },
  { name: "dup", title: "Copy-paste duplication (jscpd)", run: evalDup },
  { name: "tests", title: "Test count floor (vitest)", run: evalTests },
  {
    name: "hotspots",
    title: "Change hotspots (report only)",
    run: evalHotspots,
  },
];

// ----- ratchet ---------------------------------------------------------------------

export function loadBaseline(
  baselinePath: string = BASELINE,
): Record<string, number> {
  if (!fs.existsSync(baselinePath)) return {};
  const parsed = JSON.parse(fs.readFileSync(baselinePath, "utf8")) as {
    metrics: Record<string, number>;
  };
  return parsed.metrics;
}

export interface Comparison {
  regressions: string[];
  ratchets: string[];
  unknown: string[];
}

export function compare(
  metrics: Metric[],
  baseline: Record<string, number>,
): Comparison {
  const regressions: string[] = [];
  const ratchets: string[] = [];
  const unknown: string[] = [];
  for (const m of metrics) {
    if (HARD_ZERO.has(m.key)) {
      if (m.value > 0)
        regressions.push(`${m.key}: ${m.value} (hard gate, must be 0)`);
      continue;
    }
    if (REPORT_ONLY.has(m.key)) continue;
    const allowed = baseline[m.key];
    if (allowed === undefined) {
      unknown.push(`${m.key}: ${m.value} (no baseline; run --update-baseline)`);
    } else if (LOWER_IS_WORSE.has(m.key)) {
      if (m.value < allowed)
        regressions.push(`${m.key}: ${m.value} < ${allowed} floor`);
      else if (m.value > allowed)
        ratchets.push(`${m.key}: ${m.value} > ${allowed} floor`);
    } else if (m.value > allowed) {
      regressions.push(`${m.key}: ${m.value} > ${allowed} allowed`);
    } else if (m.value < allowed) {
      ratchets.push(`${m.key}: ${m.value} < ${allowed} allowed`);
    }
  }
  return { regressions, ratchets, unknown };
}

// ----- report -----------------------------------------------------------------------

export function marker(metric: Metric, allowed: number | undefined): string {
  if (HARD_ZERO.has(metric.key)) return metric.value > 0 ? "!!" : "OK";
  if (REPORT_ONLY.has(metric.key)) return "--";
  if (allowed === undefined) return "??";
  const worse = LOWER_IS_WORSE.has(metric.key)
    ? metric.value < allowed
    : metric.value > allowed;
  const better = LOWER_IS_WORSE.has(metric.key)
    ? metric.value > allowed
    : metric.value < allowed;
  if (worse) return "!!";
  if (better) return "->";
  return "  ";
}

function printMetrics(
  metrics: Metric[],
  baseline: Record<string, number>,
): void {
  console.log();
  for (const m of metrics) {
    const allowed = baseline[m.key];
    let suffix = "";
    if (REPORT_ONLY.has(m.key)) suffix = " (report only, not gated)";
    else if (HARD_ZERO.has(m.key)) suffix = " (hard zero)";
    else if (allowed !== undefined) {
      suffix = LOWER_IS_WORSE.has(m.key)
        ? ` (floor ${allowed})`
        : ` (allowed ${allowed})`;
    }
    const detail = m.detail ? `  [${m.detail}]` : "";
    console.log(
      ` ${marker(m, allowed).padEnd(2)} ${m.key.padEnd(28)} ${String(m.value).padStart(8)} ${m.unit}${suffix}${detail}`,
    );
  }
}

function markdownReport(
  metrics: Metric[],
  baseline: Record<string, number>,
  hotspots: HotspotRow[],
): string {
  const lines = [
    "# Code quality report",
    "",
    `Generated ${new Date().toISOString()} by \`npm run quality\`.`,
    "",
    "Every number is compared against `ops/quality/baseline.json`. Only a worse",
    "number fails the build; a better number is a ratchet you can bank with",
    "`npm run quality:baseline`.",
    "",
    "| metric | value | allowed | status | unit | worst offender |",
    "| ------ | ----: | ------: | ------ | ---- | -------------- |",
  ];
  for (const m of metrics) {
    const base = baseline[m.key];
    let allowed: string;
    let status: string;
    if (HARD_ZERO.has(m.key)) {
      allowed = "0 (hard)";
      status = m.value === 0 ? "PASS" : "FAIL";
    } else if (REPORT_ONLY.has(m.key)) {
      allowed = "n/a";
      status = "report only";
    } else if (base === undefined) {
      allowed = "-";
      status = "NEW";
    } else {
      allowed = LOWER_IS_WORSE.has(m.key) ? `${base} (floor)` : String(base);
      const worse = LOWER_IS_WORSE.has(m.key) ? m.value < base : m.value > base;
      const better = LOWER_IS_WORSE.has(m.key)
        ? m.value > base
        : m.value < base;
      status = worse ? "REGRESSED" : better ? "RATCHET" : "held";
    }
    lines.push(
      `| \`${m.key}\` | ${m.value} | ${allowed} | ${status} | ${m.unit} | ${m.detail ?? ""} |`,
    );
  }
  lines.push(
    "",
    `## Change hotspots (last ${CFG.CHURN_DAYS} days)`,
    "",
    "Churn multiplied by size. High-churn big files are where refactoring pays;",
    "a big file nobody edits is not urgent. Report only, never gated.",
    "",
    "| file | commits | lines | score |",
    "| ---- | ------: | ----: | ----: |",
  );
  for (const row of hotspots) {
    lines.push(
      `| \`${row.file}\` | ${row.commits} | ${row.lines} | ${row.score} |`,
    );
  }
  return lines.join("\n") + "\n";
}

/**
 * Every metric whose new value is WORSE than the one already recorded.
 * The file claims allowances only ever shrink; without this the claim was
 * decoration, because --update-baseline wrote whatever it measured and a
 * regression could be banked as the new normal by anyone who ran it.
 */
export function loosened(
  metrics: Metric[],
  baseline: Record<string, number>,
): string[] {
  const worse: string[] = [];
  for (const m of metrics) {
    if (REPORT_ONLY.has(m.key)) continue;
    const previous = baseline[m.key];
    if (previous === undefined) continue;
    const isWorse = LOWER_IS_WORSE.has(m.key)
      ? m.value < previous
      : m.value > previous;
    if (isWorse) {
      worse.push(`${m.key}: ${previous} -> ${m.value} ${m.unit}`);
    }
  }
  return worse;
}

export function writeBaseline(
  metrics: Metric[],
  baselinePath: string = BASELINE,
  allowRegression = false,
): void {
  const worse = loosened(metrics, loadBaseline(baselinePath));
  if (worse.length > 0 && !allowRegression) {
    throw new Error(
      `refusing to loosen ${worse.length} allowance(s):\n  ${worse.join("\n  ")}\n` +
        "Fix the regression, or pass --allow-regression if the floor genuinely has to move.",
    );
  }
  if (worse.length > 0) {
    for (const line of worse) {
      console.log(`[quality] LOOSENED (--allow-regression)  ${line}`);
    }
  }
  fs.mkdirSync(path.dirname(baselinePath), { recursive: true });
  const recorded: Record<string, number> = {};
  // REPORT_ONLY metrics are deliberately absent: this file is a list of
  // allowances, and a number nothing is allowed to exceed does not belong.
  for (const m of metrics) {
    if (!REPORT_ONLY.has(m.key)) recorded[m.key] = m.value;
  }
  fs.writeFileSync(
    baselinePath,
    JSON.stringify(
      {
        generated: new Date().toISOString(),
        note: "Allowances only ever shrink (floors only ever rise). See ops/quality/README.md.",
        metrics: recorded,
      },
      null,
      2,
    ) + "\n",
  );
  console.log(`\n[quality] baseline written to ${baselinePath}`);
}

// ----- main ----------------------------------------------------------------------

function select(only: string | undefined): Evaluator[] {
  const wanted = only
    ? new Set(only.split(","))
    : new Set(EVALUATORS.map((e) => e.name));
  const known = new Set(EVALUATORS.map((e) => e.name));
  const unknownNames = [...wanted].filter((name) => !known.has(name));
  if (unknownNames.length > 0) {
    throw new Error(`unknown evaluator(s): ${unknownNames.sort().join(", ")}`);
  }
  return EVALUATORS.filter((e) => wanted.has(e.name));
}

export function main(argv: string[]): number {
  const { values } = parseArgs({
    args: argv,
    options: {
      only: { type: "string" },
      "update-baseline": { type: "boolean", default: false },
      report: { type: "string" },
      json: { type: "string" },
      list: { type: "boolean", default: false },
      "allow-regression": { type: "boolean", default: false },
    },
  });

  if (values.list) {
    for (const e of EVALUATORS) console.log(`${e.name.padEnd(12)} ${e.title}`);
    return 0;
  }

  const selected = select(values.only);
  if (values["update-baseline"] && selected.length !== EVALUATORS.length) {
    // A baseline recorded from a partial run silently erases the allowances
    // of every evaluator that did not run. Refuse before measuring anything.
    throw new Error("--update-baseline requires a full run (drop --only)");
  }

  const metrics: Metric[] = [];
  for (const evaluator of selected) {
    console.log(`[quality] ${evaluator.name}: ${evaluator.title}`);
    metrics.push(...evaluator.run());
  }

  const baseline = loadBaseline();
  const { regressions, ratchets, unknown } = compare(metrics, baseline);

  printMetrics(metrics, baseline);

  if (values.report) {
    const reportPath = path.resolve(REPO, values.report);
    fs.mkdirSync(path.dirname(reportPath), { recursive: true });
    fs.writeFileSync(
      reportPath,
      markdownReport(metrics, baseline, hotspotRows),
    );
    console.log(`\n[quality] report written to ${reportPath}`);
  }
  if (values.json) {
    const jsonPath = path.resolve(REPO, values.json);
    fs.mkdirSync(path.dirname(jsonPath), { recursive: true });
    fs.writeFileSync(
      jsonPath,
      JSON.stringify(
        Object.fromEntries(metrics.map((m) => [m.key, m.value])),
        null,
        2,
      ) + "\n",
    );
    console.log(`[quality] metrics written to ${jsonPath}`);
  }

  if (values["update-baseline"]) {
    writeBaseline(metrics, BASELINE, values["allow-regression"]);
    return 0;
  }

  console.log();
  for (const line of ratchets)
    console.log(`[quality] RATCHET AVAILABLE  ${line}`);
  for (const line of unknown)
    console.log(`[quality] NO BASELINE       ${line}`);
  for (const line of regressions)
    console.log(`[quality] REGRESSION        ${line}`);

  if (regressions.length > 0) {
    console.log(`\n[quality] FAIL: ${regressions.length} metric(s) got worse.`);
    return 1;
  }
  console.log("\n[quality] PASS: nothing got worse.");
  return 0;
}

const isDirectRun =
  process.argv[1] !== undefined &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isDirectRun) {
  try {
    process.exit(main(process.argv.slice(2)));
  } catch (error) {
    console.error(
      `[quality] ERROR: ${error instanceof Error ? error.message : String(error)}`,
    );
    process.exit(2);
  }
}
