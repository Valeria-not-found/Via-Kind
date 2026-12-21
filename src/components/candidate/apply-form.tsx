"use client";
import { useActionState, useState } from "react";
import { ShieldCheck } from "lucide-react";
import { applyAction } from "@/app/actions/candidate-app";
import { Field, Textarea } from "@/components/ui";
import { FormError, SubmitButton } from "@/components/forms/submit";
import { SECTION_HELP, SECTION_LABEL, type ProfileSection } from "@/content/sections";

export function ApplyForm({ jobId, companyName, sections, defaults, empty }: { jobId: string; companyName: string; sections: ProfileSection[]; defaults: ProfileSection[]; empty: ProfileSection[] }) {
  const [state, action] = useActionState(applyAction, {});
  const [chosen, setChosen] = useState<Set<ProfileSection>>(new Set(defaults));
  const toggle = (s: ProfileSection) => setChosen((c) => { const n = new Set(c); if (n.has(s)) n.delete(s); else n.add(s); return n; });
  return (
    <form action={action} className="flex flex-col gap-6">
      <input type="hidden" name="jobId" value={jobId} />
      <fieldset className="kv-card p-5 sm:p-6">
        <legend className="sr-only">Information to share</legend>
        <h2 className="font-display text-[17px] font-bold">What {companyName} will see</h2>
        <p className="mt-1 text-[13.5px] text-ink-muted">Choose exactly what to share with this application. You can withdraw at any time, which removes their access.</p>
        <ul className="mt-4 flex flex-col divide-y divide-line">
          {sections.map((s) => (
            <li key={s}>
              <label className="flex cursor-pointer items-start gap-3 py-3">
                <input type="checkbox" name="sections" value={s} checked={chosen.has(s)} onChange={() => toggle(s)} className="mt-1 size-4 accent-[#5368D8]" />
                <span className="flex-1">
                  <span className="block text-[14.5px] font-medium">{SECTION_LABEL[s]}{empty.includes(s) && <span className="ml-2 text-[12px] font-normal text-ink-soft">(empty)</span>}</span>
                  <span className="text-[12.5px] text-ink-muted">{SECTION_HELP[s]}</span>
                </span>
              </label>
            </li>
          ))}
        </ul>
      </fieldset>
      <Field label={`A note to ${companyName}`} htmlFor="note" optional hint="Why this role? Anything they should know?">
        <Textarea id="note" name="note" rows={4} maxLength={1500} />
      </Field>
      <div className="rounded-[14px] bg-lavender/60 p-4 ring-1 ring-navy/5">
        <label className="flex cursor-pointer items-start gap-3 text-[14px]">
          <input type="checkbox" name="consent" className="mt-1 size-4 accent-[#5368D8]" required />
          <span>
            I agree to share the {chosen.size} selected {chosen.size === 1 ? "section" : "sections"} with {companyName} for this application.
            <span className="mt-1 flex items-center gap-1.5 text-[12.5px] text-ink-muted"><ShieldCheck className="size-3.5" aria-hidden /> Your individual questionnaire answers and any private check-ins are never shared. KINDVA doesn&apos;t make hiring decisions.</span>
          </span>
        </label>
      </div>
      <FormError error={state.error} />
      <div className="flex justify-end"><SubmitButton size="lg" disabled={chosen.size === 0}>Submit application</SubmitButton></div>
    </form>
  );
}
