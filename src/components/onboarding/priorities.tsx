"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { ArrowRight, Loader2 } from "lucide-react";
import { clsx } from "clsx";
import { DIMENSION_LIST, IMPORTANCE_LABEL, IMPORTANCE_LEVELS, phraseFor, WORK_ARRANGEMENT_LABEL, type DimensionKey, type Importance, type WorkArrangement } from "@/lib/matching/dimensions";
import { Button } from "@/components/ui";
import { FormError } from "@/components/forms/submit";
import type { FormState } from "@/lib/form";

/**
 * Importance weighting UI, shared by candidates ("What matters most") and
 * employers ("Priority weighting"). The labels explain how weights affect matching.
 */
export function ImportanceEditor({
  values,
  initial,
  extra,
  onSave,
  next,
  perspective,
  maxEssential = 4,
}: {
  values: Partial<Record<DimensionKey, number | null>>;
  initial: Partial<Record<DimensionKey, Importance | null>>;
  extra?: { label: string; current: string | null; initial: Importance };
  onSave: (payload: { importance: Record<DimensionKey, Importance | null>; extra?: Importance }) => Promise<FormState>;
  next: string;
  perspective: "candidate" | "employer";
  maxEssential?: number;
}) {
  const router = useRouter();
  const [imp, setImp] = useState<Record<string, Importance | null>>(() => Object.fromEntries(DIMENSION_LIST.map((d) => [d.key, initial[d.key] ?? (typeof values[d.key] === "number" ? "flexible" : null)])));
  const [extraImp, setExtraImp] = useState<Importance>(extra?.initial ?? "flexible");
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  const essentials = Object.values(imp).filter((v) => v === "essential").length;

  const save = () =>
    start(async () => {
      const res = await onSave({ importance: imp as Record<DimensionKey, Importance | null>, extra: extraImp });
      if (res.error) setError(res.error);
      else router.push(next);
    });

  return (
    <div className="flex flex-col gap-3">
      <p className="mb-2 text-[13.5px] text-ink-muted">
        Essential dimensions weigh three times as much as flexible ones, and large differences on them are flagged in every match.{" "}
        <span className={clsx("font-medium", essentials > maxEssential ? "text-rose-ink" : "text-navy")}>{essentials} of max. {maxEssential} essentials chosen.</span>
      </p>
      {DIMENSION_LIST.map((d) => {
        const v = values[d.key];
        return (
          <fieldset key={d.key} className="kv-card flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:gap-6">
            <div className="flex-1">
              <legend className="font-semibold">{d.label}</legend>
              <p className="text-[13px] text-ink-muted">
                {typeof v === "number" ? (perspective === "candidate" ? `You prefer ${phraseFor(d.key, v)}.` : `Your workplace leans towards ${phraseFor(d.key, v)}.`) : "No preference given. You can still say how much it matters."}
              </p>
            </div>
            <ImportancePicker name={`imp-${d.key}`} value={imp[d.key]} onChange={(x) => setImp((s) => ({ ...s, [d.key]: x }))} />
          </fieldset>
        );
      })}
      {extra && (
        <fieldset className="kv-card flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:gap-6">
          <div className="flex-1">
            <legend className="font-semibold">{extra.label}</legend>
            <p className="text-[13px] text-ink-muted">{extra.current ? `You prefer ${WORK_ARRANGEMENT_LABEL[extra.current as WorkArrangement]?.toLowerCase()} work.` : ""}</p>
          </div>
          <ImportancePicker name="imp-extra" value={extraImp} onChange={(x) => setExtraImp(x ?? "flexible")} />
        </fieldset>
      )}
      <FormError error={error} />
      <div className="mt-4 flex justify-end border-t border-line pt-6">
        <Button size="lg" onClick={save} disabled={pending || essentials > maxEssential}>
          {pending && <Loader2 className="size-4 animate-spin" aria-hidden />} Save and continue <ArrowRight className="size-4" aria-hidden />
        </Button>
      </div>
    </div>
  );
}

export function ImportancePicker({ name, value, onChange }: { name: string; value: Importance | null | undefined; onChange: (v: Importance | null) => void }) {
  return (
    <div role="radiogroup" aria-label="Importance" className="grid grid-cols-4 gap-1 rounded-[10px] bg-ivory p-1 ring-1 ring-line sm:w-[400px]">
      {IMPORTANCE_LEVELS.map((lvl) => {
        const on = value === lvl;
        return (
          <label key={lvl} className={clsx("cursor-pointer rounded-[7px] px-2 py-1.5 text-center text-[12px] font-medium leading-tight transition-all has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-blue", on ? (lvl === "essential" ? "bg-blue text-white shadow-card" : "bg-white text-navy shadow-card ring-1 ring-line") : "text-ink-muted hover:text-navy")}>
            <input type="radio" name={name} className="sr-only" checked={on} onChange={() => onChange(lvl)} />
            {lvl === "none" ? "Not important" : IMPORTANCE_LABEL[lvl]}
          </label>
        );
      })}
    </div>
  );
}
