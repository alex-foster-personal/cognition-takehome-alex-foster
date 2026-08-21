// tests/screening.test.ts
// S2f lane suite. Deliberately OUTSIDE tests/acceptance/: that directory is
// the frozen oracle (contracts/ui.contract.md section 9) and its 13 passed /
// 1 skipped baseline must not move. Same precedent as tests/assignment.test.ts
// in hardening round 1.
//
// Every test here runs with no network available by construction: fixture mode
// never imports a function that opens a socket, and the network guard below
// fails the suite if anything tries.

import fs from "node:fs";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import { DB_PATH } from "@/lib/config";
import { createDbConnection } from "@/lib/db";

import {
  ALLOW_UNVERIFIED_VAR,
  BASE_URL_VAR,
  DEFAULT_MIN_MATCH,
  LIVE_FLAG,
  resolveScreeningConfig,
} from "@/lib/screening/config";
import { fixtureFile } from "@/lib/screening/capture";
import {
  clearFixtureCache,
  findFixture,
  fixtureKey,
  FIXTURE_DIR,
  loadFixtures,
} from "@/lib/screening/fixtures";
import { toScreeningResult } from "@/lib/screening/normalize";
import { buildSearchUrl } from "@/lib/screening/watchman-client";
import {
  parseSearchResponse,
  WatchmanResponseError,
} from "@/lib/screening/watchman-response";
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
    expect(config).toMatchObject({
      mode: "live",
      baseUrl: "http://watchman.remote:8084",
    });
  });

  it("refuses to start live mode without a base URL instead of falling back to fixtures", () => {
    expect(() => resolveScreeningConfig({ [LIVE_FLAG]: "1" })).toThrow(
      BASE_URL_VAR,
    );
  });

  it("never lets a blank threshold override collapse to zero", () => {
    // Number(" ") is 0 and finite: taken literally, every candidate becomes a
    // hit and the threshold is silently gone.
    expect(resolveScreeningConfig({ SENTRY_MIN_MATCH: "   " }).minMatch).toBe(
      DEFAULT_MIN_MATCH,
    );
    expect(resolveScreeningConfig({ SENTRY_MIN_MATCH: " 0.9 " }).minMatch).toBe(
      0.9,
    );
    expect(() => resolveScreeningConfig({ SENTRY_MIN_MATCH: "high" })).toThrow(
      /SENTRY_MIN_MATCH/,
    );
  });

  it("treats any value other than 1 as fixture mode", () => {
    for (const value of ["", "0", "true", "yes"]) {
      expect(
        resolveScreeningConfig({
          [LIVE_FLAG]: value,
          [BASE_URL_VAR]: "http://x",
        }).mode,
      ).toBe("fixture");
    }
  });
});

