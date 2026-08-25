// mocks/estate-api/server.ts
// The external estate-of-record this app syncs FROM. In production this is
// the bank's case-origination system; here it is a dependency-free node:http
// server with deterministic data and controllable fault injection, so the
// durable-sync tests can prove behaviour under real outages instead of
// asserting against a mock that always answers.
//
// Endpoints:
//   GET  /health                     -> { ok: true }
//   GET  /cases?cursor=N&limit=M     -> { cases, nextCursor } (cursor = record index)
//   POST /chaos { mode, ... }        -> arms a fault mode for subsequent requests
//
// Fault modes (POST /chaos):
//   { mode: "none" }                    clear all faults
//   { mode: "fail_next", count: n }     next n /cases requests return 500, then recover
//   { mode: "error_rate", rate: 0.5 }   each /cases request fails with this probability
//   { mode: "latency", ms: 2000 }       delay every /cases response
//   { mode: "drop" }                    destroy the socket mid-response body
//
// The dataset is generated from a fixed PRNG seed: the same 240 external case
// records on every boot, so tests and demos are reproducible. External shapes
// deliberately differ from db/schema.ts (SCREAMING risk bands, snake_case,
// split name fields) - the sync's transform step earns its keep.

import http from "node:http";
import type { AddressInfo } from "node:net";
import type { EstateCaseRecord } from "@/lib/sync/estate-client";

interface ChaosState {
  mode: "none" | "fail_next" | "error_rate" | "latency" | "drop";
  count: number;
  rate: number;
  ms: number;
}

const RECORD_COUNT = 240;
const PRNG_SEED = 0x5eed;

//----- deterministic dataset -----------------------------------------------

function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const FIRST_NAMES = ["Amara", "Bogdan", "Chiara", "Dmitri", "Efe", "Farah", "Goran", "Hana", "Idris", "Jana", "Kofi", "Leila", "Marek", "Nadia", "Otieno", "Priya"];
const LAST_NAMES = ["Adeyemi", "Bergstrom", "Castellanos", "Dvorak", "Eriksen", "Farouk", "Grigoryan", "Hoffmann", "Ivanova", "Jankovic", "Kaur", "Lindqvist", "Moreau", "Novak", "Okafor", "Petrov"];
const NATIONALITIES = ["NG", "SE", "MX", "CZ", "DK", "EG", "AM", "DE", "BG", "RS", "IN", "FI", "FR", "SK", "GH", "RU"];
const RISK_BANDS: EstateCaseRecord["risk_band"][] = ["LOW", "MEDIUM", "HIGH"];
const CASE_STATUSES: EstateCaseRecord["case_status"][] = ["OPEN", "IN_REVIEW", "APPROVED", "REJECTED", "ESCALATED"];

export function generateEstateRecords(): EstateCaseRecord[] {
  const rand = mulberry32(PRNG_SEED);
  const pick = <T,>(arr: T[]): T => arr[Math.floor(rand() * arr.length)];
  const records: EstateCaseRecord[] = [];
  for (let i = 0; i < RECORD_COUNT; i++) {
    const opened = new Date(Date.UTC(2026, 5, 1) + Math.floor(rand() * 80) * 86_400_000);
    const touched = new Date(opened.getTime() + Math.floor(rand() * 10) * 86_400_000);
    const sla = new Date(opened.getTime() + 14 * 86_400_000);
    const first = pick(FIRST_NAMES);
    const last = pick(LAST_NAMES);
    records.push({
      external_id: `est-${String(i + 1).padStart(4, "0")}`,
      first_name: first,
      last_name: last,
      date_of_birth: `19${60 + Math.floor(rand() * 40)}-0${1 + Math.floor(rand() * 9)}-1${Math.floor(rand() * 9)}`,
      nationality: pick(NATIONALITIES),
      email: `${first}.${last}.${i + 1}@example.net`.toLowerCase(),
      risk_band: pick(RISK_BANDS),
      case_status: pick(CASE_STATUSES),
      document_count: Math.floor(rand() * 9),
      opened_at: opened.toISOString(),
      last_touched_at: touched.toISOString(),
      sla_deadline: sla.toISOString(),
    });
  }
  return records;
}

