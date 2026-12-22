import Link from "next/link";
import { MessageCircle } from "lucide-react";
import { requireCandidate } from "@/server/auth/session";
import { getSharedSections, getStatusHistory, listApplicationsForCandidate } from "@/server/repo/applications";
import { Button, Card, CompanyMark, EmptyState, LinkButton, Notice, PageHeader } from "@/components/ui";
import { StatusBadge, StatusTrack } from "@/components/status";
import { withdrawApplicationAction } from "@/app/actions/candidate-app";
import { SECTION_LABEL, STATUS_LABEL } from "@/content/sections";
import { formatDate, formatDateTime } from "@/lib/format";

export const metadata = { title: "Applications" };

export default async function CandidateApplications({ searchParams }: { searchParams: Promise<{ applied?: string }> }) {
  const { applied } = await searchParams;
  const user = await requireCandidate();
  const apps = await listApplicationsForCandidate(user.candidateId);
  const details = Object.fromEntries(
    await Promise.all(apps.map(async (a) => [a.id, { shared: await getSharedSections(a.id), history: await getStatusHistory(a.id) }] as const)),
  );
  const active = apps.filter((a) => !["withdrawn", "rejected", "accepted"].includes(a.status));
  const past = apps.filter((a) => !active.includes(a));
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Applications" description="Follow every step. Withdraw at any time; the employer then loses access to what you shared." />
      {applied && <Notice tone="sage" title="Application submitted" className="mb-6">The employer has been notified. You&apos;ll see each status change here and in your notifications.</Notice>}
      {apps.length === 0 ? (
        <EmptyState title="No applications yet" action={<LinkButton href="/candidate/discover?tab=jobs">Find roles</LinkButton>}>When you apply to a role, you can follow its progress here.</EmptyState>
      ) : (
        <div className="flex flex-col gap-8">
          {[["Active", active], ["Closed", past]].map(([label, list]) =>
            (list as typeof apps).length ? (
              <section key={label as string} aria-label={label as string}>
                <h2 className="mb-3 text-[13px] font-semibold uppercase tracking-wide text-ink-soft">{label as string}</h2>
                <div className="flex flex-col gap-4">
                  {(list as typeof apps).map((a) => {
                    const shared = details[a.id].shared;
                    const history = details[a.id].history;
                    return (
                      <Card as="article" key={a.id} className={`scroll-mt-24 p-5 sm:p-6 ${applied === a.id ? "ring-2 ring-blue/40" : ""}`} aria-labelledby={`a-${a.id}`}>
                        <span id={a.id} className="sr-only" />
                        <div className="flex flex-wrap items-start gap-3">
                          <CompanyMark name={a.company_name} color={a.brand_color} size={44} />
                          <div className="min-w-0 flex-1">
                            <h3 id={`a-${a.id}`} className="font-display text-[17px] font-bold"><Link href={`/candidate/jobs/${a.job_id}`} className="hover:text-blue">{a.job_title}</Link></h3>
                            <p className="text-[13px] text-ink-muted"><Link href={`/candidate/companies/${a.company_slug}`} className="hover:text-navy">{a.company_name}</Link> · applied {formatDate(a.created_at)}</p>
                          </div>
                          <StatusBadge status={a.status} />
                        </div>
                        {a.status !== "withdrawn" && <div className="mt-5"><StatusTrack status={a.status} /></div>}
                        <details className="mt-4 text-[13.5px]">
                          <summary className="cursor-pointer text-blue">Details and history</summary>
                          <div className="mt-3 grid gap-4 sm:grid-cols-2">
                            <div>
                              <p className="font-semibold">{a.status === "withdrawn" ? "Was shared" : "Shared with " + a.company_name}</p>
                              <p className="mt-1 text-ink-muted">{shared.map((s) => SECTION_LABEL[s]).join(", ") || "Nothing"}</p>
                            </div>
                            <ol className="flex flex-col gap-1">
                              {history.map((h, i) => <li key={i} className="flex justify-between gap-2"><span>{STATUS_LABEL[h.status]}{h.note && <span className="block text-[12px] text-ink-muted">“{h.note}”</span>}</span><span className="shrink-0 text-ink-soft">{formatDateTime(h.created_at)}</span></li>)}
                            </ol>
                          </div>
                        </details>
                        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-4">
                          {a.conversation_id && <LinkButton href={`/candidate/messages/${a.conversation_id}`} variant="secondary" size="sm"><MessageCircle className="size-4" aria-hidden /> Messages</LinkButton>}
                          {!["withdrawn", "accepted", "rejected"].includes(a.status) && (
                            <details className="group ml-auto">
                              <summary className="cursor-pointer list-none rounded-full px-3 py-1.5 text-[13px] text-ink-muted hover:bg-rose-soft hover:text-rose-ink [&::-webkit-details-marker]:hidden">Withdraw…</summary>
                              <form action={withdrawApplicationAction} className="mt-2 flex flex-col gap-2 rounded-[12px] bg-rose-soft/60 p-3 text-[13px]">
                                <input type="hidden" name="applicationId" value={a.id} />
                                <p>{a.company_name} will be notified and will no longer see what you shared.</p>
                                <Button variant="danger" size="sm" className="self-end">Withdraw application</Button>
                              </form>
                            </details>
                          )}
                        </div>
                      </Card>
                    );
                  })}
                </div>
              </section>
            ) : null,
          )}
        </div>
      )}
    </div>
  );
}
