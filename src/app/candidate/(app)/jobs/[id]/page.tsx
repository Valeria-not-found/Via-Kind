import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Banknote, CalendarClock, MapPin } from "lucide-react";
import { requireCandidate } from "@/server/auth/session";
import { getFullCandidate } from "@/server/repo/candidates";
import { getCompany, getJob, getRequirements } from "@/server/repo/companies";
import { matchWithCandidate } from "@/server/repo/matching";
import { getDb } from "@/server/db";
import { Card, Chip, CompanyMark, LinkButton, Notice } from "@/components/ui";
import { MatchExplanation } from "@/components/match";
import { StatusBadge } from "@/components/status";
import { EMPLOYMENT_TYPE_LABEL, EXPERIENCE_LEVEL_LABEL, WORK_ARRANGEMENT_LABEL, type EmploymentType, type ExperienceLevel } from "@/lib/matching/dimensions";
import { formatDate, formatSalary } from "@/lib/format";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return { title: (await getJob(id))?.title ?? "Role" };
}

export default async function CandidateJobPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireCandidate();
  const j = await getJob(id);
  const app = j && await getDb().get<{ id: string; status: string }>("SELECT id, status FROM applications WHERE job_id = ? AND candidate_id = ?", j.id, user.candidateId);
  if (!j || (j.status !== "open" && !app)) notFound();
  const co = (await getCompany(j.company_id))!;
  if (co.status !== "published" && !app) notFound();
  const c = (await getFullCandidate(user.candidateId))!;
  const match = await matchWithCandidate(c, co.id, j.id);
  const reqs = await getRequirements(j.id);
  const salary = formatSalary(j.salary_min, j.salary_max, j.salary_currency ?? undefined, j.salary_period ?? undefined);
  const canApply = j.status === "open" && (!app || app.status === "withdrawn");

  return (
    <>
      <Link href="/candidate/discover?tab=jobs" className="mb-5 inline-flex items-center gap-1.5 text-[13.5px] text-ink-muted hover:text-navy"><ArrowLeft className="size-4" aria-hidden /> Roles</Link>
      <div className="grid gap-6 xl:grid-cols-[1fr_420px]">
        <div className="flex flex-col gap-5">
          <Card className="p-5 sm:p-7">
            <Link href={`/candidate/companies/${co.slug}`} className="flex items-center gap-3 hover:text-blue">
              <CompanyMark name={co.name} color={co.brand_color} size={44} />
              <span><span className="block font-semibold">{co.name}</span><span className="text-[12.5px] text-ink-muted">{co.industry}</span></span>
            </Link>
            <h1 className="mt-5 font-display text-[28px] font-bold leading-tight sm:text-[32px]">{j.title}</h1>
            <p className="mt-2 text-[15px] text-ink-muted">{j.summary}</p>
            <p className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-[13.5px] text-navy-80">
              <span className="flex items-center gap-1.5"><MapPin className="size-4" aria-hidden /> {j.location} · {WORK_ARRANGEMENT_LABEL[j.work_arrangement]}</span>
              <span>{EMPLOYMENT_TYPE_LABEL[j.employment_type as EmploymentType]} · {EXPERIENCE_LEVEL_LABEL[j.experience_level as ExperienceLevel]}</span>
              {salary && <span className="flex items-center gap-1.5"><Banknote className="size-4" aria-hidden /> {salary}</span>}
              {j.deadline && <span className="flex items-center gap-1.5"><CalendarClock className="size-4" aria-hidden /> Apply by {formatDate(j.deadline)}</span>}
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              {canApply ? (
                <LinkButton href={`/candidate/jobs/${j.id}/apply`} size="lg">{app ? "Apply again" : "Apply"}</LinkButton>
              ) : app ? (
                <><StatusBadge status={app.status} /><Link href={`/candidate/applications#${app.id}`} className="kv-link text-[14px]">View your application</Link></>
              ) : (
                <Notice tone="amber">This role is closed.</Notice>
              )}
            </div>
            {c.profile.status === "draft" && canApply && <p className="mt-3 text-[13px] text-amber-ink">Finish your profile before applying.</p>}
          </Card>
          <Card className="p-5 sm:p-7">
            <h2 className="font-display text-[18px] font-bold">About the role</h2>
            <p className="mt-2 whitespace-pre-wrap text-[14.5px] leading-relaxed">{j.description}</p>
            <h3 className="mt-6 font-display text-[16px] font-bold">What you&apos;ll do</h3>
            <ul className="mt-2 flex list-disc flex-col gap-1.5 pl-5 text-[14.5px] leading-relaxed marker:text-ink-soft">
              {j.responsibilities.split("\n").map((r) => r.replace(/^[-•*]\s*/, "").trim()).filter(Boolean).map((r, i) => <li key={i}>{r}</li>)}
            </ul>
            {reqs.length > 0 && (
              <>
                <h3 className="mt-6 font-display text-[16px] font-bold">What&apos;s needed</h3>
                <ul className="mt-2 flex flex-wrap gap-1.5">
                  {reqs.map((r) => <Chip key={r.id}>{r.name} <span className="ml-1 text-[11px] text-ink-soft">{r.required ? "required" : "nice to have"}</span></Chip>)}
                </ul>
              </>
            )}
          </Card>
        </div>
        <aside>
          <Card className="p-5 sm:p-6 xl:sticky xl:top-24">
            <h2 className="mb-4 font-display text-[18px] font-bold">Why this may suit you</h2>
            {match ? <MatchExplanation match={match} perspective="candidate" candidateName={c.profile.full_name} companyName={co.name} jobTitle={j.title} /> : <p className="text-[14px] text-ink-muted">This company hasn&apos;t shared its Workplace DNA yet.</p>}
          </Card>
        </aside>
      </div>
    </>
  );
}
