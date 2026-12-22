import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, MessageCircle } from "lucide-react";
import { requireEmployer } from "@/server/auth/session";
import { getApplication, getSharedSections, getStatusHistory, logAccess, markViewed } from "@/server/repo/applications";
import { getFullCandidate } from "@/server/repo/candidates";
import { getCompany } from "@/server/repo/companies";
import { matchWithCandidate } from "@/server/repo/matching";
import { Button, Card, Notice, Select } from "@/components/ui";
import { StatusBadge, StatusTrack } from "@/components/status";
import { ProfileView } from "@/components/candidate/profile-view";
import { MatchExplanation } from "@/components/match";
import { setApplicationStatusAction, startConversationAction } from "@/app/actions/employer";
import { EMPLOYER_SETTABLE, SECTION_LABEL, STATUS_LABEL } from "@/content/sections";
import { formatDateTime } from "@/lib/format";

export const metadata = { title: "Application" };

export default async function ApplicationDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireEmployer();
  let app = await getApplication(id);
  if (!app || app.company_id !== user.companyId) notFound();
  await markViewed(app.id, user.companyId, user.id);
  app = (await getApplication(id))!;
  const c = await getFullCandidate(app.candidate_id);
  if (!c) notFound();
  const company = (await getCompany(user.companyId))!;
  const shared = new Set(await getSharedSections(app.id));
  const withdrawn = app.status === "withdrawn";
  if (!withdrawn) await logAccess(user.id, company.id, c.profile.id, "viewed_application");
  const history = await getStatusHistory(app.id);
  const match = withdrawn ? null : await matchWithCandidate(c, company.id, app.job_id);
  const final = withdrawn || app.status === "accepted";

  return (
    <>
      <Link href="/employer/applications" className="mb-5 inline-flex items-center gap-1.5 text-[13.5px] text-ink-muted hover:text-navy"><ArrowLeft className="size-4" aria-hidden /> Applications</Link>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="kv-eyebrow">{app.job_title}</p>
          <h1 className="mt-1 font-display text-[28px] font-bold">{app.candidate_name}</h1>
          <p className="mt-1 flex items-center gap-2 text-[13.5px] text-ink-muted">Applied {formatDateTime(app.created_at)} <StatusBadge status={app.status} /></p>
        </div>
        {!withdrawn && (
          app.conversation_id ? (
            <Link href={`/employer/messages/${app.conversation_id}`} className="inline-flex h-10 items-center gap-2 rounded-full bg-navy px-5 text-[14px] font-semibold text-ivory hover:bg-navy-80"><MessageCircle className="size-4" aria-hidden /> Open conversation</Link>
          ) : (
            <form action={startConversationAction}>
              <input type="hidden" name="candidateId" value={app.candidate_id} />
              <input type="hidden" name="applicationId" value={app.id} />
              <Button><MessageCircle className="size-4" aria-hidden /> Message {app.candidate_name.split(" ")[0]}</Button>
            </form>
          )
        )}
      </div>

      {withdrawn ? (
        <Notice tone="amber" title="Application withdrawn">The candidate withdrew this application. Their shared profile information is no longer available to you.</Notice>
      ) : (
        <div className="grid gap-6 xl:grid-cols-[1fr_400px]">
          <div className="order-2 flex flex-col gap-4 xl:order-1">
            {app.cover_note && (
              <Card className="p-5 sm:p-6">
                <h2 className="font-display text-[16px] font-bold">Note from {app.candidate_name.split(" ")[0]}</h2>
                <p className="mt-2 whitespace-pre-wrap text-[14.5px] leading-relaxed">{app.cover_note}</p>
              </Card>
            )}
            <ProfileView c={c} mode="employer" allowed={shared} />
            <p className="text-[12.5px] text-ink-muted">Shared with this application: {[...shared].map((s) => SECTION_LABEL[s]).join(", ")}. Individual questionnaire answers are never shared.</p>
          </div>
          <aside className="order-1 flex flex-col gap-4 xl:order-2">
            <Card className="p-5">
              <h2 className="font-display text-[16px] font-bold">Status</h2>
              <div className="mt-3"><StatusTrack status={app.status} /></div>
              {!final && (
                <form action={setApplicationStatusAction} className="mt-4 flex flex-col gap-2">
                  <input type="hidden" name="applicationId" value={app.id} />
                  <label htmlFor="status" className="text-[12.5px] font-medium">Update status</label>
                  <Select id="status" name="status" defaultValue={app.status}>
                    {EMPLOYER_SETTABLE.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
                  </Select>
                  <label htmlFor="note" className="text-[12.5px] font-medium">Note to candidate <span className="font-normal text-ink-soft">(optional, visible to them)</span></label>
                  <textarea id="note" name="note" rows={2} maxLength={500} className="rounded-[10px] border border-line-strong bg-white px-3 py-2 text-[14px]" />
                  <Button size="sm" className="self-end">Save status</Button>
                  <p className="text-[11.5px] text-ink-soft">The candidate is notified of every change. If you decide not to progress, they see “Not progressing”, never a score.</p>
                </form>
              )}
              <h3 className="mt-5 text-[12.5px] font-semibold uppercase tracking-wide text-ink-soft">History</h3>
              <ol className="mt-2 flex flex-col gap-1.5 text-[13px]">
                {history.map((h, i) => (
                  <li key={i} className="flex justify-between gap-2"><span>{STATUS_LABEL[h.status]}{h.note ? <span className="block text-[12px] text-ink-muted">“{h.note}”</span> : null}</span><span className="shrink-0 text-ink-soft">{formatDateTime(h.created_at)}</span></li>
                ))}
              </ol>
            </Card>
            {match && (
              <Card className="p-5">
                <MatchExplanation match={match} perspective="employer" candidateName={c.profile.full_name} companyName={company.name} jobTitle={app.job_title} hideDimensionDetail={!shared.has("working_style")} />
              </Card>
            )}
          </aside>
        </div>
      )}
    </>
  );
}
