import Link from "next/link";
import { notFound } from "next/navigation";
import { Pencil, Sparkles, Sprout, Users } from "lucide-react";
import { requireEmployer } from "@/server/auth/session";
import { getCompany, getJob, getJobOpportunities, getRequirements } from "@/server/repo/companies";
import { loadPreferences } from "@/server/repo/candidates";
import { candidateMatchesForCompany, categoriseCandidates, type CandidateMatch } from "@/server/repo/recommendations";
import { listApplicationsForCompany } from "@/server/repo/applications";
import { getDb } from "@/server/db";
import { Avatar, Badge, Card, Chip, LinkButton, Notice, PageHeader, SectionTitle } from "@/components/ui";
import { StatusBadge } from "@/components/status";
import { CandidateCard } from "@/components/employer/candidate-card";
import { explainMatch } from "@/lib/matching/explain";
import { DIMENSIONS, EMPLOYMENT_TYPE_LABEL, EXPERIENCE_LEVEL_LABEL, GROWTH, IMPORTANCE_LABEL, WORK_ARRANGEMENT_LABEL, phraseFor, type DimensionKey, type EmploymentType, type ExperienceLevel } from "@/lib/matching/dimensions";
import { formatRelative, formatSalary } from "@/lib/format";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return { title: (await getJob(id))?.title ?? "Role" };
}

