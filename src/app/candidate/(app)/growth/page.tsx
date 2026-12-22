import { CalendarCheck, Lock, Trash2 } from "lucide-react";
import { requireCandidate } from "@/server/auth/session";
import { getCandidateRow } from "@/server/repo/candidates";
import { getCompany } from "@/server/repo/companies";
import { getDb } from "@/server/db";
import { Badge, Button, Card, LinkButton, Notice, PageHeader, SectionTitle } from "@/components/ui";
import { setCheckinRemindersAction, unshareCheckinAction, updatePersonalGoalAction } from "@/app/actions/candidate-app";
import { AddGoalForm } from "@/components/candidate/goal-form";
import { CHECKIN_PERIOD_LABEL, CHECKIN_QUESTIONS } from "@/content/checkin";

export const metadata = { title: "Growth" };

export default async function GrowthPage({ searchParams }: { searchParams: Promise<{ done?: string }> }) {
  const { done } = await searchParams;
  const user = await requireCandidate();
  const p = (await getCandidateRow(user.candidateId))!;
  const db = getDb();
  const company = p.employer_company_id ? await getCompany(p.employer_company_id) : undefined;
  const period = new Date().toISOString().slice(0, 7);
  const checkins = await db.all<{ id: string; period: string; answers_json: string; private_note: string | null; shared_summary: string | null; shared_at: string | null }>(
    "SELECT id, period, answers_json, private_note, shared_summary, shared_at FROM checkins WHERE candidate_id = ? ORDER BY period DESC",
    user.candidateId,
  );
  const goals = await db.all<{ id: string; title: string; progress: number; status: string }>("SELECT id, title, progress, status FROM personal_goals WHERE candidate_id = ? ORDER BY status = 'done', created_at", user.candidateId);
  const thisMonth = checkins.find((c) => c.period === period);
  const employed = p.employment_status === "employed";
  const scales = CHECKIN_QUESTIONS.filter((q) => q.type === "scale");

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Growth" description={company ? `Your private space while working at ${company.name}.` : "Your private space for development."} />
      {done && <Notice tone="sage" className="mb-6" title="Check-in saved">Thank you. It&apos;s private to you{checkins.find((c) => c.period === done)?.shared_summary ? ", apart from the note you chose to share" : ""}.</Notice>}
      {!employed && <Notice className="mb-6">Monthly check-ins are offered while you&apos;re employed. <LinkButton href="/candidate/settings#status-h" variant="ghost" size="sm">Update your situation</LinkButton></Notice>}

      {employed && (
        <Card className="mb-8 flex flex-col gap-4 bg-sage/50 p-6 sm:flex-row sm:items-center">
          <CalendarCheck className="size-8 text-sage-ink" aria-hidden />
          <div className="flex-1">
            <h2 className="font-display text-[18px] font-bold">{thisMonth ? `${CHECKIN_PERIOD_LABEL(period)} check-in done` : `Your ${CHECKIN_PERIOD_LABEL(period)} check-in`}</h2>
            <p className="text-[14px] text-ink-muted">Seven short, optional questions. No score. Private by default.</p>
          </div>
          <LinkButton href="/candidate/growth/checkin" variant={thisMonth ? "secondary" : "primary"}>{thisMonth ? "Edit" : "Start"}</LinkButton>
        </Card>
      )}

      <section aria-labelledby="goals-h" className="mb-10">
        <SectionTitle id="goals-h">Personal goals</SectionTitle>
        <Card className="divide-y divide-line">
          {goals.map((g) => (
            <div key={g.id} className="flex flex-col gap-2 px-5 py-4 sm:flex-row sm:items-center">
              <div className="min-w-0 flex-1">
                <p className={`text-[14.5px] font-medium ${g.status === "done" ? "text-ink-muted line-through" : ""}`}>{g.title}</p>
                <div className="mt-1.5 h-1.5 max-w-xs overflow-hidden rounded-full bg-line" role="progressbar" aria-valuenow={g.progress} aria-valuemin={0} aria-valuemax={100} aria-label={`${g.title} progress`}>
                  <div className="h-full rounded-full bg-sage-ink" style={{ width: `${g.progress}%` }} />
                </div>
              </div>
              <form action={updatePersonalGoalAction} className="flex items-center gap-2">
                <input type="hidden" name="goalId" value={g.id} />
                <label className="sr-only" htmlFor={`prog-${g.id}`}>Progress for {g.title}</label>
                <select id={`prog-${g.id}`} name="progress" defaultValue={String(g.progress - (g.progress % 25))} className="h-9 rounded-[8px] border border-line-strong bg-white px-2 text-[13px]">
                  {[0, 25, 50, 75, 100].map((n) => <option key={n} value={n}>{n === 100 ? "Done" : `${n}%`}</option>)}
                </select>
                <Button variant="secondary" size="sm">Update</Button>
              </form>
              <form action={updatePersonalGoalAction}>
                <input type="hidden" name="goalId" value={g.id} />
                <input type="hidden" name="remove" value="1" />
                <button className="rounded-md p-2 text-ink-soft hover:bg-rose-soft hover:text-rose-ink" aria-label={`Remove goal: ${g.title}`}><Trash2 className="size-4" aria-hidden /></button>
              </form>
            </div>
          ))}
          <div className="px-5 py-4"><AddGoalForm /></div>
        </Card>
      </section>

      <section aria-labelledby="hist-h" className="mb-10">
        <SectionTitle id="hist-h">Your check-ins <span className="ml-2 inline-flex items-center gap-1 text-[12px] font-normal text-ink-muted"><Lock className="size-3" aria-hidden /> only you</span></SectionTitle>
        {checkins.length === 0 ? <p className="text-[14px] text-ink-muted">No check-ins yet.</p> : (
          <div className="flex flex-col gap-3">
            {checkins.map((ci) => {
              const a = JSON.parse(ci.answers_json) as Record<string, string | number>;
              return (
                <Card key={ci.id} className="p-5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-semibold">{CHECKIN_PERIOD_LABEL(ci.period)}</h3>
                    {ci.shared_summary ? <Badge tone="blue">Note shared</Badge> : <Badge>Private</Badge>}
                  </div>
                  <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 text-[13px] sm:grid-cols-3">
                    {scales.map((q) => a[q.id] != null && (
                      <div key={q.id} className="flex justify-between gap-2"><dt className="text-ink-muted">{q.id === "aligned" ? "Alignment" : q.id === "autonomy" ? "Independence" : q.id === "learning" ? "Learning" : q.id === "environment" ? "Environment" : "Support"}</dt><dd className="font-semibold">{a[q.id]}/5</dd></div>
                    ))}
                  </dl>
                  {a.skill && <p className="mt-2 text-[13px]"><span className="text-ink-muted">Next skill: </span>{a.skill}</p>}
                  {ci.private_note && <p className="mt-2 rounded-[10px] bg-ivory p-3 text-[13px] italic ring-1 ring-line">{ci.private_note}</p>}
                  {ci.shared_summary && (
                    <div className="mt-3 flex flex-col gap-2 rounded-[10px] bg-blue-soft p-3 text-[13px] sm:flex-row sm:items-start">
                      <p className="flex-1"><span className="font-semibold">Shared with {company?.name ?? "your employer"}: </span>{ci.shared_summary}</p>
                      <form action={unshareCheckinAction}><input type="hidden" name="checkinId" value={ci.id} /><button className="text-[12.5px] text-blue hover:underline">Stop sharing</button></form>
                    </div>
                  )}
                </Card>
              );
            })}
          </div>
        )}
      </section>

      {employed && (
        <Card className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center">
          <div className="flex-1">
            <p className="font-semibold">Monthly reminders</p>
            <p className="text-[13px] text-ink-muted">{p.checkin_reminders ? "On: you get one in-app reminder a month." : "Off: no reminders. You can still check in whenever you like."}</p>
          </div>
          <form action={setCheckinRemindersAction}>
            <input type="hidden" name="on" value={p.checkin_reminders ? "0" : "1"} />
            <Button variant="secondary" size="sm">{p.checkin_reminders ? "Turn off" : "Turn on"}</Button>
          </form>
        </Card>
      )}
    </div>
  );
}
