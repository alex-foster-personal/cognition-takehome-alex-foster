import { readFile } from "node:fs/promises";
import path from "node:path";
import { cache } from "react";
import { toSystemId } from "./system-id";

// The integration status panel is rendered FROM the frozen contract, not from
// a second hand-maintained copy of it. contracts/external-systems.contract.md
// section 3 is the source text; a copy in TypeScript would drift from it in
// the first week and the panel's whole claim is that it does not.

export type IntegrationState = "not-plumbed" | "out-of-scope";

export interface ExternalSystem {
  /** Stable id used for the panel anchor and modal deep links, e.g. "beacon". */
  id: string;
  name: string;
  /** Set on rows the contract marks "(adjacent)" or as a non-system workflow. */
  qualifier: string | null;
  state: IntegrationState;
  status: string;
  /**
   * One-line "What it is" description from the section 1 estate table, parsed
   * live like `status`. Null for section 3 rows with no section 1 entry
   * (HELIOS, the SAR-filing workflow line).
   */
  what: string | null;
  /** True for the four systems section 1.1 says this tool would call. */
  touchedByThisApp: boolean;
}

const CONTRACT_PATH = path.join(
  process.cwd(),
  "contracts",
  "external-systems.contract.md",
);

const SECTION_1 = /^##\s+1\.\s+The estate\s*$/m;
const SECTION_3 = /^##\s+3\.\s+Not plumbed in this demo\s*$/m;
const NEXT_SECTION = /^##\s+/m;
const ROW = /^\|\s*(.+?)\s*\|\s*(.+?)\s*\|\s*$/;
const ROW_3COL = /^\|\s*(.+?)\s*\|\s*(.+?)\s*\|\s*(.+?)\s*\|\s*$/;

/**
 * Section 1.1 of the contract, transcribed: "Four, and only four". The
 * membership is a frozen sentence rather than a table, so this is the one
 * value not parsed live - if the contract's section 1.1 ever changes, this
 * constant is the second edit.
 */
const TOUCHED_BY_THIS_APP: readonly string[] = [
  "CASEWORKS",
  "PARTYVIEW",
  "SENTRY",
  "VAULTHOUSE",
];

function sliceSection(markdown: string, heading: RegExp): string {
  const start = markdown.search(heading);
  if (start === -1) return "";
  const rest = markdown.slice(start);
  const bodyEnd = rest.slice(1).search(NEXT_SECTION);
  return bodyEnd === -1 ? rest : rest.slice(0, bodyEnd + 1);
}

function isTableChrome(rawName: string): boolean {
  return (
    /^-+$/.test(rawName.replace(/[\s|:]/g, "")) ||
    /^(\*\*)?System(\*\*)?$/.test(rawName)
  );
}

function cleanName(rawName: string): string {
  return rawName
    .replace(/\*\*/g, "")
    .replace(/\s*\([^)]+\)\s*$/, "")
    .trim();
}

/** Section 1 estate table: system id -> "What it is" cell, emphasis stripped. */
function parseWhats(markdown: string): Map<string, string> {
  const whats = new Map<string, string>();
  for (const line of sliceSection(markdown, SECTION_1).split("\n")) {
    const match = ROW_3COL.exec(line.trim());
    if (!match) continue;
    const [, rawName, what] = match;
    if (isTableChrome(rawName)) continue;
    whats.set(
      toSystemId(cleanName(rawName)),
      what.replace(/\*\*/g, "").replace(/\*/g, "").replace(/`/g, "").trim(),
    );
  }
  return whats;
}

function parseSystems(markdown: string): ExternalSystem[] {
  const section = sliceSection(markdown, SECTION_3);
  const whats = parseWhats(markdown);

  const systems: ExternalSystem[] = [];
  for (const line of section.split("\n")) {
    const match = ROW.exec(line.trim());
    if (!match) continue;
    const [, rawName, status] = match;
    if (isTableChrome(rawName)) continue;

    const qualifierMatch = /\(([^)]+)\)\s*$/.exec(rawName);
    const name = cleanName(rawName);
    const id = toSystemId(name);

    systems.push({
      id,
      name,
      qualifier: qualifierMatch ? qualifierMatch[1] : null,
      state: /^out of scope/i.test(status) ? "out-of-scope" : "not-plumbed",
      status,
      what: whats.get(id) ?? null,
      touchedByThisApp: TOUCHED_BY_THIS_APP.includes(name),
    });
  }
  return systems;
}

/**
 * Reads the frozen contract. Cached per request; the file is read at render
 * time so the panel cannot fall behind an edit to the contract.
 */
export const listExternalSystems = cache(
  async (): Promise<ExternalSystem[]> => {
    const markdown = await readFile(CONTRACT_PATH, "utf8");
    return parseSystems(markdown);
  },
);
