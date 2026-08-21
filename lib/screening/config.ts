// lib/screening/config.ts
// One explicit flag decides whether SENTRY screening touches the network.
//
// Default is fixture replay: tests and demos read captured Watchman responses
// from fixtures/watchman/ and make no network call at all. Live mode requires
// SENTRY_LIVE_SCREENING=1 AND a base URL; there is deliberately no fallback
// from live to fixture and none from fixture to live, because a screening
// integration that silently changes its data source is worse than one that
// fails.

export type ScreeningMode = "fixture" | "live";

interface CommonConfig {
  /** Minimum Watchman match score treated as a hit. Our policy, not Watchman's. */
  minMatch: number;
  /** Fail-fast budget for a single Watchman call. No retries. */
  timeoutMs: number;
  /** Maximum entities requested per search. Watchman caps this at 100. */
  limit: number;
  /**
   * Whether a fixture marked `"verified": false` may be replayed as a result.
   * Off by default: an uncaptured fixture replayed as `clear` or `hit` asserts
   * a screening that never ran, which is the one thing this seam must not do.
   * Tests and a labelled demo opt in; nothing else does.
   */
  allowUnverifiedFixtures: boolean;
}

/** A union, so `baseUrl` cannot be read on a config that has no live mode. */
export type ScreeningConfig =
  | (CommonConfig & { mode: "fixture" })
  | (CommonConfig & {
      mode: "live";
      /** Watchman base URL, e.g. an SSH-forwarded http://127.0.0.1:8084. */
      baseUrl: string;
    });

/** The one flag. Anything other than "1" is fixture mode. */
export const LIVE_FLAG = "SENTRY_LIVE_SCREENING";
export const BASE_URL_VAR = "WATCHMAN_BASE_URL";
export const ALLOW_UNVERIFIED_VAR = "SENTRY_ALLOW_UNVERIFIED_FIXTURES";

/**
 * Our hit threshold. Watchman returns a 0.0-1.0 similarity score and does not
 * classify; deciding where "hit" begins is the consuming system's policy, so
 * it is stated here once and applied identically to live and replayed
 * responses rather than hidden inside a query string.
 */
export const DEFAULT_MIN_MATCH = 0.9;

export const DEFAULT_TIMEOUT_MS = 5_000;
export const DEFAULT_LIMIT = 10;

function readNumber(raw: string | undefined, fallback: number, name: string): number {
  if (raw === undefined || raw === "") return fallback;
  const value = Number(raw);
  if (!Number.isFinite(value)) {
    throw new Error(`${name} must be a finite number, received ${JSON.stringify(raw)}`);
  }
  return value;
}

export type ScreeningEnv = Readonly<Record<string, string | undefined>>;

export function resolveScreeningConfig(env: ScreeningEnv = process.env): ScreeningConfig {
  const minMatch = readNumber(env.SENTRY_MIN_MATCH, DEFAULT_MIN_MATCH, "SENTRY_MIN_MATCH");
  const timeoutMs = readNumber(env.SENTRY_TIMEOUT_MS, DEFAULT_TIMEOUT_MS, "SENTRY_TIMEOUT_MS");
  const limit = readNumber(env.SENTRY_SEARCH_LIMIT, DEFAULT_LIMIT, "SENTRY_SEARCH_LIMIT");

  const allowUnverifiedFixtures = env[ALLOW_UNVERIFIED_VAR] === "1";

  if (env[LIVE_FLAG] !== "1") {
    return { mode: "fixture", minMatch, timeoutMs, limit, allowUnverifiedFixtures };
  }

  const baseUrl = env[BASE_URL_VAR];
  if (!baseUrl) {
    throw new Error(
      `${LIVE_FLAG}=1 requires ${BASE_URL_VAR}. Live mode does not fall back to fixtures: ` +
        "a screening call that quietly reads a snapshot is not a screening call.",
    );
  }

  return {
    mode: "live",
    baseUrl: baseUrl.replace(/\/+$/, ""),
    minMatch,
    timeoutMs,
    limit,
    allowUnverifiedFixtures,
  };
}
