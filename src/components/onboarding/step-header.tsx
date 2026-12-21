export function StepHeader({ n, total, title, intro }: { n: number; total: number; title: string; intro: string }) {
  return (
    <header className="mb-9 animate-fade-up">
      <p className="kv-eyebrow">Step {n} of {total}</p>
      <h1 className="mt-2 font-display text-[30px] font-bold leading-tight sm:text-[34px]">{title}</h1>
      <p className="mt-3 max-w-2xl text-[15.5px] leading-relaxed text-ink-muted">{intro}</p>
    </header>
  );
}
