import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireCandidate } from "@/server/auth/session";
import { getFullCandidate } from "@/server/repo/candidates";
import { getCompany, getJob } from "@/server/repo/companies";
import { getDb } from "@/server/db";
import { ApplyForm } from "@/components/candidate/apply-form";
import { CompanyMark, LinkButton, Notice, PageHeader } from "@/components/ui";
import { DEFAULT_SHARED, PROFILE_SECTIONS, type ProfileSection } from "@/content/sections";

export const metadata = { title: "Apply" };

export default async function ApplyPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireCandidate();
  const j = await getJob(id);
  if (!j || j.status !== "open") notFound();
  const co = (await getCompany(j.company_id))!;
  if (co.status !== "published") notFound();
  const app = await getDb().get<{ id: string; status: string }>("SELECT id, status FROM applications WHERE job_id = ? AND candidate_id = ?", j.id, user.candidateId);
  if (app && app.status !== "withdrawn") redirect(`/candidate/applications#${app.id}`);
  const c = (await getFullCandidate(user.candidateId))!;
  const has: Record<ProfileSection, boolean> = {
    intro: !!c.profile.intro,
    ai_summary: !!c.profile.ai_summary && !!c.profile.ai_summary_approved_at,
    experience: c.experience.some((e) => e.kind === "work" || e.kind === "internship"),
    projects: c.experience.some((e) => e.kind !== "work" && e.kind !== "internship"),
    education: c.education.length > 0,
    skills: c.skills.length > 0,
    languages: c.languages.length > 0,
    goals: c.goals.length > 0 || c.motivations.length > 0,
    working_style: Object.values(c.preferences).some((p) => p?.value != null),
    contact: !!(c.profile.contact_email || c.profile.phone),
  };
  const empty = PROFILE_SECTIONS.filter((s) => !has[s]);
  return (
    <div className="mx-auto max-w-2xl">
      <Link href={`/candidate/jobs/${j.id}`} className="mb-5 inline-flex items-center gap-1.5 text-[13.5px] text-ink-muted hover:text-navy"><ArrowLeft className="size-4" aria-hidden /> Back to role</Link>
      <PageHeader eyebrow="Confirm your application" title={j.title} description={<span className="flex items-center gap-2"><CompanyMark name={co.name} color={co.brand_color} size={22} /> {co.name}</span>} />
      {c.profile.status === "draft" ? (
        <Notice tone="amber" title="Finish your profile first">You can apply once your profile is complete. <LinkButton href="/candidate/onboarding" variant="ghost" size="sm">Continue setup</LinkButton></Notice>
      ) : (
        <>
          <p className="mb-5 text-[13.5px] text-ink-muted"><Link href="/candidate/profile/preview" className="kv-link" target="_blank">Preview your profile as an employer</Link> (opens in a new tab)</p>
          <ApplyForm jobId={j.id} companyName={co.name} sections={[...PROFILE_SECTIONS]} defaults={DEFAULT_SHARED.filter((s) => has[s])} empty={empty} />
        </>
      )}
    </div>
  );
}
