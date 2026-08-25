// Regression tests for scripts/quality-gate.ts.
//
// The off-the-shelf evaluators (eslint, tsc, dependency-cruiser, knip, jscpd,
// vitest) are trusted to measure themselves. What is tested here is the logic
// this repo owns: the ratchet comparison, the three metric classes (hard
// zero, report only, lower is worse), the eslint bucketing order, and the
// baseline write. A gate whose own comparison logic silently inverts is worse
// than no gate, so the comparison gets tests.

import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { describe, expect, it } from "vitest";

import {
  compare,
  eslintBucket,
  HARD_ZERO,
  loadBaseline,
  LOWER_IS_WORSE,
  main,
  REPORT_ONLY,
  loosened,
  writeBaseline,
  type Metric,
} from "../scripts/quality-gate";

const m = (key: string, value: number): Metric => ({
  key,
  value,
  unit: "things",
});

describe("ratchet semantics", () => {
  it("fails when a metric exceeds its allowance", () => {
    const { regressions, ratchets, unknown } = compare(
      [m("eslint.total", 11)],
      {
        "eslint.total": 10,
      },
    );
    expect(regressions).toHaveLength(1);
    expect(ratchets).toHaveLength(0);
    expect(unknown).toHaveLength(0);
  });

  it("stays silent when a metric matches its allowance exactly", () => {
    const { regressions, ratchets, unknown } = compare(
      [m("eslint.total", 10)],
      {
        "eslint.total": 10,
      },
    );
    expect(regressions).toHaveLength(0);
    expect(ratchets).toHaveLength(0);
    expect(unknown).toHaveLength(0);
  });

  it("offers a ratchet, not a failure, when a metric improves", () => {
    const { regressions, ratchets } = compare([m("eslint.total", 9)], {
      "eslint.total": 10,
    });
    expect(regressions).toHaveLength(0);
    expect(ratchets).toHaveLength(1);
  });

  it("flags a metric with no baseline instead of silently passing it", () => {
    const { unknown } = compare([m("brand.new", 5)], {});
    expect(unknown).toHaveLength(1);
  });
});

describe("hard-zero metrics", () => {
  it("fails on any non-zero value even with a generous baseline allowance", () => {
    const key = [...HARD_ZERO][0];
    const { regressions } = compare([m(key, 1)], { [key]: 99 });
    expect(regressions).toHaveLength(1);
  });

  it("passes at exactly zero", () => {
    const key = [...HARD_ZERO][0];
    const { regressions, ratchets, unknown } = compare([m(key, 0)], {});
    expect(regressions).toHaveLength(0);
    expect(ratchets).toHaveLength(0);
    expect(unknown).toHaveLength(0);
  });
});

describe("report-only metrics", () => {
  it("never fails the gate, however bad the value", () => {
    const key = [...REPORT_ONLY][0];
    const { regressions, ratchets, unknown } = compare([m(key, 99999)], {
      [key]: 1,
    });
    expect(regressions).toHaveLength(0);
    expect(ratchets).toHaveLength(0);
    expect(unknown).toHaveLength(0);
  });

  it("is kept out of the baseline file, which is a list of allowances", () => {
    const key = [...REPORT_ONLY][0];
    const target = path.join(
      fs.mkdtempSync(path.join(os.tmpdir(), "qg-test-")),
      "baseline.json",
    );
    writeBaseline([m("eslint.total", 5), m(key, 7)], target);
    const recorded = (
      JSON.parse(fs.readFileSync(target, "utf8")) as {
        metrics: Record<string, number>;
      }
    ).metrics;
    expect(recorded["eslint.total"]).toBe(5);
    expect(recorded[key]).toBeUndefined();
  });
});

describe("lower-is-worse metrics", () => {
  it("fails when the value DROPS below the recorded floor", () => {
    const key = [...LOWER_IS_WORSE][0];
    const { regressions, ratchets } = compare([m(key, 30)], { [key]: 36 });
    expect(regressions).toHaveLength(1);
    expect(ratchets).toHaveLength(0);
  });

  it("offers a ratchet when the value RISES above the floor", () => {
    const key = [...LOWER_IS_WORSE][0];
    const { regressions, ratchets } = compare([m(key, 40)], { [key]: 36 });
    expect(regressions).toHaveLength(0);
    expect(ratchets).toHaveLength(1);
  });

  it("stays silent when the value holds the floor exactly", () => {
    const key = [...LOWER_IS_WORSE][0];
    const { regressions, ratchets } = compare([m(key, 36)], { [key]: 36 });
    expect(regressions).toHaveLength(0);
    expect(ratchets).toHaveLength(0);
  });
});

