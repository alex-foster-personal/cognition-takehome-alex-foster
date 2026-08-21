// lib/screening/watchman-client.ts
// The only code in this repository that opens a network connection.
//
// It is reachable exclusively from live mode (SENTRY_LIVE_SCREENING=1, see
// config.ts). Fixture replay never imports a function from this module that
// performs I/O, which is what makes "fixture mode makes no network call"
// checkable rather than asserted.
//
// Fail-fast by design: one attempt, one timeout, no retry, no fallback. A
// screening service that is down must surface as an error, because a KYC tool
// that answers "clear" when its screening provider is unreachable has told a
// compliance analyst something false.

import { parseSearchResponse, type WatchmanSearchResponse } from "./watchman-response";

export class WatchmanUnavailableError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(`Watchman unavailable: ${message}`, options);
    this.name = "WatchmanUnavailableError";
  }
}

export interface WatchmanSearchRequest {
  baseUrl: string;
  name: string;
  /** Watchman requires an entity type; KYC applicants are natural persons. */
  entityType?: "person" | "business" | "organization";
  limit: number;
  timeoutMs: number;
}

export function buildSearchUrl(request: WatchmanSearchRequest): string {
  const params = new URLSearchParams({
    type: request.entityType ?? "person",
    name: request.name,
    limit: String(request.limit),
  });
  return `${request.baseUrl}/v2/search?${params.toString()}`;
}

/** Raw body plus the URL it came from, so a capture records its own provenance. */
export interface WatchmanRawCapture {
  url: string;
  status: number;
  body: unknown;
}

export async function fetchRawSearch(request: WatchmanSearchRequest): Promise<WatchmanRawCapture> {
  const url = buildSearchUrl(request);

  let response: Response;
  try {
    response = await fetch(url, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(request.timeoutMs),
      cache: "no-store",
    });
  } catch (cause) {
    throw new WatchmanUnavailableError(`request to ${url} failed`, { cause });
  }

  if (!response.ok) {
    throw new WatchmanUnavailableError(`${url} returned HTTP ${response.status}`);
  }

  let body: unknown;
  try {
    body = await response.json();
  } catch (cause) {
    throw new WatchmanUnavailableError(`${url} returned a body that is not JSON`, { cause });
  }

  return { url, status: response.status, body };
}

export async function searchPerson(request: WatchmanSearchRequest): Promise<WatchmanSearchResponse> {
  const capture = await fetchRawSearch(request);
  return parseSearchResponse(capture.body);
}
