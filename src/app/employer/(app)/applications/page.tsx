import Link from "next/link";
import { requireEmployer } from "@/server/auth/session";
import { listApplicationsForCompany } from "@/server/repo/applications";
import { listJobs } from "@/server/repo/companies";
import { Avatar, Card, EmptyState, PageHeader } from "@/components/ui";
import { StatusBadge } from "@/components/status";
import { formatDate, formatRelative } from "@/lib/format";
import { clsx } from "clsx";

export const metadata = { title: "Applications" };

const FILTERS = [
  { key: "all", label: "All", match: () => true },
  { key: "submitted", label: "New", match: (s: string) => s === "submitted" },
  { key: "review", label: "In review", match: (s: string) => s === "viewed" || s === "in_review" },
  { key: "interview", label: "Interviewing", match: (s: string) => s === "interview_requested" },
  { key: "offer", label: "Offers", match: (s: string) => s === "offer_received" || s === "accepted" },
  { key: "closed", label: "Closed", match: (s: string) => s === "rejected" || s === "withdrawn" },
];

export default async function ApplicationsPage({ searchParams }: { searchParams: Promise<{ status?: string; job?: string }> }) {
  const sp = await searchParams;
  const user = await requireEmployer();
  const jobs = await listJobs(user.companyId, { includeClosed: true, includeDraft: true });
  const job = jobs.find((j) => j.id === sp.job);
  const all = await listApplicationsForCompany(user.companyId, job?.id);
  const f = FILTERS.find((x) => x.key === sp.status) ?? FILTERS[0];
  const list = all.filter((a) => f.match(a.status));
  const href = (status: string) => `/employer/applications?status=${status}${job ? `&job=${job.id}` : ""}`;

  return (
    <>
      <PageHeader title="Applications" description={job ? `For ${job.title}` : "Across all roles. Candidates see every status change you make."} />
      <nav aria-label="Filter by status" className="mb-5 flex flex-wrap gap-2">
        {FILTERS.map((x) => {
          const n = all.filter((a) => x.match(a.status)).length;
          return (
            <Link key={x.key} href={href(x.key)} aria-current={f.key === x.key ? "page" : undefined} className={clsx("rounded-full border px-3.5 py-1.5 text-[13px] font-medium", f.key === x.key ? "border-navy bg-navy text-ivory" : "border-line bg-white text-ink-muted hover:text-navy")}>
              {x.label} <span className="opacity-70">{n}</span>
            </Link>
          );
        })}
        {job && <Link href={`/employer/applications?status=${f.key}`} className="ml-auto self-center text-[13px] text-blue">Show all roles</Link>}
      </nav>
      {list.length === 0 ? (
        <EmptyState title="Nothing here">No applications with this status.</EmptyState>
      ) : (
        <Card className="divide-y divide-line">
          {list.map((a) => (
            <Link key={a.id} href={`/employer/applications/${a.id}`} className="grid gap-2 px-5 py-4 hover:bg-ivory/60 sm:grid-cols-[1fr_1fr_auto] sm:items-center">
              <span className="flex min-w-0 items-center gap-3">
                <Avatar name={a.candidate_name} size={38} />
                <span className="min-w-0">
                  <span className="block truncate font-semibold">{a.candidate_name}</span>
                  <span className="block truncate text-[12.5px] text-ink-muted">{a.candidate_headline}</span>
                </span>
              </span>
              <span className="text-[13.5px]">
                {a.job_title}
                <span className="block text-[12px] text-ink-soft">Applied {formatDate(a.created_at)} · updated {formatRelative(a.updated_at)}</span>
              </span>
              <StatusBadge status={a.status} />
            </Link>
          ))}
        </Card>
      )}
    </>
  );
}
