"use client";
import { useActionState } from "react";
import { changePasswordAction } from "@/app/actions/auth";
import { Field, Input } from "@/components/ui";
import { FormError, FormSuccess, SubmitButton } from "@/components/forms/submit";

export function ChangePasswordForm() {
  const [state, action] = useActionState(changePasswordAction, {});
  const fe = state.fieldErrors ?? {};
  return (
    <form action={action} className="grid gap-4 sm:max-w-md">
      <Field label="Current password" htmlFor="current" error={fe.current}><Input id="current" name="current" type="password" autoComplete="current-password" /></Field>
      <Field label="New password" htmlFor="new-password" hint="At least 10 characters." error={fe.password}><Input id="new-password" name="password" type="password" autoComplete="new-password" /></Field>
      <div className="flex items-center gap-3"><SubmitButton variant="secondary">Update password</SubmitButton><FormError error={state.error} /><FormSuccess message={state.message} /></div>
    </form>
  );
}
