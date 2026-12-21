"use client";
import { useActionState, useEffect, useRef } from "react";
import { Plus } from "lucide-react";
import { addPersonalGoalAction } from "@/app/actions/candidate-app";
import { Input } from "@/components/ui";
import { FormError, SubmitButton } from "@/components/forms/submit";

export function AddGoalForm() {
  const [state, action] = useActionState(addPersonalGoalAction, {});
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.ok) ref.current?.reset();
  }, [state]);
  return (
    <form ref={ref} action={action} className="flex flex-col gap-2">
      <div className="flex gap-2">
        <label htmlFor="goal-title" className="sr-only">New goal</label>
        <Input id="goal-title" name="title" placeholder="Add a goal, e.g. Present at a team meeting" maxLength={140} />
        <SubmitButton variant="secondary"><Plus className="size-4" aria-hidden /> Add</SubmitButton>
      </div>
      {state.fieldErrors?.title && <p className="text-[12.5px] text-rose-ink">{state.fieldErrors.title}</p>}
      <FormError error={state.error} />
    </form>
  );
}
