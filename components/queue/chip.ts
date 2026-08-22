// One chip treatment for every queue control. Quick views and facets are the
// same gesture - one click rewrites the URL - so they are the same object, and
// an active facet is a pale accent tint (accent border, selected-tint fill,
// accent text) rather than a tick in native chrome the rest of the page does
// not use.

const BASE =
  "action-text flex h-[var(--size-base)] items-center whitespace-nowrap border px-[var(--space-150)] text-[length:var(--text-label)] no-underline";

const ACTIVE =
  "border-[var(--accent-500)] bg-[var(--selectable-selected)] text-[var(--content-accent)]";

const INACTIVE =
  "border-[var(--separator-secondary)] text-content-secondary hover:bg-selectable-hover hover:text-content-primary";

export function chipClass(active: boolean): string {
  return `${BASE} ${active ? ACTIVE : INACTIVE}`;
}
