// lib/screening/watchman-response.ts
// The subset of Moov Watchman's /v2/search response this lane reads, plus a
// strict parser.
//
// Field names are taken from an observed live response from the provisioned
// Watchman v0.66.0 host (OFAC SDN only), captured verbatim into
// fixtures/watchman/. The published docs show a `{ entity, match }` wrapper;
// v0.66.0 does not use one. What it actually returns is:
//
//   { "query": { ... }, "entities": [ { name, entityType, sourceList,
//     sourceID, sanctionsInfo, sourceData: { program: [...] }, match } ] }
//
// and `"entities": null` when nothing matched. Two consequences worth naming:
// `match` sits on the entity itself, and for SDN records `sanctionsInfo` is
// null while the programmes live in `sourceData.program`.
//
// The parser is deliberately strict and fail-fast. If Watchman returns a shape
// this code does not recognise it throws, because the alternative - guessing a
// field, or defaulting a score - would put an invented number in front of a
// compliance analyst.

export interface WatchmanSanctionsInfo {
  programs?: string[];
  secondary?: boolean;
  description?: string;
}

/** OFAC-specific block; the SDN programme list is the only part read here. */
export interface WatchmanSourceData {
  program?: string[];
}

export interface WatchmanEntity {
  name: string;
  entityType?: string;
  sourceList?: string;
  sourceID?: string;
  sanctionsInfo?: WatchmanSanctionsInfo | null;
  sourceData?: WatchmanSourceData | null;
  /** Watchman's own 0.0-1.0 similarity score for this entity. */
  match: number;
}

export interface WatchmanSearchResponse {
  query?: unknown;
  entities: WatchmanEntity[];
}

export class WatchmanResponseError extends Error {
  constructor(message: string) {
    super(`Watchman response not understood: ${message}`);
    this.name = "WatchmanResponseError";
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseStringArray(value: unknown, label: string): string[] | undefined {
  if (value === undefined || value === null) return undefined;
  if (!Array.isArray(value) || value.some((item) => typeof item !== "string")) {
    throw new WatchmanResponseError(`${label} is not an array of strings`);
  }
  return value as string[];
}

function parseSanctionsInfo(value: unknown, index: number): WatchmanSanctionsInfo | undefined {
  if (value === undefined || value === null) return undefined;
  if (!isRecord(value)) {
    throw new WatchmanResponseError(`entities[${index}].sanctionsInfo is not an object`);
  }
  const programs = parseStringArray(
    value.programs,
    `entities[${index}].sanctionsInfo.programs`,
  );
  return programs ? { programs } : {};
}

function parseSourceData(value: unknown, index: number): WatchmanSourceData | undefined {
  if (value === undefined || value === null) return undefined;
  if (!isRecord(value)) {
    throw new WatchmanResponseError(`entities[${index}].sourceData is not an object`);
  }
  const program = parseStringArray(value.program, `entities[${index}].sourceData.program`);
  return program ? { program } : {};
}

function parseEntity(value: unknown, index: number): WatchmanEntity {
  if (!isRecord(value)) throw new WatchmanResponseError(`entities[${index}] is not an object`);
  if (typeof value.name !== "string" || value.name === "") {
    throw new WatchmanResponseError(`entities[${index}].name is missing`);
  }
  if (typeof value.match !== "number" || !Number.isFinite(value.match)) {
    throw new WatchmanResponseError(`entities[${index}].match is not a finite number`);
  }
  for (const key of ["entityType", "sourceList", "sourceID"] as const) {
    if (value[key] !== undefined && typeof value[key] !== "string") {
      throw new WatchmanResponseError(`entities[${index}].${key} is not a string`);
    }
  }

  return {
    name: value.name,
    entityType: value.entityType as string | undefined,
    sourceList: value.sourceList as string | undefined,
    sourceID: value.sourceID as string | undefined,
    sanctionsInfo: parseSanctionsInfo(value.sanctionsInfo, index),
    sourceData: parseSourceData(value.sourceData, index),
    match: value.match,
  };
}

/** Parse a raw Watchman `/v2/search` body. Throws rather than coercing. */
export function parseSearchResponse(raw: unknown): WatchmanSearchResponse {
  if (!isRecord(raw)) throw new WatchmanResponseError("body is not an object");

  const { entities } = raw;
  // v0.66.0 returns `"entities": null` when nothing matched; that is a real
  // "no matches" answer, not a malformed body.
  if (entities === undefined || entities === null) return { query: raw.query, entities: [] };
  if (!Array.isArray(entities)) throw new WatchmanResponseError("`entities` is not an array");

  return { query: raw.query, entities: entities.map(parseEntity) };
}
