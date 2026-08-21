// tests/screening.test.ts
// S2f lane suite. Deliberately OUTSIDE tests/acceptance/: that directory is
// the frozen oracle (contracts/ui.contract.md section 9) and its 13 passed /
// 1 skipped baseline must not move. Same precedent as tests/assignment.test.ts
// in hardening round 1.
//
// Every test here runs with no network available by construction: fixture mode
// never imports a function that opens a socket, and the network guard below
// fails the suite if anything tries.

import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  ALLOW_UNVERIFIED_VAR,
  BASE_URL_VAR,
  DEFAULT_MIN_MATCH,
  LIVE_FLAG,
  resolveScreeningConfig,
} from "@/lib/screening/config";
import { clearFixtureCache, findFixture, fixtureKey, loadFixtures } from "@/lib/screening/fixtures";
import { toScreeningResult } from "@/lib/screening/normalize";
import { buildSearchUrl } from "@/lib/screening/watchman-client";
import { parseSearchResponse, WatchmanResponseError } from "@/lib/screening/watchman-response";
import { screenApplicant } from "@/lib/screening";

// Proof, not assertion: any fetch during a fixture-mode test throws.
const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(() => {
  throw new Error("network call attempted in fixture mode");
});

beforeEach(() => {
  clearFixtureCache();
  delete process.env[LIVE_FLAG];
  delete process.env[BASE_URL_VAR];
  delete process.env[ALLOW_UNVERIFIED_VAR];
  fetchSpy.mockClear();
});

afterEach(() => {
  clearFixtureCache();
  delete process.env[LIVE_FLAG];
  delete process.env[BASE_URL_VAR];
  delete process.env[ALLOW_UNVERIFIED_VAR];
});

describe("mode selection", () => {
  it("defaults to fixture replay with no flag set", () => {
    expect(resolveScreeningConfig({}).mode).toBe("fixture");
  });

  it("enters live mode only with the explicit flag and a base URL", () => {
    const config = resolveScreeningConfig({
      [LIVE_FLAG]: "1",
      [BASE_URL_VAR]: "http://watchman.remote:8084/",
    });
    expect(config).toMatchObject({ mode: "live", baseUrl: "http://watchman.remote:8084" });
  });

  it("refuses to start live mode without a base URL instead of falling back to fixtures", () => {
    expect(() => resolveScreeningConfig({ [LIVE_FLAG]: "1" })).toThrow(BASE_URL_VAR);
  });

  it("treats any value other than 1 as fixture mode", () => {
    for (const value of ["", "0", "true", "yes"]) {
      expect(resolveScreeningConfig({ [LIVE_FLAG]: value, [BASE_URL_VAR]: "http://x" }).mode).toBe(
        "fixture",
      );
    }
  });
});

describe("Watchman response parsing", () => {
  it("maps a published SDN response onto the frozen result without inventing fields", async () => {
    const fixture = await findFixture("Nicolas Maduro");
    expect(fixture).not.toBeNull();

    const result = toScreeningResult(
      "app-test",
      fixture!.parsed,
      DEFAULT_MIN_MATCH,
      fixture!.envelope.capturedAt,
    );

    expect(result.status).toBe("hit");
    expect(result.hits).toHaveLength(1);
    expect(result.hits[0]).toEqual({
      matchedName: "MADURO MOROS, Nicolas",
      score: 0.9444444444444444,
      sourceList: "us_ofac",
    });
    // No confidence, no rounding, no fabricated programme.
    expect(Object.keys(result.hits[0])).toEqual(["matchedName", "score", "sourceList"]);
  });

  it("keeps a programme when Watchman supplies one", () => {
    const parsed = parseSearchResponse({
      entities: [
        {
          entity: {
            name: "EXAMPLE, Designated",
            sourceList: "us_ofac",
            sanctionsInfo: { programs: ["SDGT", "IRGC"] },
          },
          match: 0.97,
        },
      ],
    });
    expect(toScreeningResult("app-test", parsed, DEFAULT_MIN_MATCH, "2026-01-01T00:00:00.000Z").hits[0])
      .toMatchObject({ program: "SDGT, IRGC" });
  });

  it("drops candidates below the threshold rather than reporting a weak hit", () => {
    const parsed = parseSearchResponse({
      entities: [{ entity: { name: "SOMEONE ELSE", sourceList: "us_ofac" }, match: 0.42 }],
    });
    const result = toScreeningResult("app-test", parsed, DEFAULT_MIN_MATCH, "2026-01-01T00:00:00.000Z");
    expect(result).toMatchObject({ status: "clear", hits: [] });
  });

  it("raises rather than labelling a qualifying match with an invented source list", () => {
    const parsed = parseSearchResponse({ entities: [{ entity: { name: "NO LIST" }, match: 0.99 }] });
    expect(() => toScreeningResult("app-test", parsed, DEFAULT_MIN_MATCH, "2026-01-01T00:00:00.000Z"))
      .toThrow(/sourceList/);
  });

  it("throws on a shape it does not understand instead of guessing", () => {
    expect(() => parseSearchResponse({ entities: [{ entity: { name: "X" } }] })).toThrow(
      WatchmanResponseError,
    );
    expect(() => parseSearchResponse({ entities: [{ entity: {}, match: 1 }] })).toThrow(
      WatchmanResponseError,
    );
    expect(() => parseSearchResponse("nope")).toThrow(WatchmanResponseError);
  });

  it("reads an omitted entities array as no matches", () => {
    expect(parseSearchResponse({ query: {} }).entities).toEqual([]);
  });
});