describe("metric class sets", () => {
  it("keeps HARD_ZERO, REPORT_ONLY and LOWER_IS_WORSE pairwise disjoint", () => {
    const overlap = (
      a: ReadonlySet<string>,
      b: ReadonlySet<string>,
    ): string[] => [...a].filter((k) => b.has(k));
    expect(overlap(HARD_ZERO, REPORT_ONLY)).toHaveLength(0);
    expect(overlap(HARD_ZERO, LOWER_IS_WORSE)).toHaveLength(0);
    expect(overlap(REPORT_ONLY, LOWER_IS_WORSE)).toHaveLength(0);
  });
});

describe("eslint bucketing", () => {
  it.each([
    ["complexity", "complexity"],
    ["max-depth", "complexity"],
    ["import/no-cycle", "coupling"],
    ["no-restricted-imports", "coupling"],
    ["@typescript-eslint/no-explicit-any", "safety"],
    ["no-eval", "safety"],
    ["react-hooks/exhaustive-deps", "correctness"],
    ["@typescript-eslint/no-unused-vars", "correctness"],
    ["semi", "style"],
  ])("lands %s in the %s bucket", (rule, bucket) => {
    expect(eslintBucket(rule)).toBe(bucket);
  });

  it("does not let the broad @typescript-eslint/ prefix swallow no-explicit-any", () => {
    // If the bucket order regresses, no-explicit-any is scored as generic
    // correctness and a flood of `any` stops moving the safety number.
    expect(eslintBucket("@typescript-eslint/no-explicit-any")).toBe("safety");
  });

  it("does not let the broad import/ prefix swallow import/no-cycle", () => {
    expect(eslintBucket("import/no-cycle")).toBe("coupling");
  });
});

describe("baseline update guard", () => {
  it("refuses to record a baseline from a partial run", () => {
    // A baseline written from --only would silently erase the allowances of
    // every evaluator that did not run. The refusal happens before any
    // evaluator executes, so this test is fast.
    expect(() => main(["--update-baseline", "--only", "eslint"])).toThrow(
      /full run/,
    );
  });

  it("rejects unknown evaluator names instead of running an empty subset", () => {
    expect(() => main(["--only", "nonsense"])).toThrow(/unknown evaluator/);
  });
});

describe("the baseline cannot be loosened by running --update-baseline", () => {
  // The advertised property of the whole tool ("allowances only ever shrink")
  // was the one property with no test: writeBaseline recorded whatever it
  // measured, so anyone re-running it after a regression banked the worse
  // number as the new normal, silently.
  const baselineWith = (values: Record<string, number>, dir: string) => {
    const target = path.join(dir, "baseline.json");
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(
      target,
      JSON.stringify({ generated: "", note: "", metrics: values }) + "\n",
    );
    return target;
  };

  it("refuses when a ceiling metric got worse", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ratchet-"));
    const target = baselineWith({ "eslint.total": 5 }, dir);
    expect(() => writeBaseline([m("eslint.total", 9)], target)).toThrow(
      /refusing to loosen/,
    );
    // and the file on disk is untouched
    expect(loadBaseline(target)["eslint.total"]).toBe(5);
  });

  it("refuses when a floor metric dropped", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ratchet-"));
    const target = baselineWith({ "tests.count": 66 }, dir);
    expect(() => writeBaseline([m("tests.count", 61)], target)).toThrow(
      /refusing to loosen/,
    );
  });

  it("records improvements and unchanged values", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ratchet-"));
    const target = baselineWith({ "eslint.total": 5, "tests.count": 66 }, dir);
    writeBaseline([m("eslint.total", 2), m("tests.count", 70)], target);
    const written = loadBaseline(target);
    expect(written["eslint.total"]).toBe(2);
    expect(written["tests.count"]).toBe(70);
  });

  it("writes anyway when the regression is declared explicitly", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ratchet-"));
    const target = baselineWith({ "eslint.total": 5 }, dir);
    writeBaseline([m("eslint.total", 9)], target, true);
    expect(loadBaseline(target)["eslint.total"]).toBe(9);
  });

  it("names every loosened metric rather than only the first", () => {
    const worse = loosened(
      [m("eslint.total", 9), m("tests.count", 10), m("file_size.max_ts", 1)],
      { "eslint.total": 5, "tests.count": 66, "file_size.max_ts": 900 },
    );
    expect(worse).toHaveLength(2);
    expect(worse.join(" ")).toMatch(/eslint.total/);
    expect(worse.join(" ")).toMatch(/tests.count/);
  });
});
