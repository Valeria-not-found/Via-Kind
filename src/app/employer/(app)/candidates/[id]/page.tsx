import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Bookmark, MessageCircle } from "lucide-react";
import { requireEmployer } from "@/server/auth/session";
import { getFullCandidate } from "@/server/repo/candidates";
import { getCompany, listJobs } from "@/server/repo/companies";
import { employerAccess, listApplicationsForCompany, logAccess } from "@/server/repo/applications";
import { matchWithCandidate } from "@/server/repo/matching";
import { getDb } from "@/server/db";
import { Button, Card, Notice, Select } from "@/components/ui";
import { StatusBadge } from "@/components/status";
import { ProfileView } from "@/components/candidate/profile-view";
import { MatchExplanation } from "@/components/match";
import { startConversationAction, toggleSavedCandidateAction } from "@/app/actions/employer";

export const metadata = { title: "Candidate" };

export default async function EmployerCandidatePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ job?: string }> }) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const user = await requireEmployer();
  const access = await employerAccess(user.companyId, id);
  if (!access) notFound();
  const c = (await getFullCandidate(id))!;
  const company = (await getCompany(user.companyId))!;
  const apps = (await listApplicationsForCompany(company.id)).filter((a) => a.candidate_id === id);
  const jobs = await listJobs(company.id, { includeDraft: true });
  const jobId = jobs.find((j) => j.id === sp.job)?.id ?? apps[0]?.job_id ?? null;
  const job = jobs.find((j) => j.id === jobId);
  const match = await matchWithCandidate(c, company.id, jobId);
  const isSaved = !!await getDb().get("SELECT 1 FROM saved_candidates WHERE company_id = ? AND candidate_id = ?", company.id, id);
  await logAccess(user.id, company.id, id, access.applicant ? "viewed_application_profile" : "viewed_profile");
  const conv = await getDb().get<{ id: string }>("SELECT id FROM conversations WHERE company_id = ? AND candidate_id = ? ORDER BY last_message_at DESC LIMIT 1", company.id, id);

  return (
    <>
      <Link href={job ? `/employer/jobs/${job.id}` : "/employer/candidates"} className="mb-5 inline-flex items-center gap-1.5 text-[13.5px] text-ink-muted hover:text-navy"><ArrowLeft className="size-4" aria-hidden /> Back</Link>
      <div className="grid gap-6 xl:grid-cols-[1fr_400px]">
        <div className="order-2 xl:order-1">
          <ProfileView c={c} mode="employer" allowed={access.allowed} />
          <p className="mt-4 text-[12.5px] text-ink-muted">
            {access.applicant ? "You see the sections this candidate chose to share with their application" : "You see the sections this candidate made visible"}
            . Individual questionnaire answers are never shown. Your access is recorded and visible to the candidate.
          </p>
        </div>
        <aside className="order-1 flex flex-col gap-4 xl:order-2">
          <Card className="flex flex-col gap-3 p-5">
            <div className="flex flex-wrap gap-2">
              <form action={toggleSavedCandidateAction}>
                <input type="hidden" name="candidateId" value={id} />
                <Button variant="secondary" size="sm" aria-pressed={isSaved}><Bookmark className={isSaved ? "size-4 fill-current text-blue" : "size-4"} aria-hidden /> {isSaved ? "Saved" : "Save"}</Button>
              </form>
              {conv ? (
                <Link href={`/employer/messages/${conv.id}`} className="inline-flex h-9 items-center gap-2 rounded-full bg-navy px-4 text-[13.5px] font-semibold text-ivory hover:bg-navy-80"><MessageCircle className="size-4" aria-hidden /> Open conversation</Link>
              ) : null}
            </div>
            {!conv && (
              <form action={startConversationAction} className="flex flex-col gap-2">
                <input type="hidden" name="candidateId" value={id} />
                {apps[0] && <input type="hidden" name="applicationId" value={apps[0].id} />}
                {jobId && <input type="hidden" name="jobId" value={jobId} />}
                <label htmlFor="intro" className="text-[13px] font-semibold">Send a message</label>
                <textarea id="intro" name="message" rows={3} maxLength={2000} className="rounded-[10px] border border-line-strong bg-white px-3 py-2 text-[14px]" placeholder={`Hi ${c.profile.full_name.split(" ")[0]}, we came across your profile…`} />
                <Button size="sm" className="self-end"><MessageCircle className="size-4" aria-hidden /> Send</Button>
              </form>
            )}
            {apps.length > 0 && (
              <div className="border-t border-line pt-3">
                <p className="text-[12.5px] font-semibold uppercase tracking-wide text-ink-soft">Applications to {company.name}</p>
                <ul className="mt-2 flex flex-col gap-1">
                  {apps.map((a) => (
                    <li key={a.id}>
                      <Link href={`/employer/applications/${a.id}`} className="-mx-2 flex items-center justify-between gap-2 rounded-[8px] px-2 py-1.5 text-[13.5px] hover:bg-ivory">
                        {a.job_title} <StatusBadge status={a.status} />
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </Card>

          <Card className="p-5">
            <form method="get" className="mb-4 flex items-end gap-2">
              <label className="flex flex-1 flex-col gap-1 text-[12.5px] font-medium">Compatibility with
                <Select name="job" defaultValue={jobId ?? ""}>
                  <option value="">Company culture</option>
                  {jobs.map((j) => <option key={j.id} value={j.id}>{j.title}</option>)}
                </Select>
              </label>
              <Button type="submit" variant="secondary" size="sm">Show</Button>
            </form>
            {match ? (
              <MatchExplanation match={match} perspective="employer" candidateName={c.profile.full_name} companyName={company.name} jobTitle={job?.title} hideDimensionDetail={!access.allowed.has("working_style")} />
            ) : (
              <p className="text-[13.5px] text-ink-muted">Complete your Workplace DNA to see compatibility.</p>
            )}
          </Card>
          <Notice tone="lavender">Compatibility information supports your judgement. It is not a hiring decision and doesn&apos;t replace a conversation.</Notice>
        </aside>
      </div>
    </>
  );
}
