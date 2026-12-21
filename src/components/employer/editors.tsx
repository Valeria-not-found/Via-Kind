"use client";
import { useRouter } from "next/navigation";
import { useActionState, useState, useTransition } from "react";
import { ArrowRight, Copy, Loader2, Plus, Trash2 } from "lucide-react";
import { clsx } from "clsx";
import { saveCompanyAction, saveDnaAction, saveJobAction, saveRealityAction, saveTeamAction } from "@/app/actions/employer";
import { Button, Field, Input, Notice, Select, Textarea } from "@/components/ui";
import { ChipGroup, Segmented } from "@/components/forms/choice";
import { FormError, FormSuccess, SubmitButton } from "@/components/forms/submit";
import { ImportancePicker } from "@/components/onboarding/priorities";
import { WORKPLACE_DNA } from "@/content/questionnaire";
import {
  DIMENSION_LIST,
  DIMENSIONS,
  EMPLOYMENT_TYPES,
  EMPLOYMENT_TYPE_LABEL,
  EXPERIENCE_LEVELS,
  EXPERIENCE_LEVEL_LABEL,
  GROWTH,
  GROWTH_KEYS,
  INDUSTRIES,
  WORK_ARRANGEMENTS,
  WORK_ARRANGEMENT_LABEL,
  type DimensionKey,
  type GrowthKey,
  type Importance,
} from "@/lib/matching/dimensions";

const BRAND_COLORS = ["#5368D8", "#2F5D8A", "#B5573B", "#3F6B4C", "#7A4E9C", "#18243A", "#A1683A", "#2E7A7A"];

/* ── Company ─────────────────────────────────────────────────────────── */

export function CompanyForm({ c, next, submitLabel = "Save and continue" }: { c: Record<string, string | null>; next?: string; submitLabel?: string }) {
  const [state, action] = useActionState(saveCompanyAction, {});
  const fe = state.fieldErrors ?? {};
  const [color, setColor] = useState(c.brand_color ?? BRAND_COLORS[0]);
  return (
    <form action={action} className="grid gap-5 sm:grid-cols-2" noValidate>
      {next && <input type="hidden" name="next" value={next} />}
      <Field label="Company name" htmlFor="name" error={fe.name}><Input id="name" name="name" defaultValue={c.name ?? ""} /></Field>
      <Field label="Industry" htmlFor="industry" error={fe.industry}>
        <Select id="industry" name="industry" defaultValue={c.industry ?? ""}>
          <option value="" disabled>Choose…</option>
          {INDUSTRIES.map((i) => <option key={i}>{i}</option>)}
        </Select>
      </Field>
      <Field label="Location" htmlFor="location" error={fe.location}><Input id="location" name="location" defaultValue={c.location ?? ""} placeholder="e.g. Hamburg, Germany · Remote-first" /></Field>
      <Field label="Company size" htmlFor="sizeBand" error={fe.sizeBand}>
        <Select id="sizeBand" name="sizeBand" defaultValue={c.size_band ?? ""}>
          <option value="" disabled>Choose…</option>
          {["1–10 employees", "11–50 employees", "50–200 employees", "200–1,000 employees", "1,000–5,000 employees", "5,000+ employees"].map((s) => <option key={s}>{s}</option>)}
        </Select>
      </Field>
      <Field label="Website" htmlFor="website" optional error={fe.website}><Input id="website" name="website" type="url" defaultValue={c.website ?? ""} placeholder="https://" /></Field>
      <Field label="Contact email" htmlFor="contactEmail" error={fe.contactEmail}><Input id="contactEmail" name="contactEmail" type="email" defaultValue={c.contact_email ?? ""} /></Field>
      <Field label="Tagline" htmlFor="tagline" optional className="sm:col-span-2" hint="One line that captures what you do."><Input id="tagline" name="tagline" defaultValue={c.tagline ?? ""} maxLength={140} /></Field>
      <Field label="Description" htmlFor="description" error={fe.description} className="sm:col-span-2" hint="What you do and what it's like to work with you. Plain language works best.">
        <Textarea id="description" name="description" defaultValue={c.description ?? ""} rows={4} />
      </Field>
      <Field label="Mission" htmlFor="mission" optional className="sm:col-span-2"><Textarea id="mission" name="mission" defaultValue={c.mission ?? ""} rows={2} /></Field>
      <Field label="Main products or services" htmlFor="products" optional className="sm:col-span-2"><Textarea id="products" name="products" defaultValue={c.products ?? ""} rows={2} /></Field>
      <fieldset className="sm:col-span-2">
        <legend className="text-[13.5px] font-medium">Brand colour</legend>
        <p className="text-[12.5px] text-ink-muted">Used for your logo mark. Logo upload is coming soon; until then we show your initials.</p>
        <input type="hidden" name="brandColor" value={color} />
        <div className="mt-2 flex flex-wrap gap-2">
          {BRAND_COLORS.map((col) => (
            <button key={col} type="button" onClick={() => setColor(col)} aria-label={`Brand colour ${col}`} aria-pressed={color === col} className={clsx("size-9 rounded-[10px] ring-offset-2 transition", color === col && "ring-2 ring-navy")} style={{ background: col }} />
          ))}
        </div>
      </fieldset>
      <div className="flex flex-col gap-3 border-t border-line pt-6 sm:col-span-2 sm:flex-row sm:items-center sm:justify-between">
        <div><FormError error={state.error} /><FormSuccess message={state.message} /></div>
        <SubmitButton size="lg">{submitLabel} {next && <ArrowRight className="size-4" aria-hidden />}</SubmitButton>
      </div>
    </form>
  );
}

