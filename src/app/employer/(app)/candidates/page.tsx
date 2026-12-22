import { requireEmployer } from "@/server/auth/session";
import { getCompany, listJobs } from "@/server/repo/companies";
import { candidateMatchesForCompany, categoriseCandidates, type CandidateMatch } from "@/server/repo/recommendations";
import { getDb } from "@/server/db";
import { Button, EmptyState, PageHeader, Select } from "@/components/ui";
import { CandidateCard } from "@/components/employer/candidate-card";
import { explainMatch } from "@/lib/matching/explain";
import { WORK_ARRANGEMENTS, WORK_ARRANGEMENT_LABEL } from "@/lib/matching/dimensions";

export const metadata = { title: "Candidates" };

type SP = { job?: string; type?: string; saved?: string; arrangement?: string; q?: string; qualified?: string };

export default async function CandidatesPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const user = await requireEmployer();
  const company = (await getCompany(user.companyId))!;
  const jobs = await listJobs(company.id, { includeDraft: true });
  const job = jobs.find((j) => j.id === sp.job) ?? null;
  const all = await candidateMatchesForCompany(company.id, job?.id ?? null);
  const saved = new Set((await getDb().all<{ candidate_id: string }>("SELECT candidate_id FROM saved_candidates WHERE company_id = ?", company.id)).map((r) => r.candidate_id));
  const cats = categoriseCandidates(all);
  const type = sp.type ?? "all";
  let list: CandidateMatch[] = type === "direct" ? cats.direct : type === "complementary" ? cats.complementary : type === "development" ? cats.development : [...all].sort((a, b) => a.candidate.profile.full_name.localeCompare(b.candidate.profile.full_name));
  if (sp.saved) list = list.filter((x) => saved.has(x.candidate.profile.id));
  if (sp.arrangement) list = list.filter((x) => !x.candidate.profile.work_arrangement || x.candidate.profile.work_arrangement === sp.arrangement || x.candidate.profile.work_arrangement === "flexible");
  if (sp.qualified && job) list = list.filter((x) => x.match.qualifications.status !== "missing_required");
  if (sp.q) {
    const q = sp.q.toLowerCase();
    list = list.filter((x) => [x.candidate.profile.full_name, x.candidate.profile.headline, x.candidate.profile.location, ...x.candidate.skills.map((s) => s.name)].some((v) => v?.toLowerCase().includes(q)));
  }
  const ex = (x: CandidateMatch) => {
    const e = explainMatch(x.match, { perspective: "employer", candidateName: x.candidate.profile.full_name, companyName: company.name, jobTitle: job?.title });
    return type === "complementary" ? e.complementary[0] : type === "development" ? e.development[0] : e.alignments[0] ?? e.complementary[0] ?? e.development[0];
  };

  return (
    <>
      <PageHeader title="Candidates" description="People who published their profile and are open to opportunities. Order is alphabetical unless you choose a recommendation type; there is no single ranking." />
      <form method="get" className="kv-card mb-6 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-[1.3fr_1fr_1fr_1fr_auto] lg:items-end">
        <label className="flex flex-col gap-1 text-[12.5px] font-medium">Compare against
          <Select name="job" defaultValue={job?.id ?? ""}>
            <option value="">Company culture (no specific role)</option>
            {jobs.map((j) => <option key={j.id} value={j.id}>{j.title}{j.status !== "open" ? ` (${j.status})` : ""}</option>)}
          </Select>
        </label>
        <label className="flex flex-col gap-1 text-[12.5px] font-medium">Recommendation type
          <Select name="type" defaultValue={type}>
            <option value="all">All candidates</option>
            <option value="direct">Strong direct</option>
            <option value="complementary">Strong complementary</option>
            <option value="development">Strong developmental</option>
          </Select>
        </label>
        <label className="flex flex-col gap-1 text-[12.5px] font-medium">Working arrangement
          <Select name="arrangement" defaultValue={sp.arrangement ?? ""}>
            <option value="">Any</option>
            {WORK_ARRANGEMENTS.map((w) => <option key={w} value={w}>{WORK_ARRANGEMENT_LABEL[w]}</option>)}
          </Select>
        </label>
        <label className="flex flex-col gap-1 text-[12.5px] font-medium">Search
          <input name="q" defaultValue={sp.q ?? ""} placeholder="Skill, location, name" className="h-10 rounded-[10px] border border-line-strong bg-white px-3 text-[14px]" />
        </label>
        <Button type="submit">Apply</Button>
        <div className="flex flex-wrap gap-4 text-[13px] sm:col-span-2 lg:col-span-5">
          <label className="flex items-center gap-2"><input type="checkbox" name="saved" value="1" defaultChecked={!!sp.saved} className="size-4 accent-[#5368D8]" /> Saved only</label>
          {job && <label className="flex items-center gap-2"><input type="checkbox" name="qualified" value="1" defaultChecked={!!sp.qualified} className="size-4 accent-[#5368D8]" /> Meets required qualifications</label>}
        </div>
      </form>

      <form id="compare-form" action="/employer/candidates/compare" method="get" className="mb-5 flex items-center gap-3 text-[13px]">
        {job && <input type="hidden" name="job" value={job.id} />}
        <p className="flex-1 text-ink-muted">{list.length} {list.length === 1 ? "candidate" : "candidates"}</p>
        <button type="submit" className="rounded-full border border-line-strong bg-white px-3.5 py-1.5 font-semibold hover:border-navy/30">Compare selected</button>
      </form>

      {list.length === 0 ? (
        <EmptyState title="No candidates match these filters">Try another recommendation type or remove a filter.</EmptyState>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {list.map((x) => <CandidateCard key={x.candidate.profile.id} c={x.candidate} match={x.match} highlight={ex(x)} saved={saved.has(x.candidate.profile.id)} jobId={job?.id} compareForm="compare-form" />)}
        </div>
      )}
    </>
  );
}
