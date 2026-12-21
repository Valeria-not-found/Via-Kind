"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { ArrowRight, Loader2 } from "lucide-react";
import { basicsSchema } from "@/lib/validation";
import { saveBasicsAction } from "@/app/actions/candidate";
import { Button, Field, Input } from "@/components/ui";
import { ChipGroup, Segmented } from "@/components/forms/choice";
import { FormError } from "@/components/forms/submit";
import { EMPLOYMENT_TYPES, EMPLOYMENT_TYPE_LABEL, INDUSTRIES, WORK_ARRANGEMENTS, WORK_ARRANGEMENT_LABEL } from "@/lib/matching/dimensions";

type Values = z.input<typeof basicsSchema>;

export function BasicsForm({ defaults, next }: { defaults: Values; next: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [serverError, setServerError] = useState<string>();
  const { register, control, handleSubmit, formState: { errors }, setError } = useForm<Values, unknown, z.output<typeof basicsSchema>>({ resolver: zodResolver(basicsSchema), defaultValues: defaults });

  const onSubmit = handleSubmit((values) =>
    start(async () => {
      const res = await saveBasicsAction(values);
      if (res.fieldErrors) Object.entries(res.fieldErrors).forEach(([k, v]) => setError(k as keyof Values, { message: v }));
      else if (res.error) setServerError(res.error);
      else router.push(next);
    }),
  );
  const err = (k: keyof Values) => errors[k]?.message as string | undefined;

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-8" noValidate>
      <FormError error={serverError} />
      <section className="grid gap-5 sm:grid-cols-2">
        <Field label="Full name" htmlFor="fullName" error={err("fullName")}><Input id="fullName" autoComplete="name" {...register("fullName")} aria-invalid={!!errors.fullName} /></Field>
        <Field label="Location" htmlFor="location" error={err("location")} hint="City and country is enough."><Input id="location" placeholder="e.g. Berlin, Germany" autoComplete="address-level2" {...register("location")} aria-invalid={!!errors.location} /></Field>
        <Field label="Headline" htmlFor="headline" optional error={err("headline")} hint="A short line about what you do or want to do." className="sm:col-span-2"><Input id="headline" placeholder="e.g. Junior data analyst · public health" {...register("headline")} /></Field>
        <Field label="Contact email" htmlFor="contactEmail" error={err("contactEmail")} hint="Only shared if you choose to share contact details."><Input id="contactEmail" type="email" autoComplete="email" {...register("contactEmail")} aria-invalid={!!errors.contactEmail} /></Field>
        <Field label="Phone" htmlFor="phone" optional error={err("phone")}><Input id="phone" type="tel" autoComplete="tel" {...register("phone")} /></Field>
        <Field label="Availability" htmlFor="availability" optional hint="e.g. Available now, or three months' notice." className="sm:col-span-2"><Input id="availability" {...register("availability")} /></Field>
      </section>

      <Controller control={control} name="workArrangement" render={({ field }) => (
        <div>
          <Segmented legend="Preferred working arrangement" name="workArrangement" value={field.value} onChange={field.onChange} options={WORK_ARRANGEMENTS.map((w) => ({ value: w, label: WORK_ARRANGEMENT_LABEL[w] }))} hint="You can say how important this is to you later." />
          {err("workArrangement") && <p className="mt-1.5 text-[12.5px] font-medium text-rose-ink" role="alert">{err("workArrangement")}</p>}
        </div>
      )} />

      <Controller control={control} name="employmentTypes" render={({ field }) => (
        <ChipGroup legend="Employment types you're open to" options={EMPLOYMENT_TYPES.map((t) => ({ value: t, label: EMPLOYMENT_TYPE_LABEL[t] }))} value={field.value ?? []} onChange={field.onChange} error={err("employmentTypes")} />
      )} />

      <Controller control={control} name="industries" render={({ field }) => (
        <ChipGroup legend="Industries that interest you" hint="Choose up to eight. This shapes your discovery feed." options={INDUSTRIES.map((i) => ({ value: i, label: i }))} value={field.value ?? []} onChange={field.onChange} max={8} />
      )} />

      <p className="text-[12.5px] text-ink-muted">We don&apos;t ask for your age, gender, photo, nationality or other personal characteristics. They&apos;re not used in matching.</p>

      <div className="flex justify-end border-t border-line pt-6">
        <Button type="submit" size="lg" disabled={pending}>
          {pending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null} Continue <ArrowRight className="size-4" aria-hidden />
        </Button>
      </div>
    </form>
  );
}
