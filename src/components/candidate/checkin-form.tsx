"use client";
import Link from "next/link";
import { useActionState, useState } from "react";
import { Lock } from "lucide-react";
import { clsx } from "clsx";
import { saveCheckinAction } from "@/app/actions/candidate-app";
import { Field, Input, Textarea } from "@/components/ui";
import { FormError, SubmitButton } from "@/components/forms/submit";
import { CHECKIN_QUESTIONS } from "@/content/checkin";

export function CheckinForm({ initial, companyName }: { initial: Record<string, string | number>; companyName: string | null }) {
  const [state, action] = useActionState(saveCheckinAction, {});
  const [share, setShare] = useState(false);
  const [vals, setVals] = useState<Record<string, string>>(() => Object.fromEntries(Object.entries(initial).map(([k, v]) => [k, String(v)])));
  return (
    <form action={action} className="flex flex-col gap-4">
      <p className="flex items-center gap-2 text-[13px] text-ink-muted"><Lock className="size-3.5" aria-hidden /> Every answer is optional and private to you.</p>
      {CHECKIN_QUESTIONS.map((q, i) => (
        <fieldset key={q.id} className="kv-card p-5">
          <legend className="sr-only">{q.prompt}</legend>
          <p className="text-[12px] font-semibold text-ink-soft">{i + 1} / {CHECKIN_QUESTIONS.length}</p>
          <p className="mt-1 font-display text-[16px] font-semibold">{q.prompt}</p>
          {q.type === "scale" && (
            <div className="mt-3">
              <div className="grid grid-cols-5 gap-2">
                {[1, 2, 3, 4, 5].map((n) => (
                  <label key={n} className={clsx("flex h-11 cursor-pointer items-center justify-center rounded-[10px] border text-[14px] font-semibold has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-blue/15", vals[q.id] === String(n) ? "border-blue bg-blue text-white" : "border-line-strong bg-white hover:border-navy/30")}>
                    <input type="radio" name={q.id} value={n} className="sr-only" checked={vals[q.id] === String(n)} onChange={() => setVals((s) => ({ ...s, [q.id]: String(n) }))} />
                    {n}
                  </label>
                ))}
              </div>
              <div className="mt-1.5 flex justify-between text-[11.5px] text-ink-soft"><span>{q.low}</span><span>{q.high}</span></div>
            </div>
          )}
          {q.type === "choice" && (
            <div className="mt-3 flex flex-wrap gap-2">
              {q.options.map((o) => (
                <label key={o.value} className={clsx("cursor-pointer rounded-full border px-4 py-2 text-[14px] has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-blue/15", vals[q.id] === o.value ? "border-blue bg-blue-soft font-medium" : "border-line-strong bg-white")}>
                  <input type="radio" name={q.id} value={o.value} className="sr-only" checked={vals[q.id] === o.value} onChange={() => setVals((s) => ({ ...s, [q.id]: o.value }))} />
                  {o.label}
                </label>
              ))}
            </div>
          )}
          {q.type === "text" && <Input aria-label={q.prompt} name={q.id} defaultValue={vals[q.id] ?? ""} placeholder={q.placeholder} maxLength={200} className="mt-3" />}
          {q.id === "goalsChanged" && (vals.goalsChanged === "a_little" || vals.goalsChanged === "yes") && (
            <p className="mt-3 text-[13px] text-ink-muted">You can <Link href="/candidate/onboarding/working-style" className="kv-link">update your working-style preferences</Link> after saving.</p>
          )}
        </fieldset>
      ))}
      <Field label="Private note" htmlFor="note" optional hint="Only you can see this. It is never shared.">
        <Textarea id="note" name="note" rows={3} maxLength={2000} defaultValue={String(initial.__note ?? "")} />
      </Field>
      {companyName && (
        <div className="rounded-[14px] bg-lavender/60 p-4 ring-1 ring-navy/5">
          <label className="flex cursor-pointer items-start gap-3 text-[14px]">
            <input type="checkbox" name="share" checked={share} onChange={(e) => setShare(e.target.checked)} className="mt-1 size-4 accent-[#5368D8]" />
            <span>Share a short development note with {companyName}<span className="block text-[12.5px] text-ink-muted">Optional. Only the text you write below is shared, never your answers or private note.</span></span>
          </label>
          {share && (
            <Field label="What would you like to share?" htmlFor="summary" className="mt-3" error={state.fieldErrors?.summary}>
              <Textarea id="summary" name="summary" rows={3} maxLength={600} placeholder="e.g. I'd like more opportunities to lead client workshops." />
            </Field>
          )}
        </div>
      )}
      <FormError error={state.error} />
      <div className="flex justify-end"><SubmitButton size="lg">Save check-in</SubmitButton></div>
    </form>
  );
}
