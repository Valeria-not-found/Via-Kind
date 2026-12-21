"use client";
import { useActionState } from "react";
import { deleteDataAction } from "@/app/actions/candidate-app";
import { Input } from "@/components/ui";
import { FormError, FormSuccess, SubmitButton } from "@/components/forms/submit";

export function DeletePartForm({ scope, label, description }: { scope: "checkins" | "interview"; label: string; description: string }) {
  const [state, action] = useActionState(deleteDataAction, {});
  return (
    <form action={action} className="flex flex-col gap-2 rounded-[12px] border border-line p-4 sm:flex-row sm:items-center">
      <input type="hidden" name="scope" value={scope} />
      <div className="flex-1">
        <p className="text-[14px] font-medium">{label}</p>
        <p className="text-[12.5px] text-ink-muted">{description}</p>
        <FormError error={state.error} /><FormSuccess message={state.message} />
      </div>
      <SubmitButton variant="secondary" size="sm">Delete</SubmitButton>
    </form>
  );
}

export function DeleteAccountForm() {
  const [state, action] = useActionState(deleteDataAction, {});
  return (
    <form action={action} className="flex flex-col gap-3 rounded-[12px] border border-rose-ink/20 bg-rose-soft/40 p-4">
      <input type="hidden" name="scope" value="account" />
      <p className="text-[14px] font-medium">Delete your account</p>
      <p className="text-[12.5px] text-ink-muted">Withdraws open applications, removes your profile, answers, check-ins and messages you sent, and signs you out. This can&apos;t be undone.</p>
      <label htmlFor="confirm-delete" className="text-[12.5px] font-medium">Type DELETE to confirm</label>
      <Input id="confirm-delete" name="confirm" autoComplete="off" className="max-w-[200px]" aria-invalid={!!state.fieldErrors?.confirm} />
      {state.fieldErrors?.confirm && <p className="text-[12.5px] text-rose-ink">{state.fieldErrors.confirm}</p>}
      <FormError error={state.error} />
      <SubmitButton variant="danger" size="sm" className="w-fit">Delete my account</SubmitButton>
    </form>
  );
}