/* ── Workplace DNA / Reality ─────────────────────────────────────────── */

export function DnaEditor({
  mode,
  initial,
  valued,
  initialOpportunities = [],
  initialNote = "",
  next,
}: {
  mode: "valued" | "current";
  initial: Record<string, number | null>;
  valued?: Record<string, number | null>;
  initialOpportunities?: GrowthKey[];
  initialNote?: string;
  next: string;
}) {
  const router = useRouter();
  const [answers, setAnswers] = useState<Record<string, number | null>>(() => Object.fromEntries(WORKPLACE_DNA.map((q) => [q.id, initial[q.id] ?? null])));
  const [opps, setOpps] = useState<GrowthKey[]>(initialOpportunities);
  const [note, setNote] = useState(initialNote);
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  const save = () =>
    start(async () => {
      const res = mode === "valued" ? await saveDnaAction({ answers, opportunities: opps }) : await saveRealityAction({ answers, note });
      if (res.error) setError(res.error);
      else router.push(next);
    });

  return (
    <div className="flex flex-col gap-4">
      {mode === "current" && valued && (
        <div className="flex justify-end">
          <Button type="button" variant="secondary" size="sm" onClick={() => setAnswers({ ...valued })}><Copy className="size-4" aria-hidden /> Same as what we value</Button>
        </div>
      )}
      {WORKPLACE_DNA.map((q) => {
        const differs = mode === "current" && valued && valued[q.id] != null && answers[q.id] != null && Math.abs((valued[q.id] as number) - (answers[q.id] as number)) >= 0.3;
        return (
          <fieldset key={q.id} className={clsx("kv-card p-5", differs && "ring-1 ring-amber-ink/30")}>
            <legend className="sr-only">{q.title}</legend>
            <p className="kv-eyebrow">{q.title}</p>
            <p className="mt-1 font-display text-[16px] font-semibold">{mode === "current" ? `Day to day, ${q.prompt.charAt(0).toLowerCase()}${q.prompt.slice(1)}` : q.prompt}</p>
            <div className="mt-3 grid gap-2 sm:grid-cols-3">
              {q.options.map((o) => {
                const on = answers[q.id] === o.value;
                const isValued = mode === "current" && valued?.[q.id] === o.value;
                return (
                  <label key={o.label} className={clsx("flex cursor-pointer items-start gap-2.5 rounded-[10px] border px-3.5 py-3 text-[14px] transition-all has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-blue/15", on ? "border-blue bg-blue-soft font-medium" : "border-line-strong bg-white hover:border-navy/25")}>
                    <input type="radio" name={`dna-${q.id}`} className="sr-only" checked={on} onChange={() => setAnswers((s) => ({ ...s, [q.id]: o.value }))} />
                    <span className={clsx("mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full border", on ? "border-blue bg-blue" : "border-line-strong")} aria-hidden>{on && <span className="size-1.5 rounded-full bg-white" />}</span>
                    <span>
                      {o.label}
                      {isValued && <span className="mt-0.5 block text-[11.5px] font-normal text-ink-muted">What you value</span>}
                    </span>
                  </label>
                );
              })}
            </div>
            <button type="button" onClick={() => setAnswers((s) => ({ ...s, [q.id]: null }))} aria-pressed={answers[q.id] === null} className={clsx("mt-3 rounded-full border px-3 py-1 text-[12.5px]", answers[q.id] === null ? "border-navy bg-navy text-ivory" : "border-line bg-ivory text-ink-muted hover:text-navy")}>
              No particular preference
            </button>
            {differs && <p className="mt-2 text-[12.5px] text-amber-ink">Differs from what you value. Candidates will see this difference, labelled as self-reported.</p>}
          </fieldset>
        );
      })}

      {mode === "valued" && (
        <div className="kv-card p-5">
          <ChipGroup legend="Which development opportunities can you genuinely offer?" hint="Used for developmental compatibility. Only select what exists today." options={GROWTH_KEYS.map((g) => ({ value: g, label: GROWTH[g].offer }))} value={opps} onChange={setOpps} />
        </div>
      )}
      {mode === "current" && (
        <Field label="Anything candidates should know?" htmlFor="reality-note" optional hint="e.g. where you're still working towards your values. Honesty builds trust.">
          <Textarea id="reality-note" value={note} onChange={(e) => setNote(e.target.value)} rows={3} maxLength={1000} />
        </Field>
      )}
      <FormError error={error} />
      <div className="mt-2 flex justify-end border-t border-line pt-6">
        <Button size="lg" onClick={save} disabled={pending}>{pending && <Loader2 className="size-4 animate-spin" aria-hidden />} Save and continue <ArrowRight className="size-4" aria-hidden /></Button>
      </div>
    </div>
  );
}

