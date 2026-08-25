// tests/mock-apps.test.ts
// Estate parity: every application the sidebar claims exists has a mocked
// first screen, and every mocked screen belongs to a real sidebar entry.
// A sidebar row that 404s - or a page no navigation reaches - is exactly the
// kind of rot this file exists to catch.

import { describe, expect, it } from "vitest";
import { MOCK_APP_PAGES } from "@/app/apps/[slug]/mock-data";
import { ESTATE_APP_COUNT, NAV_ENTRIES } from "@/components/shell/nav-data";

const entries = NAV_ENTRIES;
const mockedSlugs = Object.keys(MOCK_APP_PAGES);

describe("mocked estate app pages", () => {
  it("covers every non-live estate entry, and nothing else", () => {
    const nonLive = entries.filter((entry) => entry.status !== "live");
    expect(mockedSlugs.sort()).toEqual(nonLive.map((entry) => entry.id).sort());
    expect(nonLive.length).toBe(ESTATE_APP_COUNT - 1);
  });

  it("titles the page as the sidebar names the app", () => {
    for (const [slug, page] of Object.entries(MOCK_APP_PAGES)) {
      const entry = entries.find((candidate) => candidate.id === slug);
      expect(page.title, slug).toBe(entry?.label);
    }
  });

  it("every config renders a full first screen: KPIs and a populated table", () => {
    for (const [slug, page] of Object.entries(MOCK_APP_PAGES)) {
      expect(page.kpis.length, `${slug} KPIs`).toBeGreaterThanOrEqual(3);
      expect(page.rows.length, `${slug} rows`).toBeGreaterThanOrEqual(3);
      for (const row of page.rows) {
        expect(row.length, `${slug} row width`).toBe(page.columns.length);
      }
    }
  });
});
