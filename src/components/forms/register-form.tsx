"use client";
import { useActionState, useState } from "react";
import { Briefcase, Compass } from "lucide-react";
import { clsx } from "clsx";
import { registerAction } from "@/app/actions/auth";
import { Field, Input } from "@/components/ui";
import { FormError, SubmitButton } from "./submit";
import { m } from "@/lib/i18n";

export function RegisterForm({ initialRole }: { initialRole?: "candidate" | "employer" }) {
  const [state, action] = useActionState(registerAction, {});
  const [role, setRole] = useState<"candidate" | "employer" | undefined>(initialRole);
  const fe = state.fieldErrors ?? {};
  const options = [
    { value: "candidate" as const, label: m.auth.roleCandidate, hint: m.auth.roleCandidateHint, Icon: Compass },
    { value: "employer" as const, label: m.auth.roleEmployer, hint: m.auth.roleEmployerHint, Icon: Briefcase },
  ];
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <FormError error={state.error} />
      <fieldset>
        <legend className="mb-2 text-[13.5px] font-medium">{m.auth.roleQuestion}</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {options.map(({ value, label, hint, Icon }) => (
            <label
              key={value}
              className={clsx(
                "relative flex cursor-pointer flex-col gap-1 rounded-[12px] border bg-white p-3.5 transition-all has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-blue/15",
                role === value ? "border-blue shadow-[0_0_0_1px_var(--color-blue)]" : "border-line-strong hover:border-navy/25",
              )}
            >
              <input type="radio" name="role" value={value} checked={role === value} onChange={() => setRole(value)} className="sr-only" />
              <Icon className={clsx("size-5", role === value ? "text-blue" : "text-ink-muted")} aria-hidden />
              <span className="text-[14px] font-semibold">{label}</span>
              <span className="text-[12.5px] leading-snug text-ink-muted">{hint}</span>
            </label>
          ))}
        </div>
        {fe.role && <p className="mt-1.5 text-[12.5px] font-medium text-rose-ink" role="alert">{fe.role}</p>}
      </fieldset>
      <Field label={m.auth.fullName} htmlFor="fullName" error={fe.fullName}>
        <Input id="fullName" name="fullName" autoComplete="name" required aria-invalid={!!fe.fullName} />
      </Field>
      {role === "employer" && (
        <Field label={m.auth.companyName} htmlFor="companyName" error={fe.companyName} className="animate-fade-up">
          <Input id="companyName" name="companyName" autoComplete="organization" aria-invalid={!!fe.companyName} />
        </Field>
      )}
      <Field label={m.auth.email} htmlFor="email" error={fe.email}>
        <Input id="email" name="email" type="email" autoComplete="email" required aria-invalid={!!fe.email} />
      </Field>
      <Field label={m.auth.password} htmlFor="password" error={fe.password} hint={m.auth.passwordHint}>
        <Input id="password" name="password" type="password" autoComplete="new-password" required minLength={10} aria-invalid={!!fe.password} />
      </Field>
      <label className="flex items-start gap-2.5 text-[13px] leading-snug text-ink-muted">
        <input type="checkbox" name="consent" className="mt-0.5 size-4 accent-[#5368D8]" aria-invalid={!!fe.consent} />
        <span>{m.auth.consent}</span>
      </label>
      {fe.consent && <p className="-mt-2 text-[12.5px] font-medium text-rose-ink" role="alert">{fe.consent}</p>}
      <SubmitButton size="lg" pendingLabel="Creating account…">{m.auth.submitRegister}</SubmitButton>
    </form>
  );
}