/* ── Team profile ────────────────────────────────────────────────────── */

type Need = { dimension: DimensionKey; direction: "higher" | "lower"; note: string };

export function TeamEditor({
  initial,
  next,
}: {
  initial: { name: string; size: number; strengths: string; traits: Partial<Record<DimensionKey, number>>; needs: Need[]; skillGaps: { skill: string; note: string }[] };
  next: string;
}) {
  const router = useRouter();
  const [name, setName] = useState(initial.name);
  const [size, setSize] = useState(initial.size);
  const [strengths, setStrengths] = useState(initial.strengths);
  const [traits, setTraits] = useState<Record<string, number>>(() => Object.fromEntries(DIMENSION_LIST.map((d) => [d.key, initial.traits[d.key] ?? 0.5])));
  const [needs, setNeeds] = useState<Need[]>(initial.needs);
  const [gaps, setGaps] = useState(initial.skillGaps);
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();

  const suggestions = DIMENSION_LIST.filter((d) => (traits[d.key] <= 0.25 || traits[d.key] >= 0.75) && !needs.some((n) => n.dimension === d.key)).map((d) => ({
    dimension: d.key,
    direction: (traits[d.key] <= 0.25 ? "higher" : "lower") as "higher" | "lower",
  }));

  const save = () =>
    start(async () => {
      const res = await saveTeamAction({ name, size, strengths, traits, needs, skillGaps: gaps.filter((g) => g.skill.trim()) });
      if (res.error) setError(res.error);
      else router.push(next);
    });

  return (
    <div className="flex flex-col gap-6">
      <Notice tone="amber" title="Illustrative and aggregated">
        Describe the team as a whole, never individuals. Don&apos;t enter anyone&apos;s private questionnaire answers. This profile is shown to hiring managers only and labelled as illustrative. In a future version it can be built from consented, anonymised team responses.
      </Notice>
      <div className="grid gap-5 sm:grid-cols-[1fr_140px]">
        <Field label="Team name" htmlFor="team-name"><Input id="team-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Product & Research" /></Field>
        <Field label="Team size" htmlFor="team-size"><Input id="team-size" type="number" min={2} value={size} onChange={(e) => setSize(Number(e.target.value))} /></Field>
        <Field label="What the team already brings" htmlFor="team-strengths" className="sm:col-span-2"><Textarea id="team-strengths" value={strengths} onChange={(e) => setStrengths(e.target.value)} rows={2} placeholder="e.g. Strong organisational skills, reliable processes, deep domain knowledge." /></Field>
      </div>

      <section className="kv-card p-5 sm:p-6">
        <h2 className="font-display text-[17px] font-bold">How the team tends to work</h2>
        <p className="text-[13px] text-ink-muted">Your best estimate of the team overall. Neither end of a scale is better.</p>
        <div className="mt-5 grid gap-x-8 gap-y-5 md:grid-cols-2">
          {DIMENSION_LIST.map((d) => (
            <div key={d.key}>
              <label htmlFor={`trait-${d.key}`} className="text-[13.5px] font-semibold">{d.label}</label>
              <input id={`trait-${d.key}`} type="range" min={0} max={100} step={5} value={Math.round(traits[d.key] * 100)} onChange={(e) => setTraits((s) => ({ ...s, [d.key]: Number(e.target.value) / 100 }))} className="mt-2 w-full accent-[#5368D8]" aria-valuetext={`${Math.round(traits[d.key] * 100)}% towards ${d.high}`} />
              <div className="flex justify-between text-[11.5px] text-ink-soft"><span>{d.low}</span><span>{d.high}</span></div>
            </div>
          ))}
        </div>
      </section>

      <section className="kv-card p-5 sm:p-6">
        <h2 className="font-display text-[17px] font-bold">Where another perspective could help</h2>
        <p className="text-[13px] text-ink-muted">Complementary recommendations are only made for needs you document here, with a specific reason. Being different alone is never treated as a contribution.</p>
        {suggestions.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-2">
            {suggestions.map((s) => (
              <button key={s.dimension} type="button" onClick={() => setNeeds((n) => [...n, { ...s, note: "" }])} className="rounded-full border border-dashed border-blue/40 px-3 py-1 text-[12.5px] text-blue hover:bg-blue-soft">
                + Someone more inclined towards {(s.direction === "higher" ? DIMENSIONS[s.dimension].high : DIMENSIONS[s.dimension].low).toLowerCase()}?
              </button>
            ))}
          </div>
        )}
        <ul className="mt-4 flex flex-col gap-3">
          {needs.map((n, i) => (
            <li key={i} className="grid gap-3 rounded-[12px] border border-line bg-ivory/50 p-4 sm:grid-cols-[1fr_1fr_auto]">
              <Field label="Dimension" htmlFor={`need-dim-${i}`}>
                <Select id={`need-dim-${i}`} value={n.dimension} onChange={(e) => setNeeds((a) => a.map((x, j) => (j === i ? { ...x, dimension: e.target.value as DimensionKey } : x)))}>
                  {DIMENSION_LIST.map((d) => <option key={d.key} value={d.key}>{d.label}</option>)}
                </Select>
              </Field>
              <Field label="Would benefit from more" htmlFor={`need-dir-${i}`}>
                <Select id={`need-dir-${i}`} value={n.direction} onChange={(e) => setNeeds((a) => a.map((x, j) => (j === i ? { ...x, direction: e.target.value as "higher" | "lower" } : x)))}>
                  <option value="higher">{DIMENSIONS[n.dimension].high}</option>
                  <option value="lower">{DIMENSIONS[n.dimension].low}</option>
                </Select>
              </Field>
              <button type="button" onClick={() => setNeeds((a) => a.filter((_, j) => j !== i))} className="self-end rounded-md p-2 text-ink-soft hover:bg-rose-soft hover:text-rose-ink" aria-label="Remove need"><Trash2 className="size-4" aria-hidden /></button>
              <Field label="Why? Describe the specific situation" htmlFor={`need-note-${i}`} className="sm:col-span-3">
                <Textarea id={`need-note-${i}`} rows={2} value={n.note} onChange={(e) => setNeeds((a) => a.map((x, j) => (j === i ? { ...x, note: e.target.value } : x)))} placeholder="e.g. We rarely test new approaches to pricing; we tend to refine existing reports." />
              </Field>
            </li>
          ))}
        </ul>
        <Button type="button" variant="secondary" size="sm" className="mt-3" onClick={() => setNeeds((n) => [...n, { dimension: "innovation", direction: "higher", note: "" }])}><Plus className="size-4" aria-hidden /> Add a need</Button>

        <h3 className="mt-8 text-[14px] font-semibold">Skill gaps</h3>
        <ul className="mt-2 flex flex-col gap-2">
          {gaps.map((g, i) => (
            <li key={i} className="flex flex-col gap-2 sm:flex-row">
              <label className="sr-only" htmlFor={`gap-${i}`}>Skill</label>
              <Input id={`gap-${i}`} value={g.skill} placeholder="Skill, e.g. Python" onChange={(e) => setGaps((a) => a.map((x, j) => (j === i ? { ...x, skill: e.target.value } : x)))} className="sm:max-w-[220px]" />
              <label className="sr-only" htmlFor={`gapnote-${i}`}>Context</label>
              <Input id={`gapnote-${i}`} value={g.note} placeholder="Context (optional)" onChange={(e) => setGaps((a) => a.map((x, j) => (j === i ? { ...x, note: e.target.value } : x)))} />
              <button type="button" onClick={() => setGaps((a) => a.filter((_, j) => j !== i))} className="rounded-md p-2 text-ink-soft hover:bg-rose-soft hover:text-rose-ink" aria-label="Remove skill gap"><Trash2 className="size-4" aria-hidden /></button>
            </li>
          ))}
        </ul>
        <Button type="button" variant="secondary" size="sm" className="mt-3" onClick={() => setGaps((g) => [...g, { skill: "", note: "" }])}><Plus className="size-4" aria-hidden /> Add a skill gap</Button>
      </section>
      <FormError error={error} />
      <div className="flex justify-end border-t border-line pt-6">
        <Button size="lg" onClick={save} disabled={pending}>{pending && <Loader2 className="size-4 animate-spin" aria-hidden />} Save and continue <ArrowRight className="size-4" aria-hidden /></Button>
      </div>
    </div>
  );
}

