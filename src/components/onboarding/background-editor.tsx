import { X } from "lucide-react";
import { removeItemAction } from "@/app/actions/candidate";
import type { FullCandidate } from "@/server/repo/candidates";
import { Card, Chip } from "@/components/ui";
import { dateRange } from "@/lib/format";
import { EXPERIENCE_KIND_LABEL, type ExperienceKind } from "@/content/sections";
import { AddEducation, AddExperience, AddLanguage, AddSkill, CvUpload } from "./background-forms";

function RemoveButton({ kind, id, label }: { kind: string; id: string; label: string }) {
  return (
    <form action={removeItemAction}>
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="id" value={id} />
      <button type="submit" className="rounded-md p-1 text-ink-soft hover:bg-rose-soft hover:text-rose-ink" aria-label={`Remove ${label}`}>
        <X className="size-4" aria-hidden />
      </button>
    </form>
  );
}

function Block({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <Card as="section" className="p-5 sm:p-6">
      <h2 className="font-display text-[17px] font-bold">{title}</h2>
      {hint && <p className="mt-0.5 text-[13px] text-ink-muted">{hint}</p>}
      <div className="mt-4 flex flex-col gap-3">{children}</div>
    </Card>
  );
}

function ItemRow({ title, sub, body, removeKind, id }: { title: string; sub: string; body?: string | null; removeKind: string; id: string }) {
  return (
    <div className="flex items-start gap-3 rounded-[10px] border border-line bg-ivory/40 px-4 py-3">
      <div className="min-w-0 flex-1">
        <p className="font-semibold">{title}</p>
        <p className="text-[13px] text-ink-muted">{sub}</p>
        {body && <p className="mt-1 text-[13.5px] text-navy-80">{body}</p>}
      </div>
      <RemoveButton kind={removeKind} id={id} label={title} />
    </div>
  );
}

export function BackgroundEditor({ c }: { c: FullCandidate }) {
  const work = c.experience.filter((e) => e.kind === "work" || e.kind === "internship");
  const extra = c.experience.filter((e) => e.kind !== "work" && e.kind !== "internship");
  const fresh = c.experience.length === 0 && c.education.length === 0;
  return (
    <div className="flex flex-col gap-5">
      <CvUpload current={c.profile.cv_file_name} />

      <Block title="Education" hint="Schools, apprenticeships, universities, courses.">
        {c.education.map((e) => (
          <ItemRow key={e.id} id={e.id} removeKind="education" title={`${e.qualification}${e.subject ? `, ${e.subject}` : ""}`} sub={`${e.institution}${e.start_date || e.end_date ? ` · ${dateRange(e.start_date, e.end_date)}` : ""}`} body={e.notes} />
        ))}
        <div><AddEducation defaultOpen={fresh} /></div>
      </Block>

      <Block title="Work experience" hint="Jobs and internships. No experience yet? That's completely fine. Skip to the next section.">
        {work.map((e) => (
          <ItemRow key={e.id} id={e.id} removeKind="experience" title={`${e.title}, ${e.organisation}`} sub={`${EXPERIENCE_KIND_LABEL[e.kind as ExperienceKind]} · ${dateRange(e.start_date, e.end_date)}`} body={[e.description, e.achievements].filter(Boolean).join(" ")} />
        ))}
        <div><AddExperience kinds={["work", "internship"]} label="Add work experience" /></div>
      </Block>

      <Block title="Projects & additional experience" hint="Personal projects, voluntary work, competitions, societies and activities all show how you work.">
        {extra.map((e) => (
          <ItemRow key={e.id} id={e.id} removeKind="experience" title={`${e.title}`} sub={`${EXPERIENCE_KIND_LABEL[e.kind as ExperienceKind]} · ${e.organisation}${e.start_date ? ` · ${dateRange(e.start_date, e.end_date)}` : ""}`} body={[e.description, e.achievements].filter(Boolean).join(" ")} />
        ))}
        <div><AddExperience kinds={["project", "volunteer", "competition", "activity"]} label="Add a project or activity" /></div>
      </Block>

      <Block title="Skills & certifications" hint="Technical skills, professional skills and certificates.">
        {c.skills.length > 0 && (
          <ul className="flex flex-wrap gap-2">
            {c.skills.map((s) => (
              <li key={s.id} className="flex items-center gap-1 rounded-full border border-line bg-white py-0.5 pl-3 pr-1 text-[13.5px]">
                {s.name}
                <span className="text-[11px] text-ink-soft">{s.category === "certification" ? "· cert" : s.category === "professional" ? "· prof." : ""}</span>
                <RemoveButton kind="skill" id={s.id} label={s.name} />
              </li>
            ))}
          </ul>
        )}
        <AddSkill />
      </Block>

      <Block title="Languages">
        {c.languages.length > 0 && (
          <ul className="flex flex-wrap gap-2">
            {c.languages.map((l) => (
              <li key={l.id} className="flex items-center gap-1 rounded-full border border-line bg-white py-0.5 pl-3 pr-1 text-[13.5px]">
                {l.language} <Chip className="ml-1 !py-0 !text-[11px]">{l.level}</Chip>
                <RemoveButton kind="language" id={l.id} label={l.language} />
              </li>
            ))}
          </ul>
        )}
        <AddLanguage />
      </Block>
    </div>
  );
}
