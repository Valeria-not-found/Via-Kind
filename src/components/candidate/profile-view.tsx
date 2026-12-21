import { Briefcase, Eye, EyeOff, GraduationCap, Languages, Mail, MapPin, Phone, Sparkles, Target, Wrench, Lightbulb, Lock } from "lucide-react";
import type { ReactNode } from "react";
import type { FullCandidate } from "@/server/repo/candidates";
import { setVisibilityAction } from "@/app/actions/candidate";
import { Avatar, Badge, Card, Chip } from "@/components/ui";
import { WorkingStyleProfile } from "@/components/match";
import { dateRange } from "@/lib/format";
import { EXPERIENCE_KIND_LABEL, SECTION_LABEL, type ExperienceKind, type ProfileSection } from "@/content/sections";
import { EMPLOYMENT_TYPE_LABEL, GROWTH, MOTIVATION_LABEL, WORK_ARRANGEMENT_LABEL, type EmploymentType } from "@/lib/matching/dimensions";

export type ProfileMode = "owner" | "preview" | "employer";

/**
 * Renders a candidate profile.
 *  - owner: everything, with per-section visibility controls
 *  - preview: exactly what employers can see when browsing (visible sections only)
 *  - employer: visible sections, further limited to `allowed` (e.g. what was shared with an application)
 */