export default async function JobDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ created?: string; saved?: string }> }) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const user = await requireEmployer();
  const j = await getJob(id);
  if (!j || j.company_id !== user.companyId) notFound();
  const company = (await getCompany(user.companyId))!;
  const reqs = await getRequirements(j.id);
  const overrides = Object.entries(await loadPreferences("job", j.id)).filter(([, p]) => p?.value != null);
  const opps = await getJobOpportunities(j.id);
  const apps = await listApplicationsForCompany(company.id, j.id);
  const cats = categoriseCandidates(await candidateMatchesForCompany(company.id, j.id));
  const saved = new Set((await getDb().all<{ candidate_id: string }>("SELECT candidate_id FROM saved_candidates WHERE company_id = ?", company.id)).map((r) => r.candidate_id));
  const ex = (x: CandidateMatch) => explainMatch(x.match, { perspective: "employer", candidateName: x.candidate.profile.full_name, companyName: company.name, jobTitle: j.title });

  return (
    <>
      {sp.created && <Notice tone="sage" title={j.status === "open" ? "Your role is live" : "Saved as draft"} className="mb-6">{j.status === "open" ? "Candidates can now discover it. Recommendations below update as candidates complete their profiles." : "Publish it whenever you're ready."}</Notice>}
      {sp.saved && <Notice tone="sage" className="mb-6">Changes saved. Recommendations have been recalculated.</Notice>}
      <PageHeader
        eyebrow={<span className="flex items-center gap-2">Jobs <Badge tone={j.status === "open" ? "sage" : j.status === "draft" ? "neutral" : "rose"}>{j.status === "open" ? "Open" : j.status === "draft" ? "Draft" : "Closed"}</Badge></span>}
        title={j.title}
        description={`${j.location} · ${WORK_ARRANGEMENT_LABEL[j.work_arrangement]} · ${EMPLOYMENT_TYPE_LABEL[j.employment_type as EmploymentType]} · ${EXPERIENCE_LEVEL_LABEL[j.experience_level as ExperienceLevel]}${j.salary_min ? ` · ${formatSalary(j.salary_min, j.salary_max, j.salary_currency ?? undefined, j.salary_period ?? undefined)}` : ""}`}
        actions={<LinkButton href={`/employer/jobs/${j.id}/edit`} variant="secondary"><Pencil className="size-4" aria-hidden /> Edit role</LinkButton>}
      />

      <div className="grid gap-10 xl:grid-cols-[1fr_320px]">
        <div className="flex flex-col gap-10">
          <section aria-labelledby="recs">
            <SectionTitle id="recs">Recommended candidates</SectionTitle>
            <p className="-mt-2 mb-5 max-w-2xl text-[13.5px] text-ink-muted">
              Three separate kinds of compatibility, each explained. A candidate may appear in more than one. Candidates who meet your required qualifications are listed first; nobody is excluded automatically.
            </p>
            <form id="compare-form" action="/employer/candidates/compare" method="get" className="mb-5 flex items-center gap-3 rounded-[12px] border border-line bg-white px-4 py-2.5 text-[13px]">
              <input type="hidden" name="job" value={j.id} />
              <span className="flex-1 text-ink-muted">Tick “Compare” on two to four candidates to see their differences side by side.</span>
              <button type="submit" className="rounded-full bg-navy px-3.5 py-1.5 text-[12.5px] font-semibold text-ivory hover:bg-navy-80">Compare selected</button>
            </form>
            <div className="flex flex-col gap-9">
              <Row icon={<Users className="size-4" aria-hidden />} title="Strong direct matches" sub="Working preferences align with this role." items={cats.direct} explain={(x) => ex(x).alignments[0]} saved={saved} jobId={j.id} />
              <Row icon={<Sparkles className="size-4" aria-hidden />} title="Strong complementary matches" sub="Evidence they could strengthen a need your team documented." items={cats.complementary} explain={(x) => ex(x).complementary[0]} saved={saved} jobId={j.id} />
              <Row icon={<Sprout className="size-4" aria-hidden />} title="Strong developmental matches" sub="Their goals match the growth this role offers." items={cats.development} explain={(x) => ex(x).development[0]} saved={saved} jobId={j.id} />
            </div>
          </section>
        </div>

        <aside className="flex flex-col gap-6">
          <Card className="p-5">
            <h2 className="font-display text-[16px] font-bold">Applicants</h2>
            {apps.length === 0 ? (
              <p className="mt-2 text-[13.5px] text-ink-muted">No applications yet.</p>
            ) : (
              <ul className="mt-3 flex flex-col gap-1">
                {apps.map((a) => (
                  <li key={a.id}>
                    <Link href={`/employer/applications/${a.id}`} className="-mx-2 flex items-center gap-2.5 rounded-[10px] px-2 py-2 hover:bg-ivory">
                      <Avatar name={a.candidate_name} size={30} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13.5px] font-semibold">{a.candidate_name}</span>
                        <span className="text-[11.5px] text-ink-muted">{formatRelative(a.created_at)}</span>
                      </span>
                      <StatusBadge status={a.status} />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Card className="p-5">
            <h2 className="font-display text-[16px] font-bold">Requirements</h2>
            <ul className="mt-3 flex flex-wrap gap-1.5">
              {reqs.map((r) => <Chip key={r.id}>{r.name}{r.required ? <span className="ml-1 text-[11px] font-semibold text-rose-ink">required</span> : <span className="ml-1 text-[11px] text-ink-soft">preferred</span>}</Chip>)}
              {reqs.length === 0 && <li className="text-[13.5px] text-ink-muted">None listed.</li>}
            </ul>
            <h3 className="mt-5 text-[13.5px] font-semibold">Differs from company culture</h3>
            {overrides.length === 0 ? <p className="mt-1 text-[13px] text-ink-muted">No job-specific preferences; your Workplace DNA applies.</p> : (
              <ul className="mt-2 flex flex-col gap-1.5 text-[13px]">
                {overrides.map(([k, p]) => (
                  <li key={k}><span className="font-semibold">{DIMENSIONS[k as DimensionKey].label}:</span> {phraseFor(k as DimensionKey, p!.value!)} <span className="text-ink-soft">({IMPORTANCE_LABEL[p!.importance ?? "important"].toLowerCase()})</span></li>
                ))}
              </ul>
            )}
            {opps.length > 0 && (
              <>
                <h3 className="mt-5 text-[13.5px] font-semibold">Development offered</h3>
                <p className="mt-1 text-[13px] text-ink-muted">{opps.map((g) => GROWTH[g].offer).join(" · ")}</p>
              </>
            )}
          </Card>
        </aside>
      </div>
    </>
  );
}

function Row({ icon, title, sub, items, explain, saved, jobId }: { icon: React.ReactNode; title: string; sub: string; items: CandidateMatch[]; explain: (x: CandidateMatch) => string | undefined; saved: Set<string>; jobId: string }) {
  const hid = `rec-${title.split(" ")[1].toLowerCase()}`;
  return (
    <section aria-labelledby={hid}>
      <div className="mb-3 flex items-start gap-3">
        <span className="mt-0.5 flex size-8 items-center justify-center rounded-[9px] bg-white ring-1 ring-line">{icon}</span>
        <div>
          <h3 id={hid} className="font-display text-[17px] font-bold">{title} <span className="ml-1 text-[13px] font-medium text-ink-soft">{items.length}</span></h3>
          <p className="text-[13px] text-ink-muted">{sub}</p>
        </div>
      </div>
      {items.length === 0 ? (
        <p className="rounded-[12px] border border-dashed border-line-strong px-4 py-5 text-[13.5px] text-ink-muted">No candidates in this category right now.</p>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {items.slice(0, 6).map((x) => <CandidateCard key={x.candidate.profile.id} c={x.candidate} match={x.match} highlight={explain(x)} saved={saved.has(x.candidate.profile.id)} jobId={jobId} compareForm="compare-form" />)}
        </div>
      )}
    </section>
  );
}
