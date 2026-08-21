// Scaffold placeholder. The product routes (`/queue`, `/case/[id]`, `/audit`,
// and the `/` redirect defined in contracts/CONTRACT.md) belong to the S2
// lanes; S1 ships only the frozen seams they build against. This page exists
// so the development server answers `/` with HTTP 200.

export default function Page() {
  return (
    <main className="p-[var(--space-300)]">
      <h1>Meridian</h1>
      <p className="label-text mt-[var(--space-100)]">
        Scaffold ready. Product routes land with the feature lanes.
      </p>
    </main>
  );
}
