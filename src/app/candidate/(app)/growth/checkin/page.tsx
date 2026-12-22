import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireCandidate } from "@/server/auth/session";
import { getCandidateRow } from "@/server/repo/candidates";
import { getCompany } from "@/server/repo/companies";
import { getDb } from "@/server/db";
import { CheckinForm } from "@/components/candidate/checkin-form";
import { LinkButton, Notice, PageHeader } from "@/components/ui";
import { CHECKIN_PERIOD_LABEL } from "@/content/checkin";

export const metadata = { title: "Monthly check-in" };

export default async function CheckinPage() {
  const user = await requireCandidate();
  const p = (await getCandidateRow(user.candidateId))!;
  const period = new Date().toISOString().slice(0, 7);
  if (p.employment_status !== "employed")
    return (
      <div className="mx-auto max-w-2xl">
        <PageHeader title="Monthly check-in" />
        <Notice title="Check-ins are for people who are employed">If you&apos;ve started a new job, update your situation in Settings. <LinkButton href="/candidate/settings#status-h" variant="ghost" size="sm">Settings</LinkButton></Notice>
      </div>
    );
  const existing = await getDb().get<{ answers_json: string; private_note: string | null }>("SELECT answers_json, private_note FROM checkins WHERE candidate_id = ? AND period = ?", user.candidateId, period);
  const company = p.employer_company_id ? await getCompany(p.employer_company_id) : undefined;
  return (
    <div className="mx-auto max-w-2xl">
      <Link href="/candidate/growth" className="mb-5 inline-flex items-center gap-1.5 text-[13.5px] text-ink-muted hover:text-navy"><ArrowLeft className="size-4" aria-hidden /> Growth</Link>
      <PageHeader eyebrow={CHECKIN_PERIOD_LABEL(period)} title="How are things going?" description="Two minutes to reflect. This is for you: there's no score, and your employer sees nothing unless you choose to share a note." />
      <CheckinForm initial={{ ...(existing ? JSON.parse(existing.answers_json) : {}), __note: existing?.private_note ?? "" }} companyName={company?.name ?? null} />
    </div>
  );
}