describe("fixture replay", () => {
  it("keys captures by normalised name across scripts and composition forms", () => {
    expect(fixtureKey("  Ingrid   TESTPERSON ")).toBe(fixtureKey("ingrid testperson"));
    expect(fixtureKey("Nguyễn Thị Hương".normalize("NFD"))).toBe(
      fixtureKey("Nguyễn Thị Hương".normalize("NFC")),
    );
  });

  it("loads every capture envelope in fixtures/watchman", async () => {
    const fixtures = await loadFixtures();
    expect(fixtures.size).toBeGreaterThan(0);
    for (const [, loaded] of fixtures) {
      expect(loaded.envelope.provenance).not.toBe("");
      expect(() => new Date(loaded.envelope.capturedAt).toISOString()).not.toThrow();
    }
  });

  it("lets a real capture supersede the placeholder it replaces, and caches per directory", async () => {
    const dir = await mkdtemp(path.join(tmpdir(), "watchman-fixtures-"));
    const envelope = (verified: boolean, entities: unknown[]) => ({
      queryName: "Ada Example",
      capturedAt: "2026-08-21T00:00:00.000Z",
      verified,
      provenance: verified ? "live capture" : "placeholder",
      request: { url: "http://watchman/v2/search?name=Ada+Example" },
      response: { entities },
    });
    await writeFile(path.join(dir, "ada-example.unverified.json"), JSON.stringify(envelope(false, [])));
    await writeFile(
      path.join(dir, "ada-example.json"),
      JSON.stringify(envelope(true, [{ entity: { name: "EXAMPLE, Ada", sourceList: "us_ofac" }, match: 0.95 }])),
    );

    // Both files key to the same name: the verified one wins rather than the
    // loader throwing and taking every applicant's screening down with it.
    const loaded = await findFixture("Ada Example", dir);
    expect(loaded?.envelope.verified).toBe(true);
    expect(loaded?.parsed.entities).toHaveLength(1);
    // A second directory is not served the first directory's cache.
    expect(await findFixture("Ada Example")).toBeNull();

    await rm(dir, { recursive: true, force: true });
  });

  it("returns clear for a synthetic applicant with no network call", async () => {
    process.env[ALLOW_UNVERIFIED_VAR] = "1";
    // app-0001 is `Ingrid Testperson` in the S1 fixture dataset.
    const result = await screenApplicant("app-0001");
    expect(result).toMatchObject({ applicantId: "app-0001", status: "clear", hits: [] });
    expect(result.screenedAt).toBe("2026-08-21T00:00:00.000Z");
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("returns not_run when no capture covers the applicant", async () => {
    // app-0004 is a seeded applicant with no captured screening.
    const result = await screenApplicant("app-0004");
    expect(result).toEqual({ applicantId: "app-0004", status: "not_run", hits: [] });
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("returns not_run for an unknown applicant rather than clear", async () => {
    expect(await screenApplicant("app-does-not-exist")).toEqual({
      applicantId: "app-does-not-exist",
      status: "not_run",
      hits: [],
    });
  });

  it("reads an unverified capture as not_run unless explicitly opted into", async () => {
    const result = await screenApplicant("app-0001");
    expect(result.status).toBe("not_run");
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});

describe("live mode", () => {
  it("builds the documented Watchman v2 person search URL", () => {
    expect(
      buildSearchUrl({ baseUrl: "http://watchman.remote:8084", name: "Nicolas Maduro", limit: 10, timeoutMs: 5000 }),
    ).toBe("http://watchman.remote:8084/v2/search?type=person&name=Nicolas+Maduro&limit=10");
  });
});
