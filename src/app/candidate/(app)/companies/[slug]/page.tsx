import { notFound } from "next/navigation";
import { requireCandidate } from "@/server/auth/session";
import { getCompany, getCompanyOpportunities, listCompanyPosts, listJobs, valuedValues } from "@/server/repo/companies";
import { getFullCandidate } from "@/server/repo/candidates";
import { matchWithCandidate } from "@/server/repo/matching";
import { CompanyAbout, CompanyHeader, PostGrid, ValuesVsReality } from "@/components/company/company-profile";
import { JobCard } from "@/components/candidate/job-card";
import { MatchFacets } from "@/components/match";
import { Card, SectionTitle } from "@/components/ui";
import { explainMatch } from "@/lib/matching/explain";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return { title: (await getCompany(slug))?.name ?? "Company" };
}

export default async function CompanyForCandidate({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const user = await requireCandidate();
  const co = await getCompany(slug);
  const c = (await getFullCandidate(user.candidateId))!;
  if (!co || (co.status !== "published" && c.profile.employer_company_id !== co.id)) notFound();
  const jobs = await listJobs(co.id);
  const v = await valuedValues(co.id);
  const cur = await valuedValues(co.id, "company_current");
  const culture = await matchWithCandidate(c, co.id, null);
  const jobMatches = await Promise.all(jobs.map((j) => matchWithCandidate(c, co.id, j.id)));
  const posts = await listCompanyPosts(co.id);
  const ex = culture && explainMatch(culture, { perspective: "candidate", candidateName: c.profile.full_name, companyName: co.name });
  return (
    <div className="flex flex-col gap-6">
      <CompanyHeader c={co} />
      {culture && ex && (
        <Card className="p-5 sm:p-6">
          <h2 className="font-display text-[17px] font-bold">How {co.name} may suit you</h2>
          <p className="mt-1 text-[13px] text-ink-muted">Against the company&apos;s culture overall. Each role can differ; open a role for its full explanation.</p>
          <div className="mt-4 grid gap-5 lg:grid-cols-[1fr_1fr]">
            <MatchFacets match={culture} />
            <ul className="flex flex-col gap-1.5 text-[14px]">
              {[...ex.alignments.slice(0, 2), ...ex.differences.slice(0, 1)].map((t, i) => <li key={i}>{t}</li>)}
            </ul>
          </div>
        </Card>
      )}
      <div className="grid gap-6 lg:grid-cols-2">
        <CompanyAbout c={co} opportunities={await getCompanyOpportunities(co.id)} />
        <ValuesVsReality valued={v.values} current={cur.values} importance={v.importance} note={co.reality_note} />
      </div>
      <section aria-labelledby="roles-h">
        <SectionTitle id="roles-h">Open roles</SectionTitle>
        {jobs.length === 0 ? <p className="text-[14px] text-ink-muted">No open roles right now.</p> : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {jobs.map((j, i) => {
              const m = jobMatches[i] ?? undefined;
              return <JobCard key={j.id} job={{ ...j, company_name: co.name, brand_color: co.brand_color }} match={m} />;
            })}
          </div>
        )}
      </section>
      <section aria-labelledby="posts-h">
        <SectionTitle id="posts-h">Posts</SectionTitle>
        <PostGrid posts={posts} color={co.brand_color} />
      </section>
    </div>
  );
}
