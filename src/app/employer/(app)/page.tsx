import Link from "next/link";
import { ArrowRight, CalendarDays, Sparkles, Sprout, Users } from "lucide-react";
import { requireEmployer } from "@/server/auth/session";
import { getCompany, listJobs } from "@/server/repo/companies";
import { listApplicationsForCompany } from "@/server/repo/applications";
import { candidateMatchesForCompany, categoriseCandidates, type CandidateMatch } from "@/server/repo/recommendations";
import { listConversations, upcomingInterviews } from "@/server/repo/messaging";
import { getDb } from "@/server/db";
import { Badge, Card, EmptyState, LinkButton, Notice, PageHeader, ProgressBar, SectionTitle, Stat, Avatar } from "@/components/ui";
import { StatusBadge } from "@/components/status";
import { CandidateCard } from "@/components/employer/candidate-card";
import { EMPLOYER_STEPS } from "@/content/onboarding";
import { explainMatch, firstName } from "@/lib/matching/explain";
import { formatDateTime, formatRelative } from "@/lib/format";

export const metadata = { title: "Overview" };

export default async function EmployerOverview({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const user = await requireEmployer();
  const company = (await getCompany(user.companyId))!;
  const jobs = await listJobs(company.id, { includeDraft: true });
  const openJobs = jobs.filter((j) => j.status === "open");
  const apps = await listApplicationsForCompany(company.id);
  const newApps = apps.filter((a) => a.status === "submitted");
  const reviewing = apps.filter((a) => a.status === "viewed" || a.status === "in_review");
  const interviews = await upcomingInterviews(company.id);
  const unread = (await listConversations(user)).filter((c) => c.unread > 0).length;
  const setupDone = company.onboarding_step >= 7 || openJobs.length > 0;
  const cats = setupDone ? categoriseCandidates(await candidateMatchesForCompany(company.id, openJobs[0]?.id ?? null)) : null;
  const saved = new Set((await getDb().all<{ candidate_id: string }>("SELECT candidate_id FROM saved_candidates WHERE company_id = ?", company.id)).map((r) => r.candidate_id));
  const sharedNotes = await getDb().all<{ id: string; full_name: string; period: string; shared_summary: string; shared_at: string }>(
    `SELECT ci.id, u.full_name, ci.period, ci.shared_summary, ci.shared_at FROM checkins ci JOIN candidate_profiles p ON p.id = ci.candidate_id JOIN users u ON u.id = p.user_id
      WHERE ci.shared_with_company_id = ? AND ci.shared_summary IS NOT NULL ORDER BY ci.shared_at DESC LIMIT 5`,
    company.id,
  );
  const ex = (x: CandidateMatch) => explainMatch(x.match, { perspective: "employer", candidateName: x.candidate.profile.full_name, companyName: company.name });

  return (
    <>
      <PageHeader eyebrow={company.name} title={`Welcome back, ${firstName(user.fullName)}.`} description="Recommendations are explained, never ranked by a single score. Hiring decisions remain yours." />
      {error === "forbidden" && <Notice tone="rose" className="mb-6">Your role can view but not edit company information. Ask an owner or admin for access.</Notice>}

      {!setupDone && (
        <Card className="mb-8 grid gap-6 p-6 sm:grid-cols-[1fr_auto] sm:items-center">
          <div>
            <Badge tone="blue">Setup in progress</Badge>
            <h2 className="mt-3 font-display text-[20px] font-bold">Finish setting up {company.name}</h2>
            <p className="mt-1 text-[14px] text-ink-muted">Step {Math.min(company.onboarding_step, EMPLOYER_STEPS.length)} of {EMPLOYER_STEPS.length}. Candidates see your company once you publish your first role.</p>
            <ProgressBar value={Math.round(((Math.min(company.onboarding_step, 7) - 1) / EMPLOYER_STEPS.length) * 100)} label="Setup progress" className="mt-4 max-w-md" />
          </div>
          <LinkButton size="lg" href={`/employer/onboarding/${EMPLOYER_STEPS[Math.min(company.onboarding_step, EMPLOYER_STEPS.length) - 1].slug}`}>Continue <ArrowRight className="size-4" aria-hidden /></LinkButton>
        </Card>
      )}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <Stat label="Active jobs" value={openJobs.length} href="/employer/jobs" />
        <Stat label="New applications" value={newApps.length} href="/employer/applications?status=submitted" />
        <Stat label="Awaiting review" value={reviewing.length} href="/employer/applications?status=review" />
        <Stat label="Upcoming interviews" value={interviews.length} href="#interviews" />
        <Stat label="Unread conversations" value={unread} href="/employer/messages" />
        <Stat label="Saved candidates" value={saved.size} href="/employer/candidates?saved=1" />
      </div>

      <div className="mt-10 grid gap-10 xl:grid-cols-[1fr_340px]">
        <div className="flex flex-col gap-10">
          <section aria-labelledby="recent">
            <SectionTitle id="recent" action={<Link href="/employer/applications" className="kv-link text-[13.5px]">All applications</Link>}>Recent applications</SectionTitle>
            {apps.length === 0 ? (
              <EmptyState title="No applications yet">Applications appear here when candidates apply to your roles.</EmptyState>
            ) : (
              <Card className="divide-y divide-line">
                {apps.slice(0, 5).map((a) => (
                  <Link key={a.id} href={`/employer/applications/${a.id}`} className="flex items-center gap-3 px-5 py-3.5 hover:bg-ivory/60">
                    <Avatar name={a.candidate_name} size={36} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold">{a.candidate_name}</p>
                      <p className="truncate text-[13px] text-ink-muted">{a.job_title} · {formatRelative(a.updated_at)}</p>
                    </div>
                    <StatusBadge status={a.status} />
                  </Link>
                ))}
              </Card>
            )}
          </section>

          {cats && openJobs[0] && (
            <section aria-labelledby="recs">
              <SectionTitle id="recs" action={<Link href={`/employer/jobs/${openJobs[0].id}`} className="kv-link text-[13.5px]">All for this role</Link>}>
                Recommended for <span className="text-blue">{openJobs[0].title}</span>
              </SectionTitle>
              <div className="flex flex-col gap-8">
                <RecRow icon={<Users className="size-4" aria-hidden />} title="Strong direct matches" items={cats.direct.slice(0, 2)} explain={(x) => ex(x).alignments[0]} saved={saved} jobId={openJobs[0].id} />
                <RecRow icon={<Sparkles className="size-4" aria-hidden />} title="Strong complementary matches" items={cats.complementary.slice(0, 2)} explain={(x) => ex(x).complementary[0]} saved={saved} jobId={openJobs[0].id} />
                <RecRow icon={<Sprout className="size-4" aria-hidden />} title="Strong developmental matches" items={cats.development.slice(0, 2)} explain={(x) => ex(x).development[0]} saved={saved} jobId={openJobs[0].id} />
              </div>
            </section>
          )}
        </div>

        <aside className="flex flex-col gap-6">
          <section id="interviews" aria-labelledby="int-h">
            <SectionTitle id="int-h">Upcoming interviews</SectionTitle>
            {interviews.length === 0 ? (
              <p className="rounded-[12px] border border-dashed border-line-strong px-4 py-5 text-[13.5px] text-ink-muted">No interviews scheduled. Invite candidates from a conversation.</p>
            ) : (
              <Card className="divide-y divide-line">
                {interviews.map((i) => (
                  <Link key={i.id} href={`/employer/messages/${i.conversation_id}`} className="flex gap-3 px-4 py-3 hover:bg-ivory/60">
                    <CalendarDays className="mt-0.5 size-5 text-blue" aria-hidden />
                    <div className="min-w-0">
                      <p className="truncate text-[14px] font-semibold">{i.candidate_name}</p>
                      <p className="text-[12.5px] text-ink-muted">{formatDateTime(i.meta.when)}</p>
                      <p className="mt-1"><Badge tone={i.meta.status === "accepted" ? "sage" : "amber"}>{i.meta.status === "accepted" ? "Confirmed" : "Awaiting reply"}</Badge></p>
                    </div>
                  </Link>
                ))}
              </Card>
            )}
          </section>
          {sharedNotes.length > 0 && (
            <section aria-labelledby="notes-h">
              <SectionTitle id="notes-h">Shared by employees</SectionTitle>
              <Card className="divide-y divide-line">
                {sharedNotes.map((n) => (
                  <div key={n.id} className="px-4 py-3">
                    <p className="text-[13.5px] font-semibold">{n.full_name} <span className="font-normal text-ink-soft">· {formatRelative(n.shared_at)}</span></p>
                    <p className="mt-1 text-[13.5px] text-navy-80">“{n.shared_summary}”</p>
                  </div>
                ))}
              </Card>
              <p className="mt-2 text-[12px] text-ink-muted">Employees chose to share these notes. Their check-in answers stay private, and there are no scores.</p>
            </section>
          )}
          <Notice tone="lavender" title="How recommendations work">
            Direct, complementary and developmental compatibility are shown separately. Unanswered questions are treated as unknown, not as disagreement, and protected characteristics are never used. <Link href="/employer/dna" className="kv-link">Review your Workplace DNA</Link>
          </Notice>
        </aside>
      </div>
    </>
  );
}

function RecRow({ icon, title, items, explain, saved, jobId }: { icon: React.ReactNode; title: string; items: CandidateMatch[]; explain: (x: CandidateMatch) => string | undefined; saved: Set<string>; jobId: string }) {
  return (
    <div>
      <h3 className="mb-3 flex items-center gap-2 text-[14.5px] font-semibold"><span className="flex size-7 items-center justify-center rounded-[8px] bg-white ring-1 ring-line">{icon}</span>{title}</h3>
      {items.length === 0 ? (
        <p className="text-[13.5px] text-ink-muted">No candidates in this category yet.</p>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {items.map((x) => <CandidateCard key={x.candidate.profile.id} c={x.candidate} match={x.match} highlight={explain(x)} saved={saved.has(x.candidate.profile.id)} jobId={jobId} />)}
        </div>
      )}
    </div>
  );
}
