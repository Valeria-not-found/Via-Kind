/** Calm loading placeholder shown while server components stream in. */
export function PageSkeleton() {
  return (
    <div className="animate-pulse" role="status" aria-label="Loading">
      <div className="h-8 w-56 rounded-full bg-line" />
      <div className="mt-3 h-4 w-80 max-w-full rounded-full bg-line/70" />
      <div className="mt-8 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {[0, 1, 2].map((i) => <div key={i} className="h-44 rounded-[18px] bg-white ring-1 ring-line" />)}
      </div>
      <span className="sr-only">Loading…</span>
    </div>
  );
}
