"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Check } from "lucide-react";
import { clsx } from "clsx";

export function Stepper({ steps, base, reached }: { steps: readonly { n: number; slug: string; short: string }[]; base: string; reached: number }) {
  const path = usePathname();
  const current = steps.find((s) => path.endsWith(`/${s.slug}`))?.n ?? 1;
  const pct = ((current - 1) / (steps.length - 1)) * 100;
  return (
    <nav aria-label="Onboarding progress" className="w-full">
      <p className="mb-2 text-[12.5px] text-ink-muted sm:hidden">
        Step {current} of {steps.length} · <span className="font-semibold text-navy">{steps[current - 1]?.short}</span>
      </p>
      <div className="relative h-1 rounded-full bg-line sm:hidden" role="progressbar" aria-valuenow={current} aria-valuemin={1} aria-valuemax={steps.length} aria-label="Progress">
        <div className="h-full rounded-full bg-blue transition-[width] duration-500" style={{ width: `${Math.max(6, pct)}%` }} />
      </div>
      <ol className="hidden items-center gap-2 sm:flex">
        {steps.map((s, i) => {
          const done = s.n < current || s.n < reached;
          const active = s.n === current;
          const canVisit = s.n <= reached || s.n <= current;
          const inner = (
            <span className={clsx("flex items-center gap-2 whitespace-nowrap rounded-full px-2.5 py-1 text-[12.5px] font-medium transition-colors", active ? "bg-navy text-ivory" : done ? "text-navy hover:bg-navy/5" : "text-ink-soft")}>
              <span className={clsx("flex size-5 items-center justify-center rounded-full text-[11px]", active ? "bg-blue text-white" : done ? "bg-sage text-sage-ink" : "bg-line text-ink-muted")}>
                {done && !active ? <Check className="size-3" aria-hidden /> : s.n}
              </span>
              <span className={active ? "" : "hidden xl:inline"}>{s.short}</span>
            </span>
          );
          return (
            <li key={s.slug} className="flex items-center gap-2">
              {canVisit && !active ? <Link href={`${base}/${s.slug}`}>{inner}</Link> : <span aria-current={active ? "step" : undefined}>{inner}</span>}
              {i < steps.length - 1 && <span className="h-px w-3 bg-line-strong xl:w-5" aria-hidden />}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
