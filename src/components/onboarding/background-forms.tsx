"use client";
import { useActionState, useEffect, useRef, useState } from "react";
import { Plus, Upload } from "lucide-react";
import { addEducationAction, addExperienceAction, addLanguageAction, addSkillAction, uploadCvAction } from "@/app/actions/candidate";
import { Button, Field, Input, Select, Textarea } from "@/components/ui";
import { FormError, FormSuccess, SubmitButton } from "@/components/forms/submit";
import { EXPERIENCE_KIND_LABEL } from "@/content/sections";
import type { FormState } from "@/lib/form";

function useResetOnSuccess(state: FormState) {
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.ok) ref.current?.reset();
  }, [state]);
  return ref;
}

function Disclosure({ label, children, defaultOpen }: { label: string; children: (close: () => void) => React.ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(!!defaultOpen);
  if (!open)
    return (
      <Button type="button" variant="secondary" size="sm" onClick={() => setOpen(true)}>
        <Plus className="size-4" aria-hidden /> {label}
      </Button>
    );
  return <div className="rounded-[14px] border border-line bg-ivory/60 p-4 animate-fade-up">{children(() => setOpen(false))}</div>;
}

export function AddEducation({ defaultOpen }: { defaultOpen?: boolean }) {
  const [state, action] = useActionState(addEducationAction, {});
  const ref = useResetOnSuccess(state);
  const fe = state.fieldErrors ?? {};
  return (
    <Disclosure label="Add education" defaultOpen={defaultOpen}>
      {(close) => (
        <form ref={ref} action={action} className="grid gap-4 sm:grid-cols-2" noValidate>
          <Field label="Institution" htmlFor="ed-inst" error={fe.institution} className="sm:col-span-2"><Input id="ed-inst" name="institution" placeholder="School, college or university" /></Field>
          <Field label="Qualification" htmlFor="ed-qual" error={fe.qualification}><Input id="ed-qual" name="qualification" placeholder="e.g. BSc, Abitur, A-levels" /></Field>
          <Field label="Subject" htmlFor="ed-subj" optional><Input id="ed-subj" name="subject" /></Field>
          <Field label="Start" htmlFor="ed-start" optional error={fe.startDate}><Input id="ed-start" name="startDate" type="month" /></Field>
          <Field label="End" htmlFor="ed-end" optional error={fe.endDate} hint="Leave empty if ongoing."><Input id="ed-end" name="endDate" type="month" /></Field>
          <Field label="Additional information" htmlFor="ed-notes" optional className="sm:col-span-2"><Textarea id="ed-notes" name="notes" rows={2} placeholder="Thesis, focus areas, grades if you want to share them" /></Field>
          <div className="flex gap-2 sm:col-span-2">
            <SubmitButton size="sm">Save education</SubmitButton>
            <Button type="button" variant="ghost" size="sm" onClick={close}>Done</Button>
            <FormSuccess message={state.ok ? "Added. Add another or close." : undefined} />
          </div>
        </form>
      )}
    </Disclosure>
  );
}

export function AddExperience({ kinds, label, defaultOpen }: { kinds: (keyof typeof EXPERIENCE_KIND_LABEL)[]; label: string; defaultOpen?: boolean }) {
  const [state, action] = useActionState(addExperienceAction, {});
  const ref = useResetOnSuccess(state);
  const fe = state.fieldErrors ?? {};
  const work = kinds.includes("work");
  return (
    <Disclosure label={label} defaultOpen={defaultOpen}>
      {(close) => (
        <form ref={ref} action={action} className="grid gap-4 sm:grid-cols-2" noValidate>
          <Field label="Type" htmlFor={`ex-kind-${kinds[0]}`}>
            <Select id={`ex-kind-${kinds[0]}`} name="kind" defaultValue={kinds[0]}>
              {kinds.map((k) => <option key={k} value={k}>{EXPERIENCE_KIND_LABEL[k]}</option>)}
            </Select>
          </Field>
          <Field label={work ? "Company or organisation" : "Organisation, event or context"} htmlFor={`ex-org-${kinds[0]}`} error={fe.organisation}><Input id={`ex-org-${kinds[0]}`} name="organisation" /></Field>
          <Field label={work ? "Position" : "Title or role"} htmlFor={`ex-title-${kinds[0]}`} error={fe.title} className="sm:col-span-2"><Input id={`ex-title-${kinds[0]}`} name="title" /></Field>
          <Field label="Start" htmlFor={`ex-start-${kinds[0]}`} optional error={fe.startDate}><Input id={`ex-start-${kinds[0]}`} name="startDate" type="month" /></Field>
          <Field label="End" htmlFor={`ex-end-${kinds[0]}`} optional error={fe.endDate} hint="Leave empty if ongoing."><Input id={`ex-end-${kinds[0]}`} name="endDate" type="month" /></Field>
          <Field label={work ? "Responsibilities" : "What you did"} htmlFor={`ex-desc-${kinds[0]}`} optional className="sm:col-span-2"><Textarea id={`ex-desc-${kinds[0]}`} name="description" rows={2} /></Field>
          <Field label="Achievements" htmlFor={`ex-ach-${kinds[0]}`} optional className="sm:col-span-2" hint="Concrete results help. Numbers are great but not required."><Textarea id={`ex-ach-${kinds[0]}`} name="achievements" rows={2} /></Field>
          <div className="flex flex-wrap items-center gap-2 sm:col-span-2">
            <SubmitButton size="sm">Save</SubmitButton>
            <Button type="button" variant="ghost" size="sm" onClick={close}>Done</Button>
            <FormSuccess message={state.ok ? "Added." : undefined} />
          </div>
        </form>
      )}
    </Disclosure>
  );
}

export function AddSkill() {
  const [state, action] = useActionState(addSkillAction, {});
  const ref = useResetOnSuccess(state);
  return (
    <form ref={ref} action={action} className="flex flex-col gap-2 sm:flex-row sm:items-end" noValidate>
      <Field label="Add a skill or certification" htmlFor="skill-name" error={state.fieldErrors?.name} className="flex-1">
        <Input id="skill-name" name="name" placeholder="e.g. SQL, Customer service, First Aid certificate" />
      </Field>
      <Field label="Type" htmlFor="skill-cat">
        <Select id="skill-cat" name="category" defaultValue="technical">
          <option value="technical">Technical</option>
          <option value="professional">Professional</option>
          <option value="certification">Certification</option>
        </Select>
      </Field>
      <SubmitButton variant="secondary">Add</SubmitButton>
    </form>
  );
}

export function AddLanguage() {
  const [state, action] = useActionState(addLanguageAction, {});
  const ref = useResetOnSuccess(state);
  return (
    <form ref={ref} action={action} className="flex flex-col gap-2 sm:flex-row sm:items-end" noValidate>
      <Field label="Language" htmlFor="lang-name" error={state.fieldErrors?.language} className="flex-1"><Input id="lang-name" name="language" placeholder="e.g. Spanish" /></Field>
      <Field label="Level" htmlFor="lang-level" error={state.fieldErrors?.level}>
        <Select id="lang-level" name="level" defaultValue="B2">
          {["Native", "C2", "C1", "B2", "B1", "A2", "A1"].map((l) => <option key={l}>{l}</option>)}
        </Select>
      </Field>
      <SubmitButton variant="secondary">Add</SubmitButton>
    </form>
  );
}

export function CvUpload({ current }: { current: string | null }) {
  const [state, action] = useActionState(uploadCvAction, {});
  return (
    <form action={action} className="flex flex-col gap-3">
      <div className="flex flex-col gap-3 rounded-[14px] border border-dashed border-line-strong bg-white p-5 sm:flex-row sm:items-center">
        <Upload className="size-6 text-ink-soft" aria-hidden />
        <div className="flex-1">
          <label htmlFor="cv" className="text-[14px] font-semibold">Upload your CV <span className="font-normal text-ink-muted">(optional)</span></label>
          <p className="text-[12.5px] text-ink-muted">PDF or Word, up to 5 MB. {current ? <>Current: <strong>{current}</strong>.</> : null} Automatic parsing is not yet available; this is a simulated upload.</p>
          <input id="cv" name="cv" type="file" accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" className="mt-2 block w-full text-[13px] file:mr-3 file:rounded-md file:border-0 file:bg-lavender file:px-3 file:py-1.5 file:text-[13px] file:font-medium file:text-navy" />
        </div>
        <SubmitButton variant="secondary" size="sm">Upload</SubmitButton>
      </div>
      <FormError error={state.error} />
      <FormSuccess message={state.message} />
    </form>
  );
}
