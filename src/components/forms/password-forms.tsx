"use client";
import { useActionState } from "react";
import Link from "next/link";
import { forgotPasswordAction, resetPasswordAction } from "@/app/actions/auth";
import { Field, Input } from "@/components/ui";
import { FormError, FormSuccess, SubmitButton } from "./submit";
import { m } from "@/lib/i18n";

export function ForgotForm() {
  const [state, action] = useActionState(forgotPasswordAction, {});
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <FormError error={state.error} />
      <FormSuccess message={state.message} />
      {state.ok && (
        <p className="text-[13px] text-ink-muted">
          No email provider is connected in this prototype. Open the <Link className="kv-link" href="/dev/outbox">simulated outbox</Link> to see the message.
        </p>
      )}
      <Field label={m.auth.email} htmlFor="email" error={state.fieldErrors?.email}>
        <Input id="email" name="email" type="email" autoComplete="email" required />
      </Field>
      <SubmitButton size="lg">Send reset link</SubmitButton>
    </form>
  );
}

export function ResetForm({ token }: { token: string }) {
  const [state, action] = useActionState(resetPasswordAction, {});
  if (state.ok)
    return (
      <div className="flex flex-col gap-4">
        <FormSuccess message={state.message} />
        <Link href="/login" className="kv-link">{m.nav.signIn}</Link>
      </div>
    );
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <input type="hidden" name="token" value={token} />
      <FormError error={state.error} />
      <Field label="New password" htmlFor="password" error={state.fieldErrors?.password} hint={m.auth.passwordHint}>
        <Input id="password" name="password" type="password" autoComplete="new-password" required />
      </Field>
      <SubmitButton size="lg">Update password</SubmitButton>
    </form>
  );
}
