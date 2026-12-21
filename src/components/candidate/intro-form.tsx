"use client";
import { useActionState } from "react";
import { saveIntroAction } from "@/app/actions/candidate";
import { Field, Textarea } from "@/components/ui";
import { FormError, FormSuccess, SubmitButton } from "@/components/forms/submit";

export function IntroForm({ intro, summary, careerGoals }: { intro: string; summary: string; careerGoals: string }) {
  const [state, action] = useActionState(saveIntroAction, {});
  return (
    <form action={action} className="grid gap-5">
      <Field label="Introduction" htmlFor="intro" hint="In your own words: who you are professionally and what you're looking for." error={state.fieldErrors?.intro}>
        <Textarea id="intro" name="intro" rows={4} defaultValue={intro} maxLength={1500} />
      </Field>
      <Field label="Profile summary" htmlFor="summary" optional hint="Drafted from your profile and interview. Edit freely: only what you save here is shown, and clearing it removes it." error={state.fieldErrors?.summary}>
        <Textarea id="summary" name="summary" rows={4} defaultValue={summary} maxLength={1200} />
      </Field>
      <Field label="Career goals" htmlFor="careerGoals" optional error={state.fieldErrors?.careerGoals}>
        <Textarea id="careerGoals" name="careerGoals" rows={2} defaultValue={careerGoals} maxLength={600} />
      </Field>
      <div className="flex items-center gap-3"><SubmitButton>Save</SubmitButton><FormError error={state.error} /><FormSuccess message={state.message} /></div>
    </form>
  );
}
