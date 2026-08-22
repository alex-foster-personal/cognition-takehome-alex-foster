import fs from "node:fs";
import path from "node:path";
import type { Metadata } from "next";
import Link from "next/link";

// Help & documentation.
//
// A help menu that opens the actual frozen contract is a flex rather than
// filler, so this route serves the repo's own markdown instead of linking to
// paths a reviewer would have to go and find in a checkout. Rendered as
// preformatted text on purpose: a markdown renderer is a dependency and a
// styling surface, and neither buys anything here.
//
// Path safety: the query parameter indexes a fixed allowlist and is never
// joined into a path. There is no traversal to defend against because there
// is no caller-supplied path.

export const metadata: Metadata = { title: "Documentation - Meridian" };

interface DocEntry {
  file: string;
  label: string;
  note: string;
}

// Every entry names a file that exists in THIS repository - the list is the
// shape of the reference build's, but the membership was verified against the
// working tree rather than copied.
const DOCS: DocEntry[] = [
  {
    file: "contracts/CONTRACT.md",
    label: "Frozen app contract",
    note: "The route map, the server-action signatures and the acceptance criteria the oracle suite tests against.",
  },
  {
    file: "contracts/ui.contract.md",
    label: "Frozen UI contract",
    note: "The shared component seams - grid, badge, modal, tokens - every lane builds against.",
  },
  {
    file: "contracts/external-systems.contract.md",
    label: "Frozen estate contract",
    note: "The ten upstream Meridian systems, their API house style, and the honest not-plumbed list this app renders.",
  },
  {
    file: "docs/DECISIONS.md",
    label: "Key decisions",
    note: "What was chosen, what was cut, and why. The cut list is the half that matters.",
  },
  {
    file: "README.md",
    label: "README",
    note: "How to run it, what it is, and what it deliberately is not.",
  },
  {
    file: "docs/design-brief.md",
    label: "Design brief",
    note: "The bank-grade internal-tool conventions the token set and the shell are patterned on.",
  },
  {
    file: "seed/ODDITIES.md",
    label: "Seed oddities",
    note: "The adversarial data deliberately planted in the 1,200-case seed, and what each one is there to break.",
  },
  {
    file: "specs/adversarial-review-r1.md",
    label: "Adversarial review, round 1",
    note: "The review that produced this shell, including everything it decided NOT to build.",
  },
  {
    file: "specs/hardening-rounds.md",
    label: "Hardening rounds",
    note: "The numbered hardening passes run against the build, with what each round changed.",
  },
  {
    file: "playbooks/session-prompts/README.md",
    label: "Rebuild playbooks",
    note: "The session prompts this application was built from - the claim the whole exercise is testing.",
  },
];

function readDoc(
  file: string,
): { ok: true; body: string } | { ok: false; reason: string } {
  const entry = DOCS.find((doc) => doc.file === file);
  if (!entry)
    return { ok: false, reason: `"${file}" is not a documented file.` };
  // turbopackIgnore stops the build tracing the ENTIRE project into the
  // standalone output just because this reads a file at request time. Files
  // absent from a deployment render the honest "Unavailable" state below.
  const absolute = path.join(
    /* turbopackIgnore: true */ process.cwd(),
    entry.file,
  );
  if (!fs.existsSync(absolute)) {
    return {
      ok: false,
      reason: `${entry.file} is not present in this deployment. The standalone container copies the application, not the repository.`,
    };
  }
  return { ok: true, body: fs.readFileSync(absolute, "utf8") };
}

export default async function DocsPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const params = await searchParams;
  const requested = typeof params.file === "string" ? params.file : "";
  const selected = DOCS.find((doc) => doc.file === requested) ?? null;
  const content = selected ? readDoc(selected.file) : null;

  return (
    <div className="mx-auto max-w-[1180px] px-6 py-4">
      <header className="mb-[var(--space-200)]">
        <p className="notation text-content-secondary">HELP</p>
        <h1 className="mt-[var(--space-50)]">Documentation</h1>
        <p className="label-text mt-[var(--space-100)] max-w-2xl font-normal">
          The files this build was written against, served from the running
          application rather than described. Nothing below is generated for the
          demo.
        </p>
      </header>

      <div className="grid grid-cols-1 gap-[var(--space-100)] lg:grid-cols-[20rem_minmax(0,1fr)]">
        <nav
          aria-label="Documents"
          className="border border-separator-secondary bg-surface-primary"
        >
          <ul>
            {DOCS.map((doc) => {
              const active = selected?.file === doc.file;
              return (
                <li key={doc.file}>
                  <Link
                    href={`/docs?file=${encodeURIComponent(doc.file)}`}
                    aria-current={active ? "page" : undefined}
                    className={`block border-b border-separator-tertiary border-l-2 px-[var(--space-150)] py-[var(--space-100)] text-content-primary no-underline transition-colors ${
                      active
                        ? "border-l-accent-500 bg-selectable-selected"
                        : "border-l-transparent hover:bg-selectable-hover"
                    }`}
                  >
                    <span className="block font-semibold">{doc.label}</span>
                    <span className="mt-[var(--space-25)] block font-mono text-[11px] text-content-accent">
                      {doc.file}
                    </span>
                    <span className="label-text mt-[var(--space-50)] block font-normal">
                      {doc.note}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <section className="min-w-0 border border-separator-secondary bg-surface-primary">
          {selected === null ? (
            <p className="label-text px-[var(--space-200)] py-[var(--space-400)] text-center font-normal">
              Select a document.
            </p>
          ) : content?.ok ? (
            <>
              <div className="flex flex-wrap items-baseline justify-between gap-[var(--space-200)] border-b border-separator-secondary px-[var(--space-200)] py-[var(--space-100)]">
                <h2 className="text-[14px]">{selected.label}</h2>
                <span className="font-mono text-[11px] text-content-secondary">
                  {selected.file}
                </span>
              </div>
              <div className="max-h-[70vh] overflow-auto px-[var(--space-200)] py-[var(--space-150)]">
                <pre className="whitespace-pre-wrap break-words font-mono text-[11px] leading-[1.5]">
                  {content.body}
                </pre>
              </div>
            </>
          ) : (
            <div className="px-[var(--space-200)] py-[var(--space-300)]">
              <p className="notation text-negative-text">UNAVAILABLE</p>
              <p className="mt-[var(--space-50)] max-w-2xl">
                {content?.reason}
              </p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