describe("Watchman response parsing", () => {
  it("maps a live SDN capture onto the frozen result without inventing fields", async () => {
    const fixture = await findFixture("Nicolas Maduro Moros");
    expect(fixture?.envelope.verified).toBe(true);

    const result = toScreeningResult(
      "app-test",
      fixture!.parsed,
      DEFAULT_MIN_MATCH,
      fixture!.envelope.capturedAt,
    );

    // Watchman returned 10 candidates; one clears the threshold. Every value
    // below is verbatim from the capture, including the unrounded score.
    expect(result.status).toBe("hit");
    expect(result.hits).toEqual([
      {
        matchedName: "Nicolas MADURO MOROS",
        score: 0.8122499999999999,
        sourceList: "us_ofac",
        program: "VENEZUELA, IRAN-CON-ARMS-EO",
      },
    ]);
    // No confidence field: Watchman does not return one.
    expect(Object.keys(result.hits[0]).sort()).toEqual([
      "matchedName",
      "program",
      "score",
      "sourceList",
    ]);
  });

  it("orders hits by score and keeps every designation above the threshold", async () => {
    const fixture = await findFixture("Nicolas Maduro");
    const result = toScreeningResult(
      "app-test",
      fixture!.parsed,
      DEFAULT_MIN_MATCH,
      fixture!.envelope.capturedAt,
    );

    // A partial query matches two separately designated people; suppressing
    // the weaker one would hide a real SDN entry from the analyst.
    expect(result.hits.map((hit) => [hit.matchedName, hit.score])).toEqual([
      ["Nicolas MADURO MOROS", 0.7784062500000001],
      ["Nicolas Ernesto MADURO GUERRA", 0.75133125],
    ]);
  });

  it("prefers sanctionsInfo.programs when Watchman populates it", () => {
    const parsed = parseSearchResponse({
      entities: [
        {
          name: "EXAMPLE, Designated",
          sourceList: "us_ofac",
          sanctionsInfo: { programs: ["SDGT", "IRGC"] },
          sourceData: { program: ["IGNORED"] },
          match: 0.97,
        },
      ],
    });
    expect(
      toScreeningResult(
        "app-test",
        parsed,
        DEFAULT_MIN_MATCH,
        "2026-01-01T00:00:00.000Z",
      ).hits[0],
    ).toMatchObject({ program: "SDGT, IRGC" });
  });

  it("falls through to sourceData when sanctionsInfo carries no programmes", () => {
    const parsed = parseSearchResponse({
      entities: [
        {
          name: "EXAMPLE, Designated",
          sourceList: "us_ofac",
          sanctionsInfo: { programs: [] },
          sourceData: { program: ["VENEZUELA"] },
          match: 0.97,
        },
      ],
    });
    // An empty list is not a designation with no programmes; it is a block that
    // did not carry them, and it must not hide the one that did.
    expect(
      toScreeningResult(
        "app-test",
        parsed,
        DEFAULT_MIN_MATCH,
        "2026-01-01T00:00:00.000Z",
      ).hits[0],
    ).toMatchObject({ program: "VENEZUELA" });
  });

  it("drops candidates below the threshold rather than reporting a weak hit", async () => {
    // The live Ingrid Testperson capture is the case in point: Watchman still
    // returns a 0.33 candidate, and a screening UI must not show it as a hit.
    const fixture = await findFixture("Ingrid Testperson");
    expect(fixture!.parsed.entities).toHaveLength(1);
    expect(
      toScreeningResult(
        "app-test",
        fixture!.parsed,
        DEFAULT_MIN_MATCH,
        fixture!.envelope.capturedAt,
      ),
    ).toMatchObject({ status: "clear", hits: [] });
  });

  it("raises rather than labelling a qualifying match with an invented source list", () => {
    const parsed = parseSearchResponse({
      entities: [{ name: "NO LIST", match: 0.99 }],
    });
    expect(() =>
      toScreeningResult(
        "app-test",
        parsed,
        DEFAULT_MIN_MATCH,
        "2026-01-01T00:00:00.000Z",
      ),
    ).toThrow(/sourceList/);
  });

  it("throws on a shape it does not understand instead of guessing", () => {
    // Including the shape the published docs describe: v0.66.0 does not wrap
    // entities, so a wrapped body is a version mismatch, not a no-match.
    expect(() =>
      parseSearchResponse({
        entities: [
          { entity: { name: "X", sourceList: "us_ofac" }, match: 0.9 },
        ],
      }),
    ).toThrow(WatchmanResponseError);
    expect(() => parseSearchResponse({ entities: [{ name: "X" }] })).toThrow(
      WatchmanResponseError,
    );
    expect(() => parseSearchResponse({ entities: [{ match: 1 }] })).toThrow(
      WatchmanResponseError,
    );
    expect(() => parseSearchResponse("nope")).toThrow(WatchmanResponseError);
  });

  it("reads a null entities list as no matches", () => {
    expect(parseSearchResponse({ query: {}, entities: null }).entities).toEqual(
      [],
    );
    expect(parseSearchResponse({ query: {} }).entities).toEqual([]);
  });
});