export function ProfileView({ c, mode, allowed }: { c: FullCandidate; mode: ProfileMode; allowed?: Set<ProfileSection> }) {
  const show = (s: ProfileSection) => {
    if (mode === "owner") return true;
    if (allowed) return allowed.has(s) && (c.visibility[s] || allowed.has(s));
    return c.visibility[s];
  };
  const p = c.profile;
  const work = c.experience.filter((e) => e.kind === "work" || e.kind === "internship");
  const extra = c.experience.filter((e) => e.kind !== "work" && e.kind !== "internship");


  return (
    <div className="flex flex-col gap-4">
      <Card className="overflow-hidden">
        <div className="h-20 bg-lavender" aria-hidden />
        <div className="-mt-9 px-5 pb-6 sm:px-6">
          <Avatar name={p.full_name} size={72} className="ring-4 ring-white" />
          <div className="mt-3 flex flex-wrap items-start justify-between gap-3">
            <div>
              <h1 className="font-display text-[26px] font-bold leading-tight">{p.full_name}</h1>
              {p.headline && <p className="mt-0.5 text-[15px] text-ink-muted">{p.headline}</p>}
              <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-ink-muted">
                {p.location && <span className="flex items-center gap-1"><MapPin className="size-3.5" aria-hidden /> {p.location}</span>}
                {p.work_arrangement && <span>{WORK_ARRANGEMENT_LABEL[p.work_arrangement]}</span>}
                {c.employmentTypes.length > 0 && <span>{c.employmentTypes.map((t) => EMPLOYMENT_TYPE_LABEL[t as EmploymentType]).join(", ")}</span>}
                {p.availability && <span>{p.availability}</span>}
              </p>
            </div>
            {mode === "owner" && <Badge tone={p.status === "published" ? "sage" : "neutral"}>{p.status === "published" ? "Published" : p.status === "hidden" ? "Hidden from employers" : "Draft"}</Badge>}
          </div>
        </div>
      </Card>

      <Section c={c} mode={mode} shown={show("intro")} id="intro" icon={<Sparkles />}>
        <p className="whitespace-pre-line text-[15px] leading-relaxed text-navy-80">{p.intro || <span className="text-ink-soft">No introduction yet.</span>}</p>
      </Section>

      {p.ai_summary && (
        <Section c={c} mode={mode} shown={show("ai_summary")} id="ai_summary" icon={<Lightbulb />}>
          <p className="text-[15px] leading-relaxed text-navy-80">{p.ai_summary}</p>
          <p className="mt-2 text-[12px] text-ink-soft">Drafted from {p.full_name.split(" ")[0]}&apos;s own answers with a simulated interviewer and approved by them.</p>
        </Section>
      )}

      <Section c={c} mode={mode} shown={show("working_style")} id="working_style" icon={<Target />} title="Working style">
        <WorkingStyleProfile prefs={c.preferences} compact={mode !== "owner"} />
        {c.motivations.length > 0 && (
          <p className="mt-5 text-[13.5px] text-ink-muted">
            Motivated most by <strong className="text-navy">{c.motivations.map((m) => MOTIVATION_LABEL[m].toLowerCase()).join(", ")}</strong>.
          </p>
        )}
        <p className="mt-3 flex items-center gap-1.5 text-[12px] text-ink-soft"><Lock className="size-3" aria-hidden /> Individual questionnaire answers are private. Only this summary is shared.</p>
      </Section>

      <Section c={c} mode={mode} shown={show("experience")} id="experience" icon={<Briefcase />}>
        {work.length === 0 ? <p className="text-[14px] text-ink-muted">No work experience listed yet.</p> : (
          <ol className="flex flex-col gap-5">
            {work.map((e) => (
              <li key={e.id} className="relative border-l-2 border-line pl-4">
                <p className="font-semibold">{e.title}</p>
                <p className="text-[13.5px] text-ink-muted">{e.organisation} · {dateRange(e.start_date, e.end_date)}</p>
                {e.description && <p className="mt-1.5 text-[14px] text-navy-80">{e.description}</p>}
                {e.achievements && <p className="mt-1 text-[14px] text-navy-80"><span className="font-medium text-navy">Achievements:</span> {e.achievements}</p>}
              </li>
            ))}
          </ol>
        )}
      </Section>

      {extra.length > 0 && (
        <Section c={c} mode={mode} shown={show("projects")} id="projects" icon={<Sparkles />}>
          <ul className="grid gap-3 sm:grid-cols-2">
            {extra.map((e) => (
              <li key={e.id} className="rounded-[10px] border border-line bg-ivory/50 p-4">
                <Badge tone="lavender">{EXPERIENCE_KIND_LABEL[e.kind as ExperienceKind]}</Badge>
                <p className="mt-2 font-semibold">{e.title}</p>
                <p className="text-[13px] text-ink-muted">{e.organisation}{e.start_date ? ` · ${dateRange(e.start_date, e.end_date)}` : ""}</p>
                {(e.description || e.achievements) && <p className="mt-1.5 text-[13.5px] text-navy-80">{[e.description, e.achievements].filter(Boolean).join(" ")}</p>}
              </li>
            ))}
          </ul>
        </Section>
      )}

      <Section c={c} mode={mode} shown={show("education")} id="education" icon={<GraduationCap />}>
        {c.education.length === 0 ? <p className="text-[14px] text-ink-muted">No education listed.</p> : (
          <ul className="flex flex-col gap-3">
            {c.education.map((e) => (
              <li key={e.id}>
                <p className="font-semibold">{e.qualification}{e.subject ? `, ${e.subject}` : ""}</p>
                <p className="text-[13.5px] text-ink-muted">{e.institution}{e.start_date || e.end_date ? ` · ${dateRange(e.start_date, e.end_date)}` : ""}</p>
                {e.notes && <p className="mt-0.5 text-[13.5px] text-navy-80">{e.notes}</p>}
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section c={c} mode={mode} shown={show("skills")} id="skills" icon={<Wrench />}>
        <div className="flex flex-wrap gap-1.5">
          {c.skills.map((s) => <Chip key={s.id} className={s.category === "certification" ? "!border-sage-ink/20 !bg-sage" : ""}>{s.name}</Chip>)}
          {c.skills.length === 0 && <p className="text-[14px] text-ink-muted">No skills listed.</p>}
        </div>
      </Section>

      <Section c={c} mode={mode} shown={show("languages")} id="languages" icon={<Languages />}>
        <div className="flex flex-wrap gap-1.5">
          {c.languages.map((l) => <Chip key={l.id}>{l.language} · {l.level}</Chip>)}
          {c.languages.length === 0 && <p className="text-[14px] text-ink-muted">No languages listed.</p>}
        </div>
      </Section>

      <Section c={c} mode={mode} shown={show("goals")} id="goals" icon={<Target />}>
        {p.career_goals && <p className="mb-3 text-[15px] leading-relaxed text-navy-80">{p.career_goals}</p>}
        <div className="flex flex-wrap gap-1.5">
          {c.goals.map((g) => <Badge key={g} tone="lavender">{GROWTH[g].goal}</Badge>)}
        </div>
      </Section>

      <Section c={c} mode={mode} shown={show("contact")} id="contact" icon={<Mail />}>
        <p className="flex flex-col gap-1 text-[14px]">
          {p.contact_email && <span className="flex items-center gap-2"><Mail className="size-4 text-ink-soft" aria-hidden /> {p.contact_email}</span>}
          {p.phone && <span className="flex items-center gap-2"><Phone className="size-4 text-ink-soft" aria-hidden /> {p.phone}</span>}
        </p>
      </Section>
    </div>
  );
}

function VisibilityToggle({ section, visible }: { section: ProfileSection; visible: boolean }) {
  return (
    <form action={setVisibilityAction}>
      <input type="hidden" name="section" value={section} />
      <input type="hidden" name="visible" value={visible ? "0" : "1"} />
      <button type="submit" className="flex items-center gap-1.5 rounded-full border border-line px-2.5 py-1 text-[12px] font-medium text-ink-muted hover:border-navy/25 hover:text-navy" aria-label={`${SECTION_LABEL[section]} is ${visible ? "visible to employers" : "hidden from employers"}. Click to ${visible ? "hide" : "show"}.`}>
        {visible ? <Eye className="size-3.5" aria-hidden /> : <EyeOff className="size-3.5" aria-hidden />}
        {visible ? "Visible" : "Hidden"}
      </button>
    </form>
  );
}

function Section({ c, mode, shown, id, icon, children, title }: { c: FullCandidate; mode: ProfileMode; shown: boolean; id: ProfileSection; icon: ReactNode; children: ReactNode; title?: string }) {
  if (!shown) return null;
  return (
    <Card as="section" className={`p-5 sm:p-6 ${mode === "owner" && !c.visibility[id] ? "opacity-60" : ""}`} aria-labelledby={`sec-${id}`}>
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 id={`sec-${id}`} className="flex items-center gap-2 font-display text-[16px] font-bold">
          <span className="text-ink-soft [&_svg]:size-[18px]" aria-hidden>{icon}</span>
          {title ?? SECTION_LABEL[id]}
        </h2>
        {mode === "owner" && <VisibilityToggle section={id} visible={c.visibility[id]} />}
      </div>
      {children}
    </Card>
  );
}
