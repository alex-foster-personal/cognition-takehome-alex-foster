// app/apps/[slug]/page.tsx
// Chrome for the twelve mocked estate first screens (app/apps/_pages/). Each
// body was designed and built per-app - distinct layout, distinct hero - by
// its own agent pair (researcher, then builder) against the same house
// tokens. This file renders what is common and honest about all of them:
// the status chip, a permanent MOCKUP badge (visible in both explainer
// states, like ENV: DEMO), the title, and the toggleable what-this-app-
// would-be section sourced from the sidebar's estate registry.

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  NAV_ENTRIES,
  NAV_STATUS_LABEL,
} from "@/components/shell/nav-data";
import { MOCK_APP_PAGES } from "@/app/apps/_pages";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const page = MOCK_APP_PAGES[slug];
  return { title: page ? `${page.meta.title} - Meridian` : "Meridian" };
}

export default async function MockAppPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const page = MOCK_APP_PAGES[slug];
  const entry = NAV_ENTRIES.find((candidate) => candidate.id === slug);
  if (!page || !entry || entry.status === "live") notFound();
  const { Body } = page;

  return (
    <div className="mx-auto w-full max-w-[1280px] p-[var(--space-200)]">
      <header className="mb-[var(--space-150)]">
        <div className="flex items-center gap-[var(--space-100)]">
          <p className="notation text-content-secondary">
            {NAV_STATUS_LABEL[entry.status]}
          </p>
          <span
            title="Static illustration of this application's first screen. Nothing on this page is wired: no database, no actions, no live data."
            className="notation border border-warning-base bg-warning-tint px-[var(--space-50)] py-[var(--space-25)] text-warning-text"
          >
            MOCKUP
          </span>
        </div>
        <h1 className="mt-[var(--space-50)]">{page.meta.title}</h1>
        <p className="label-text mt-[var(--space-75)] max-w-2xl font-normal">
          {page.meta.subtitle}
        </p>
      </header>

      <Body />

      {entry.modal ? (
        <section
          className="mt-[var(--space-200)] border border-separator-secondary border-l-2 border-l-info-base bg-info-tint p-[var(--space-200)]"
          data-demo-note=""
        >
          <p className="notation text-info-text">WHAT THIS APP WOULD BE</p>
          <p className="mt-[var(--space-50)] max-w-3xl">{entry.modal.whatItIs}</p>
          {entry.modal.wouldCall ? (
            <p className="mt-[var(--space-100)] flex flex-wrap items-baseline gap-[var(--space-50)]">
              <span className="notation text-content-secondary">
                Would call
              </span>
              {entry.modal.wouldCall.map((system) => (
                <span
                  key={system}
                  className="notation border border-separator-secondary bg-surface-primary px-[var(--space-50)]"
                >
                  {system}
                </span>
              ))}
            </p>
          ) : null}
          {entry.modal.migration ? (
            <p className="label-text mt-[var(--space-100)] max-w-3xl font-normal">
              {entry.modal.migration}
            </p>
          ) : null}
          {entry.modal.build ? (
            <p className="label-text mt-[var(--space-100)] max-w-3xl font-normal">
              {entry.modal.build}
            </p>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}
