// tests/mock-apps.test.ts
// Estate parity: every application the sidebar claims exists has a mocked
// first screen registered, and every registered screen belongs to a real
// sidebar entry. A sidebar row that 404s - or a page no navigation reaches -
// is exactly the kind of rot this file exists to catch.

import { describe, expect, it } from "vitest";
import { MOCK_APP_PAGES } from "@/app/apps/_pages";
import { ESTATE_APP_COUNT, NAV_ENTRIES } from "@/components/shell/nav-data";

const mockedSlugs = Object.keys(MOCK_APP_PAGES);

describe("mocked estate app pages", () => {
  it("covers every non-live estate entry, and nothing else", () => {
    const nonLive = NAV_ENTRIES.filter((entry) => entry.status !== "live");
    expect(mockedSlugs.sort()).toEqual(nonLive.map((entry) => entry.id).sort());
    expect(nonLive.length).toBe(ESTATE_APP_COUNT - 1);
  });

  it("titles each page as the sidebar names the app, with a real subtitle", () => {
    for (const [slug, page] of Object.entries(MOCK_APP_PAGES)) {
      const entry = NAV_ENTRIES.find((candidate) => candidate.id === slug);
      expect(page.meta.title, slug).toBe(entry?.label);
      expect(page.meta.subtitle.length, `${slug} subtitle`).toBeGreaterThan(20);
      expect(typeof page.Body, `${slug} body`).toBe("function");
    }
  });
});

// Each estate page was built by an independent agent against the same
// interface; nothing may couple one screen to another. Self-containment is
// asserted on the source itself.
import fs from "node:fs";
import path from "node:path";

it("estate page modules never import each other", () => {
  const dir = path.join(process.cwd(), "app", "apps", "_pages");
  for (const file of fs.readdirSync(dir)) {
    if (!file.endsWith(".tsx")) continue;
    const source = fs.readFileSync(path.join(dir, file), "utf8");
    const siblingImport = /from\s+"(\.\/|@\/app\/apps\/_pages\/)/.test(source);
    expect(siblingImport, `${file} imports a sibling page`).toBe(false);
  }
});