/* ── Job ─────────────────────────────────────────────────────────────── */

export interface JobInitial {
  id?: string;
  fields: Record<string, string>;
  requirements: { kind: "skill" | "qualification" | "language"; name: string; required: boolean }[];
  overrides: Partial<Record<DimensionKey, { value: number; importance: Importance }>>;
  opportunities: GrowthKey[];
}

export function JobForm({ initial, companyValues, done }: { initial: JobInitial; companyValues: Partial<Record<DimensionKey, number | null>>; done: string }) {
  const router = useRouter();
  const [f, setF] = useState<Record<string, string>>(initial.fields);
  const [reqs, setReqs] = useState(initial.requirements);
  const [overrides, setOverrides] = useState(initial.overrides);
  const [opps, setOpps] = useState<GrowthKey[]>(initial.opportunities);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  const set = (k: string) => (e: { target: { value: string } }) => setF((s) => ({ ...s, [k]: e.target.value }));

  const save = (status: "open" | "draft") =>
    start(async () => {
      const res = await saveJobAction({ jobId: initial.id, fields: { ...f, status }, requirements: reqs.filter((r) => r.name.trim()), overrides, opportunities: opps });
      if (res.fieldErrors) {
        setErrors(res.fieldErrors);
        setError("Please fix the highlighted fields.");
      } else if (res.error) setError(res.error);
      else router.push(done.replace(":id", res.jobId ?? ""));
    });

  const scale3 = [0.15, 0.5, 0.9];

  return (
    <div className="flex flex-col gap-6">
      <section className="kv-card grid gap-5 p-5 sm:grid-cols-2 sm:p-6">
        <Field label="Job title" htmlFor="title" error={errors.title} className="sm:col-span-2"><Input id="title" value={f.title ?? ""} onChange={set("title")} /></Field>
        <Field label="One-line summary" htmlFor="summary" error={errors.summary} className="sm:col-span-2"><Input id="summary" value={f.summary ?? ""} onChange={set("summary")} maxLength={200} /></Field>
        <Field label="Description" htmlFor="description" error={errors.description} className="sm:col-span-2"><Textarea id="description" value={f.description ?? ""} onChange={set("description")} rows={4} /></Field>
        <Field label="Responsibilities" htmlFor="responsibilities" error={errors.responsibilities} hint="One per line." className="sm:col-span-2"><Textarea id="responsibilities" value={f.responsibilities ?? ""} onChange={set("responsibilities")} rows={4} /></Field>
        <Field label="Experience level" htmlFor="experienceLevel"><Select id="experienceLevel" value={f.experienceLevel ?? "junior"} onChange={set("experienceLevel")}>{EXPERIENCE_LEVELS.map((l) => <option key={l} value={l}>{EXPERIENCE_LEVEL_LABEL[l]}</option>)}</Select></Field>
        <Field label="Employment type" htmlFor="employmentType"><Select id="employmentType" value={f.employmentType ?? "full_time"} onChange={set("employmentType")}>{EMPLOYMENT_TYPES.map((t) => <option key={t} value={t}>{EMPLOYMENT_TYPE_LABEL[t]}</option>)}</Select></Field>
        <Field label="Location" htmlFor="jlocation" error={errors.location}><Input id="jlocation" value={f.location ?? ""} onChange={set("location")} /></Field>
        <Field label="Working arrangement" htmlFor="workArrangement"><Select id="workArrangement" value={f.workArrangement ?? "hybrid"} onChange={set("workArrangement")}>{WORK_ARRANGEMENTS.map((w) => <option key={w} value={w}>{WORK_ARRANGEMENT_LABEL[w]}</option>)}</Select></Field>
        <div className="grid grid-cols-[1fr_1fr_120px] gap-2 sm:col-span-2">
          <Field label="Salary from" htmlFor="salaryMin" optional error={errors.salaryMin}><Input id="salaryMin" type="number" min={0} value={f.salaryMin ?? ""} onChange={set("salaryMin")} /></Field>
          <Field label="Salary to" htmlFor="salaryMax" optional error={errors.salaryMax}><Input id="salaryMax" type="number" min={0} value={f.salaryMax ?? ""} onChange={set("salaryMax")} /></Field>
          <Field label="Per" htmlFor="salaryPeriod"><Select id="salaryPeriod" value={f.salaryPeriod ?? "year"} onChange={set("salaryPeriod")}><option value="year">year</option><option value="month">month</option><option value="hour">hour</option></Select></Field>
        </div>
        <Field label="Application deadline" htmlFor="deadline" optional error={errors.deadline}><Input id="deadline" type="date" value={f.deadline ?? ""} onChange={set("deadline")} /></Field>
      </section>

      <section className="kv-card p-5 sm:p-6">
        <h2 className="font-display text-[17px] font-bold">Qualifications & skills</h2>
        <p className="text-[13px] text-ink-muted">Required qualifications are checked separately from working style. Only mark something as required if it genuinely is: it filters people out.</p>
        <ul className="mt-4 flex flex-col gap-2">
          {reqs.map((r, i) => (
            <li key={i} className="flex flex-col gap-2 rounded-[10px] border border-line bg-ivory/40 p-2 sm:flex-row sm:items-center">
              <label className="sr-only" htmlFor={`req-kind-${i}`}>Type</label>
              <Select id={`req-kind-${i}`} value={r.kind} onChange={(e) => setReqs((a) => a.map((x, j) => (j === i ? { ...x, kind: e.target.value as typeof r.kind } : x)))} className="sm:w-[160px]">
                <option value="skill">Skill</option><option value="qualification">Qualification</option><option value="language">Language</option>
              </Select>
              <label className="sr-only" htmlFor={`req-name-${i}`}>Name</label>
              <Input id={`req-name-${i}`} value={r.name} onChange={(e) => setReqs((a) => a.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} placeholder={r.kind === "language" ? "e.g. German (B2)" : "e.g. SQL"} />
              <label className="flex shrink-0 items-center gap-2 px-2 text-[13.5px]">
                <input type="checkbox" checked={r.required} onChange={(e) => setReqs((a) => a.map((x, j) => (j === i ? { ...x, required: e.target.checked } : x)))} className="size-4 accent-[#5368D8]" /> Required
              </label>
              <button type="button" onClick={() => setReqs((a) => a.filter((_, j) => j !== i))} className="rounded-md p-2 text-ink-soft hover:bg-rose-soft hover:text-rose-ink" aria-label="Remove requirement"><Trash2 className="size-4" aria-hidden /></button>
            </li>
          ))}
        </ul>
        <Button type="button" variant="secondary" size="sm" className="mt-3" onClick={() => setReqs((r) => [...r, { kind: "skill", name: "", required: false }])}><Plus className="size-4" aria-hidden /> Add requirement</Button>
      </section>

      <section className="kv-card p-5 sm:p-6">
        <h2 className="font-display text-[17px] font-bold">Job-specific working preferences</h2>
        <p className="text-[13px] text-ink-muted">Only where this role differs from your company culture. Everything else uses your Workplace DNA.</p>
        <div className="mt-4 flex flex-col divide-y divide-line">
          {DIMENSION_LIST.map((d) => {
            const o = overrides[d.key];
            const company = companyValues[d.key];
            return (
              <div key={d.key} className="flex flex-col gap-3 py-4 lg:flex-row lg:items-center">
                <div className="lg:w-48">
                  <p className="text-[14px] font-semibold">{d.label}</p>
                  <p className="text-[12px] text-ink-muted">Company: {company == null ? "no preference" : company <= 0.35 ? d.low : company >= 0.65 ? d.high : "balanced"}</p>
                </div>
                <Segmented
                  size="sm"
                  legend={<span className="sr-only">{d.label} for this role</span>}
                  name={`ov-${d.key}`}
                  value={o ? String(scale3.indexOf(scale3.reduce((a, b) => (Math.abs(b - o.value) < Math.abs(a - o.value) ? b : a)))) : "same"}
                  onChange={(v) => setOverrides((s) => { const n = { ...s }; if (v === "same") delete n[d.key]; else n[d.key] = { value: scale3[Number(v)], importance: s[d.key]?.importance ?? "important" }; return n; })}
                  options={[{ value: "same", label: "Same as company" }, { value: "0", label: d.low }, { value: "1", label: "Balanced" }, { value: "2", label: d.high }]}
                />
                {o && <ImportancePicker name={`ovimp-${d.key}`} value={o.importance} onChange={(v) => setOverrides((s) => ({ ...s, [d.key]: { ...s[d.key]!, importance: v ?? "important" } }))} />}
              </div>
            );
          })}
        </div>
      </section>

      <section className="kv-card p-5 sm:p-6">
        <ChipGroup legend="Development this role offers" hint="Specific to this role, in addition to company-wide opportunities." options={GROWTH_KEYS.map((g) => ({ value: g, label: GROWTH[g].offer }))} value={opps} onChange={setOpps} />
      </section>

      <FormError error={error} />
      <div className="flex flex-col-reverse gap-2 border-t border-line pt-6 sm:flex-row sm:justify-end">
        <Button variant="secondary" size="lg" onClick={() => save("draft")} disabled={pending}>Save as draft</Button>
        <Button size="lg" onClick={() => save("open")} disabled={pending}>{pending && <Loader2 className="size-4 animate-spin" aria-hidden />} Publish role</Button>
      </div>
    </div>
  );
}
