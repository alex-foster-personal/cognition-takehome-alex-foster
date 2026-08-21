// lib/screening/watchman-response.ts
// The subset of Moov Watchman's /v2/search response this lane reads, plus a
// strict parser.
//
// Field names come from the published Watchman v2 search response
// (https://moov-io.github.io/watchman/search/) and the Go model at
// github.com/moov-io/watchman/pkg/search/models.go v0.65.1:
//
//   Entity.Name          `json:"name"`
//   Entity.Type          `json:"entityType"`
//   Entity.Source        `json:"sourceList"`     // e.g. "us_ofac"
//   Entity.SanctionsInfo `json:"sanctionsInfo"`  // { programs: []string, ... }
//   SearchedEntity.Match `json:"match"`          // 0.0 - 1.0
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

export interface WatchmanEntity {
  name: string;
  entityType?: string;
  sourceList?: string;
  sourceID?: string;
  sanctionsInfo?: WatchmanSanctionsInfo | null;
}

export interface WatchmanSearchedEntity {
  entity: WatchmanEntity;
  match: number;
}

export interface WatchmanSearchResponse {
  query?: unknown;
  entities: WatchmanSearchedEntity[];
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

function parseSanctionsInfo(value: unknown): WatchmanSanctionsInfo | undefined {
  if (value === undefined || value === null) return undefined;
  if (!isRecord(value)) throw new WatchmanResponseError("`sanctionsInfo` is not an object");

  const programs = value.programs;
  if (programs === undefined || programs === null) return {};
  if (!Array.isArray(programs) || programs.some((p) => typeof p !== "string")) {
    throw new WatchmanResponseError("`sanctionsInfo.programs` is not an array of strings");
  }
  return { programs: programs as string[] };
}

function parseEntity(value: unknown, index: number): WatchmanEntity {
  if (!isRecord(value)) throw new WatchmanResponseError(`entities[${index}].entity is not an object`);
  if (typeof value.name !== "string" || value.name === "") {
    throw new WatchmanResponseError(`entities[${index}].entity.name is missing`);
  }
  for (const key of ["entityType", "sourceList", "sourceID"] as const) {
    if (value[key] !== undefined && typeof value[key] !== "string") {
      throw new WatchmanResponseError(`entities[${index}].entity.${key} is not a string`);
    }
  }

  return {
    name: value.name,
    entityType: value.entityType as string | undefined,
    sourceList: value.sourceList as string | undefined,
    sourceID: value.sourceID as string | undefined,
    sanctionsInfo: parseSanctionsInfo(value.sanctionsInfo),
  };
}

/** Parse a raw Watchman `/v2/search` body. Throws rather than coercing. */
export function parseSearchResponse(raw: unknown): WatchmanSearchResponse {
  if (!isRecord(raw)) throw new WatchmanResponseError("body is not an object");

  const { entities } = raw;
  // Watchman omits `entities` entirely when nothing matched; that is a real
  // "no matches" answer, not a malformed body.
  if (entities === undefined || entities === null) return { query: raw.query, entities: [] };
  if (!Array.isArray(entities)) throw new WatchmanResponseError("`entities` is not an array");

  const parsed = entities.map((item, index) => {
    if (!isRecord(item)) throw new WatchmanResponseError(`entities[${index}] is not an object`);
    if (typeof item.match !== "number" || !Number.isFinite(item.match)) {
      throw new WatchmanResponseError(`entities[${index}].match is not a finite number`);
    }
    return { entity: parseEntity(item.entity, index), match: item.match };
  });

  return { query: raw.query, entities: parsed };
}
