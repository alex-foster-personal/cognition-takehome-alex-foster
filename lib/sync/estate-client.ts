// lib/sync/estate-client.ts
// HTTP client for the external estate-of-record API, plus the wire types it
// serves. The types live HERE, not in mocks/, so the dependency arrow points
// from the mock server to the production client and never the other way.

export interface EstateCaseRecord {
  external_id: string;
  first_name: string;
  last_name: string;
  date_of_birth: string;
  nationality: string;
  email: string;
  risk_band: "LOW" | "MEDIUM" | "HIGH";
  case_status: "OPEN" | "IN_REVIEW" | "APPROVED" | "REJECTED" | "ESCALATED";
  document_count: number;
  opened_at: string;
  last_touched_at: string;
  sla_deadline: string;
}

export interface EstateCasesPage {
  cases: EstateCaseRecord[];
  nextCursor: number;
  total: number;
}

const REQUEST_TIMEOUT_MS = 5_000;

/**
 * Fetch one page of cases. Fails fast and loudly: a non-200, a timeout, or a
 * malformed body all throw - the saga engine owns retries, so this client
 * must never paper over an outage.
 */
export async function fetchEstateCases(
  apiUrl: string,
  cursor: number,
  limit: number,
): Promise<EstateCasesPage> {
  const response = await fetch(`${apiUrl}/cases?cursor=${cursor}&limit=${limit}`, {
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (!response.ok) {
    throw new Error(`estate API returned ${response.status} for cursor=${cursor}`);
  }
  const page = (await response.json()) as EstateCasesPage;
  if (!Array.isArray(page.cases) || typeof page.nextCursor !== "number") {
    throw new Error("estate API returned a malformed /cases page");
  }
  return page;
}