//----- server --------------------------------------------------------------

export interface EstateApiHandle {
  url: string;
  close(): Promise<void>;
}

export function startEstateApi(port = 0): Promise<EstateApiHandle> {
  const records = generateEstateRecords();
  const chaos: ChaosState = { mode: "none", count: 0, rate: 0, ms: 0 };

  const server = http.createServer((req, res) => {
    const url = new URL(req.url ?? "/", "http://localhost");

    if (req.method === "POST" && url.pathname === "/chaos") {
      let body = "";
      req.on("data", (chunk) => (body += chunk));
      req.on("end", () => {
        const parsed = JSON.parse(body) as Partial<ChaosState>;
        if (!parsed.mode) {
          res.writeHead(400, { "content-type": "application/json" });
          res.end(JSON.stringify({ error: "chaos config requires a mode" }));
          return;
        }
        chaos.mode = parsed.mode;
        chaos.count = parsed.count ?? 0;
        chaos.rate = parsed.rate ?? 0;
        chaos.ms = parsed.ms ?? 0;
        res.writeHead(200, { "content-type": "application/json" });
        res.end(JSON.stringify({ armed: chaos }));
      });
      return;
    }

    if (req.method === "GET" && url.pathname === "/health") {
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ ok: true }));
      return;
    }

    if (req.method === "GET" && url.pathname === "/cases") {
      const respond = () => {
        if (chaos.mode === "fail_next" && chaos.count > 0) {
          chaos.count -= 1;
          res.writeHead(500, { "content-type": "application/json" });
          res.end(JSON.stringify({ error: "estate API transient outage (chaos: fail_next)" }));
          return;
        }
        if (chaos.mode === "error_rate" && Math.random() < chaos.rate) {
          res.writeHead(500, { "content-type": "application/json" });
          res.end(JSON.stringify({ error: "estate API transient outage (chaos: error_rate)" }));
          return;
        }
        const cursor = Number(url.searchParams.get("cursor") ?? "0");
        const limit = Number(url.searchParams.get("limit") ?? "50");
        if (!Number.isInteger(cursor) || cursor < 0 || !Number.isInteger(limit) || limit < 1) {
          res.writeHead(400, { "content-type": "application/json" });
          res.end(JSON.stringify({ error: "cursor must be a non-negative integer, limit a positive integer" }));
          return;
        }
        const page = records.slice(cursor, cursor + limit);
        const body = JSON.stringify({
          cases: page,
          nextCursor: cursor + page.length,
          total: records.length,
        });
        if (chaos.mode === "drop") {
          // Send headers and half the body, then kill the socket: a broken
          // transfer, not a clean error.
          res.writeHead(200, { "content-type": "application/json", "content-length": String(body.length) });
          res.write(body.slice(0, Math.floor(body.length / 2)));
          res.destroy();
          return;
        }
        res.writeHead(200, { "content-type": "application/json" });
        res.end(body);
      };
      if (chaos.mode === "latency") setTimeout(respond, chaos.ms);
      else respond();
      return;
    }

    res.writeHead(404, { "content-type": "application/json" });
    res.end(JSON.stringify({ error: `no route for ${req.method} ${url.pathname}` }));
  });

  return new Promise((resolve, reject) => {
    server.on("error", reject);
    server.listen(port, "127.0.0.1", () => {
      const address = server.address() as AddressInfo;
      resolve({
        url: `http://127.0.0.1:${address.port}`,
        close: () =>
          new Promise<void>((res2, rej2) => server.close((err) => (err ? rej2(err) : res2()))),
      });
    });
  });
}

//----- standalone entrypoint (npm run mock:estate) --------------------------

if (process.argv[1]?.endsWith("server.ts")) {
  const port = Number(process.env.ESTATE_API_PORT ?? "3702");
  startEstateApi(port).then((handle) => {
    console.log(`[estate-api] mock estate-of-record listening at ${handle.url} (${RECORD_COUNT} records)`);
  });
}
