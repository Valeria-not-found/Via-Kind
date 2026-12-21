"use client";
import { useActionState } from "react";
import Link from "next/link";
import { loginAction } from "@/app/actions/auth";
import { Field, Input } from "@/components/ui";
import { FormError, SubmitButton } from "./submit";
import { m } from "@/lib/i18n";

export function LoginForm({ next }: { next?: string }) {
  const [state, action] = useActionState(loginAction, {});
  const fe = state.fieldErrors ?? {};
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <input type="hidden" name="next" value={next ?? ""} />
      <FormError error={state.error} />
      <Field label={m.auth.email} htmlFor="email" error={fe.email}>
        <Input id="email" name="email" type="email" autoComplete="email" required aria-invalid={!!fe.email} aria-describedby={fe.email ? "email-error" : undefined} />
      </Field>
      <Field label={m.auth.password} htmlFor="password" error={fe.password}>
        <Input id="password" name="password" type="password" autoComplete="current-password" required aria-invalid={!!fe.password} />
      </Field>
      <div className="flex justify-end -mt-1">
        <Link href="/forgot-password" className="kv-link text-[13px]">{m.auth.forgot}</Link>
      </div>
      <SubmitButton size="lg" pendingLabel="Signing in…">{m.auth.submitLogin}</SubmitButton>
    </form>
  );
}
