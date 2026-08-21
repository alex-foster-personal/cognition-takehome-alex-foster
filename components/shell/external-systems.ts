import { readFile } from "node:fs/promises";
import path from "node:path";
import { cache } from "react";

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
}

const CONTRACT_PATH = path.join(process.cwd(), "contracts", "external-systems.contract.md");

const SECTION_3 = /^##\s+3\.\s+Not plumbed in this demo\s*$/m;
const NEXT_SECTION = /^##\s+/m;
const ROW = /^\|\s*(.+?)\s*\|\s*(.+?)\s*\|\s*$/;

function toId(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function parseSystems(markdown: string): ExternalSystem[] {
  const start = markdown.search(SECTION_3);
  if (start === -1) return [];
  const rest = markdown.slice(start);
  const bodyEnd = rest.slice(1).search(NEXT_SECTION);
  const section = bodyEnd === -1 ? rest : rest.slice(0, bodyEnd + 1);

  const systems: ExternalSystem[] = [];
  for (const line of section.split("\n")) {
    const match = ROW.exec(line.trim());
    if (!match) continue;
    const [, rawName, status] = match;
    if (/^-+$/.test(rawName.replace(/[\s|:]/g, "")) || rawName === "System") continue;

    const qualifierMatch = /\(([^)]+)\)\s*$/.exec(rawName);
    const name = rawName
      .replace(/\*\*/g, "")
      .replace(/\s*\([^)]+\)\s*$/, "")
      .trim();

    systems.push({
      id: toId(name),
      name,
      qualifier: qualifierMatch ? qualifierMatch[1] : null,
      state: /^out of scope/i.test(status) ? "out-of-scope" : "not-plumbed",
      status,
    });
  }
  return systems;
}

/**
 * Reads the frozen contract. Cached per request; the file is read at render
 * time so the panel cannot fall behind an edit to the contract.
 */
export const listExternalSystems = cache(async (): Promise<ExternalSystem[]> => {
  const markdown = await readFile(CONTRACT_PATH, "utf8");
  return parseSystems(markdown);
});
