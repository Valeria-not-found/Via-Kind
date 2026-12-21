"use client";
import { clsx } from "clsx";
import { Check } from "lucide-react";
import type { ReactNode } from "react";

/** Accessible multi-select chips (checkboxes) – never colour alone: selected chips also show a check mark. */
export function ChipGroup<T extends string>({ legend, options, value, onChange, max, hint, error }: { legend: string; options: { value: T; label: string }[]; value: T[]; onChange: (v: T[]) => void; max?: number; hint?: string; error?: string }) {
  return (
    <fieldset>
      <legend className="text-[13.5px] font-medium">{legend}</legend>
      {hint && <p className="mt-0.5 text-[12.5px] text-ink-muted">{hint}</p>}
      <div className="mt-2.5 flex flex-wrap gap-2">
        {options.map((o) => {
          const on = value.includes(o.value);
          const disabled = !on && !!max && value.length >= max;
          return (
            <label key={o.value} className={clsx("inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-[13.5px] transition-all has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-blue/15", on ? "border-blue bg-blue-soft font-medium text-blue" : "border-line-strong bg-white text-navy hover:border-navy/30", disabled && "cursor-not-allowed opacity-40")}>
              <input type="checkbox" className="sr-only" checked={on} disabled={disabled} onChange={() => onChange(on ? value.filter((v) => v !== o.value) : [...value, o.value])} />
              {on && <Check className="size-3.5" aria-hidden />}
              {o.label}
            </label>
          );
        })}
      </div>
      {error && <p className="mt-1.5 text-[12.5px] font-medium text-rose-ink" role="alert">{error}</p>}
    </fieldset>
  );
}

/** Segmented single choice (radio group). */
export function Segmented<T extends string>({ legend, options, value, onChange, name, hint, size = "md" }: { legend: ReactNode; options: { value: T; label: string; description?: string }[]; value: T | null | undefined; onChange: (v: T) => void; name: string; hint?: string; size?: "sm" | "md" }) {
  return (
    <fieldset>
      <legend className="text-[13.5px] font-medium">{legend}</legend>
      {hint && <p className="mt-0.5 text-[12.5px] text-ink-muted">{hint}</p>}
      <div className={clsx("mt-2.5 grid gap-2", options.length === 4 ? "grid-cols-2 sm:grid-cols-4" : options.length === 3 ? "sm:grid-cols-3" : "sm:grid-cols-2")}>
        {options.map((o) => {
          const on = value === o.value;
          return (
            <label key={o.value} className={clsx("relative flex cursor-pointer flex-col rounded-[10px] border bg-white text-left transition-all has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-blue/15", size === "sm" ? "px-3 py-2" : "px-3.5 py-3", on ? "border-blue shadow-[0_0_0_1px_var(--color-blue)]" : "border-line-strong hover:border-navy/25")}>
              <input type="radio" name={name} value={o.value} checked={on} onChange={() => onChange(o.value)} className="sr-only" />
              <span className={clsx("flex items-center gap-1.5 text-[13.5px]", on ? "font-semibold text-navy" : "text-navy-80")}>
                <span className={clsx("flex size-4 shrink-0 items-center justify-center rounded-full border", on ? "border-blue bg-blue" : "border-line-strong")} aria-hidden>
                  {on && <span className="size-1.5 rounded-full bg-white" />}
                </span>
                {o.label}
              </span>
              {o.description && <span className="mt-1 pl-[22px] text-[12px] leading-snug text-ink-muted">{o.description}</span>}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