describe("fixture replay", () => {
  // Applicant ids are dataset-specific (fixtures.ts header: S1's fixture
  // dataset and S2a's seed assign different people to the same ids), so the
  // DB-dependent tests below resolve real rows from the same database
  // `screenApplicant` reads instead of hardcoding ids. Fail fast with the
  // remedy when that database has not been built yet.
  let seededApplicants: Array<{ id: string; fullName: string }> = [];

  beforeAll(() => {
    if (!fs.existsSync(DB_PATH)) {
      throw new Error(
        `tests/screening.test.ts reads the seeded database at ${DB_PATH} - run \`npm run db:reset\` first`,
      );
    }
    const conn = createDbConnection();
    try {
      seededApplicants = conn.sqlite
        .prepare(
          "SELECT id, full_name AS fullName FROM applicants ORDER BY id LIMIT 2",
        )
        .all() as Array<{ id: string; fullName: string }>;
    } finally {
      conn.sqlite.close();
    }
    if (seededApplicants.length < 2) {
      throw new Error(
        "expected at least two seeded applicants - run `npm run db:reset`",
      );
    }
  });

  it("keys captures by normalised name across scripts and composition forms", () => {
    expect(fixtureKey("  Ingrid   TESTPERSON ")).toBe(
      fixtureKey("ingrid testperson"),
    );
    expect(fixtureKey("Nguyễn Thị Hương".normalize("NFD"))).toBe(
      fixtureKey("Nguyễn Thị Hương".normalize("NFC")),
    );
  });

  it("loads every capture envelope in fixtures/watchman", async () => {
    const fixtures = await loadFixtures();
    expect(fixtures.size).toBeGreaterThan(0);
    for (const [, loaded] of fixtures) {
      expect(loaded.envelope.provenance).not.toBe("");
      expect(() =>
        new Date(loaded.envelope.capturedAt).toISOString(),
      ).not.toThrow();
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
    await writeFile(
      path.join(dir, "ada-example.unverified.json"),
      JSON.stringify(envelope(false, [])),
    );
    await writeFile(
      path.join(dir, "ada-example.json"),
      JSON.stringify(
        envelope(true, [
          { name: "EXAMPLE, Ada", sourceList: "us_ofac", match: 0.95 },
        ]),
      ),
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

  it("never lets one party's capture overwrite another's", async () => {
    const dir = await mkdtemp(path.join(tmpdir(), "watchman-capture-"));
    // Distinct people to fixtureKey, one slug: punctuation survives the replay
    // key and does not survive the filename.
    const first = await fixtureFile("Anne-Marie Dupont", dir);
    await writeFile(
      first,
      JSON.stringify({
        queryName: "Anne-Marie Dupont",
        capturedAt: "2026-08-21T00:00:00.000Z",
        verified: true,
        provenance: "live capture",
        request: { url: "http://watchman/v2/search" },
        response: { entities: null },
      }),
    );

    const second = await fixtureFile("Anne Marie Dupont", dir);
    expect(second).not.toBe(first);
    // Re-capturing the same party still lands on its own file, not a new one.
    expect(await fixtureFile("Anne-Marie  DUPONT", dir)).toBe(first);

    await rm(dir, { recursive: true, force: true });
  });

  it("returns clear for a seeded applicant with a verified capture and no network call", async () => {
    // No shipped fixture names a seeded applicant (the synthetic dataset
    // deliberately contains no real person), so the clear path is exercised
    // the same way the unverified gate below is: plant a verified capture
    // keyed by a real seeded applicant's actual name.
    const [applicant] = seededApplicants;
    const planted = path.join(FIXTURE_DIR, "__clear-test.json");
    await writeFile(
      planted,
      JSON.stringify({
        queryName: applicant.fullName,
        capturedAt: "2026-08-21T00:00:00.000Z",
        verified: true,
        provenance: "planted by tests/screening.test.ts",
        request: { url: "http://watchman.invalid/v2/search" },
        response: { entities: null },
      }),
    );

    try {
      const result = await screenApplicant(applicant.id);
      expect(result).toMatchObject({
        applicantId: applicant.id,
        status: "clear",
        hits: [],
      });
      // The replayed result carries the capture's own timestamp, not now().
      expect(result.screenedAt).toBe("2026-08-21T00:00:00.000Z");
      expect(fetchSpy).not.toHaveBeenCalled();
    } finally {
      await rm(planted, { force: true });
    }
  });

  it("returns not_run when no capture covers the applicant", async () => {
    // app-0004 is a seeded applicant with no captured screening.
    const result = await screenApplicant("app-0004");
    expect(result).toEqual({
      applicantId: "app-0004",
      status: "not_run",
      hits: [],
    });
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
    // Every shipped fixture is a real capture, so the gate is exercised by
    // planting an unverified envelope for a seeded applicant and removing it.
    const [, applicant] = seededApplicants;
    const planted = path.join(FIXTURE_DIR, "__unverified-test.json");
    await writeFile(
      planted,
      JSON.stringify({
        queryName: applicant.fullName,
        capturedAt: "2026-08-21T00:00:00.000Z",
        verified: false,
        provenance: "planted by tests/screening.test.ts",
        request: { url: "http://watchman.invalid/v2/search" },
        response: {
          entities: [
            { name: applicant.fullName, sourceList: "us_ofac", match: 0.99 },
          ],
        },
      }),
    );

    try {
      expect((await screenApplicant(applicant.id)).status).toBe("not_run");

      clearFixtureCache();
      process.env[ALLOW_UNVERIFIED_VAR] = "1";
      expect((await screenApplicant(applicant.id)).status).toBe("hit");
    } finally {
      await rm(planted, { force: true });
    }
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});

describe("live mode", () => {
  it("builds the documented Watchman v2 person search URL", () => {
    expect(
      buildSearchUrl({
        baseUrl: "http://watchman.remote:8084",
        name: "Nicolas Maduro",
        limit: 10,
        timeoutMs: 5000,
      }),
    ).toBe(
      "http://watchman.remote:8084/v2/search?type=person&name=Nicolas+Maduro&limit=10",
    );
  });
});
