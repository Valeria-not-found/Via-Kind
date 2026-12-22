import Link from "next/link";
import { Plus } from "lucide-react";
import { requireEmployer } from "@/server/auth/session";
import { listJobs } from "@/server/repo/companies";
import { getDb } from "@/server/db";
import { Badge, Card, EmptyState, LinkButton, PageHeader } from "@/components/ui";
import { setJobStatusAction } from "@/app/actions/employer";
import { EMPLOYMENT_TYPE_LABEL, WORK_ARRANGEMENT_LABEL, type EmploymentType } from "@/lib/matching/dimensions";
import { formatDate } from "@/lib/format";

export const metadata = { title: "Jobs" };

const STATUS_TONE = { open: "sage", draft: "neutral", closed: "rose" } as const;
const STATUS_TEXT = { open: "Open", draft: "Draft", closed: "Closed" } as const;

export default async function JobsPage() {
  const user = await requireEmployer();
  const jobs = await listJobs(user.companyId, { includeClosed: true, includeDraft: true });
  const counts = new Map(
    (await getDb()
      .all<{ job_id: string; n: number; fresh: number }>("SELECT job_id, COUNT(*) AS n, COUNT(*) FILTER (WHERE status = 'submitted') AS fresh FROM applications WHERE status != 'withdrawn' GROUP BY job_id"))
      .map((r) => [r.job_id, r]),
  );
  return (
    <>
      <PageHeader title="Jobs" description="Each role can have its own working requirements on top of your Workplace DNA." actions={<LinkButton href="/employer/jobs/new"><Plus className="size-4" aria-hidden /> New role</LinkButton>} />
      {jobs.length === 0 ? (
        <EmptyState title="No roles yet" action={<LinkButton href="/employer/jobs/new">Create your first role</LinkButton>}>Publishing a role makes your company visible to candidates.</EmptyState>
      ) : (
        <Card className="divide-y divide-line">
          {jobs.map((j) => {
            const c = counts.get(j.id);
            return (
              <div key={j.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link href={`/employer/jobs/${j.id}`} className="font-display text-[16px] font-bold hover:text-blue">{j.title}</Link>
                    <Badge tone={STATUS_TONE[j.status]}>{STATUS_TEXT[j.status]}</Badge>
                  </div>
                  <p className="text-[13px] text-ink-muted">
                    {j.location} · {WORK_ARRANGEMENT_LABEL[j.work_arrangement]} · {EMPLOYMENT_TYPE_LABEL[j.employment_type as EmploymentType]} · updated {formatDate(j.updated_at)}
                  </p>
                </div>
                <Link href={`/employer/applications?job=${j.id}`} className="text-[13.5px] text-ink-muted hover:text-navy">
                  <span className="font-semibold text-navy">{c?.n ?? 0}</span> applications{c?.fresh ? <span className="ml-1 text-blue">({c.fresh} new)</span> : null}
                </Link>
                <div className="flex gap-2">
                  <LinkButton href={`/employer/jobs/${j.id}/edit`} variant="secondary" size="sm">Edit</LinkButton>
                  <form action={setJobStatusAction}>
                    <input type="hidden" name="jobId" value={j.id} />
                    <input type="hidden" name="status" value={j.status === "open" ? "closed" : "open"} />
                    <button type="submit" className="h-9 rounded-full px-3 text-[13px] font-medium text-ink-muted hover:bg-navy/5 hover:text-navy">{j.status === "open" ? "Close" : "Publish"}</button>
                  </form>
                </div>
              </div>
            );
          })}
        </Card>
      )}
    </>
  );
}
