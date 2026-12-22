import Link from "next/link";
import { Download, ShieldCheck } from "lucide-react";
import { requireCandidate } from "@/server/auth/session";
import { getFullCandidate } from "@/server/repo/candidates";
import { getSharedSections, listApplicationsForCandidate } from "@/server/repo/applications";
import { getDb } from "@/server/db";
import { SettingsCard } from "@/components/account/settings-sections";
import { DeleteAccountForm, DeletePartForm } from "@/components/candidate/delete-forms";
import { Badge, CompanyMark, Notice, PageHeader } from "@/components/ui";
import { StatusBadge } from "@/components/status";
import { PROFILE_SECTIONS, SECTION_LABEL } from "@/content/sections";
import { formatDateTime, formatDate } from "@/lib/format";

export const metadata = { title: "Privacy" };

const ACTION_LABEL: Record<string, string> = {
  viewed_profile: "Viewed your profile",
  viewed_application_profile: "Viewed your profile (applicant)",
  viewed_application: "Opened your application",
  compared: "Compared you with other candidates",
};

export default async function PrivacyPage() {
  const user = await requireCandidate();
  const c = (await getFullCandidate(user.candidateId))!;
  const db = getDb();
  const apps = (await listApplicationsForCandidate(user.candidateId)).filter((a) => a.status !== "withdrawn");
  const sharedById = Object.fromEntries(await Promise.all(apps.map(async (a) => [a.id, await getSharedSections(a.id)] as const)));
  const log = await db.all<{ company: string | null; brand_color: string | null; action: string; created_at: string }>(
    "SELECT co.name AS company, co.brand_color, l.action, l.created_at FROM data_access_log l LEFT JOIN companies co ON co.id = l.company_id WHERE l.candidate_id = ? ORDER BY l.created_at DESC LIMIT 30",
    user.candidateId,
  );
  const consents = await db.all<{ purpose: string; granted: number; details: string | null; created_at: string }>("SELECT purpose, granted, details, created_at FROM consent_records WHERE user_id = ? ORDER BY created_at DESC LIMIT 20", user.id);
  const counts = (await db.get<{ answers: number; checkins: number; interviews: number; messages: number }>(
    `SELECT (SELECT COUNT(*) FROM questionnaire_answers WHERE candidate_id = ?) AS answers,
            (SELECT COUNT(*) FROM checkins WHERE candidate_id = ?) AS checkins,
            (SELECT COUNT(*) FROM interview_sessions WHERE candidate_id = ?) AS interviews,
            (SELECT COUNT(*) FROM messages WHERE sender_user_id = ?) AS messages`,
    user.candidateId, user.candidateId, user.candidateId, user.id,
  ))!;
  const visible = PROFILE_SECTIONS.filter((s) => c.visibility[s]);
  const discoverable = c.profile.status === "published" && c.profile.employment_status === "seeking";

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Privacy centre" description="What KINDVA stores, who can see it, and how to take it back." />
      <div className="flex flex-col gap-6">
        <SettingsCard id="visibility" title="Who can find you" description={discoverable ? "Employers on KINDVA can discover the sections below." : "Employers can't currently discover your profile."}>
          <p className="flex flex-wrap gap-1.5">{discoverable ? visible.map((s) => <Badge key={s} tone="lavender">{SECTION_LABEL[s]}</Badge>) : <Badge>Not discoverable</Badge>}</p>
          <p className="mt-3 text-[13px]"><Link href="/candidate/profile" className="kv-link">Change visibility per section</Link> · <Link href="/candidate/profile/preview" className="kv-link">Preview as employer</Link></p>
        </SettingsCard>

        <SettingsCard id="shared" title="Shared through applications" description="Each employer sees only what you chose for that application. Withdrawing removes their access.">
          {apps.length === 0 ? <p className="text-[13.5px] text-ink-muted">Nothing shared through applications.</p> : (
            <ul className="flex flex-col divide-y divide-line">
              {apps.map((a) => (
                <li key={a.id} className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:gap-3">
                  <CompanyMark name={a.company_name} color={a.brand_color} size={30} />
                  <div className="min-w-0 flex-1">
                    <p className="text-[14px] font-medium">{a.company_name} · {a.job_title}</p>
                    <p className="text-[12.5px] text-ink-muted">{sharedById[a.id].map((s) => SECTION_LABEL[s]).join(", ")}</p>
                  </div>
                  <StatusBadge status={a.status} />
                  <Link href={`/candidate/applications#${a.id}`} className="kv-link text-[13px]">Manage</Link>
                </li>
              ))}
            </ul>
          )}
        </SettingsCard>

        <SettingsCard id="access" title="Who accessed your information" description="Recorded each time an employer views your profile or application.">
          {log.length === 0 ? <p className="text-[13.5px] text-ink-muted">No employer has viewed your information yet.</p> : (
            <ul className="flex flex-col gap-2">
              {log.map((l, i) => (
                <li key={i} className="flex items-center gap-3 text-[13.5px]">
                  {l.company && <CompanyMark name={l.company} color={l.brand_color ?? "#18243A"} size={26} />}
                  <span className="flex-1"><span className="font-medium">{l.company ?? "A company"}</span> · {ACTION_LABEL[l.action] ?? l.action}</span>
                  <span className="text-[12px] text-ink-soft">{formatDateTime(l.created_at)}</span>
                </li>
              ))}
            </ul>
          )}
        </SettingsCard>

        <SettingsCard id="stored" title="What KINDVA stores" description="Data minimisation: only what's needed for matching and applications.">
          <ul className="grid gap-2 text-[13.5px] sm:grid-cols-2">
            <li><span className="font-medium">Profile:</span> basics, background, skills, goals</li>
            <li><span className="font-medium">Questionnaire:</span> {counts.answers} answers. <span className="text-ink-muted">Private; employers only see summarised preferences you make visible or share.</span></li>
            <li><span className="font-medium">Guided conversation:</span> {counts.interviews} transcript{counts.interviews === 1 ? "" : "s"}. <span className="text-ink-muted">Private.</span></li>
            <li><span className="font-medium">Check-ins:</span> {counts.checkins}. <span className="text-ink-muted">Private unless you share a summary.</span></li>
            <li><span className="font-medium">Messages sent:</span> {counts.messages}</li>
            <li><span className="font-medium">Never collected or used for matching:</span> age, gender, ethnicity, religion, disability, health, sexual orientation or other protected characteristics.</li>
          </ul>
        </SettingsCard>

        <SettingsCard id="consent" title="Consent history">
          <ul className="flex flex-col gap-1.5 text-[13px]">
            {consents.map((r, i) => (
              <li key={i} className="flex justify-between gap-3"><span><Badge tone={r.granted ? "sage" : "neutral"}>{r.granted ? "Granted" : "Withdrawn"}</Badge> <span className="ml-1">{r.details ?? r.purpose}</span></span><span className="shrink-0 text-ink-soft">{formatDate(r.created_at)}</span></li>
            ))}
            {consents.length === 0 && <li className="text-ink-muted">No consent records yet.</li>}
          </ul>
        </SettingsCard>

        <SettingsCard id="export" title="Export your data" description="Download everything KINDVA stores about you as a JSON file.">
          <a href="/candidate/privacy/export" className="inline-flex h-9 items-center gap-2 rounded-full border border-line-strong bg-white px-4 text-[13.5px] font-semibold hover:border-navy/30"><Download className="size-4" aria-hidden /> Download my data</a>
        </SettingsCard>

        <SettingsCard id="delete" title="Delete data">
          <div className="flex flex-col gap-3">
            <DeletePartForm scope="interview" label="Guided conversation" description="Deletes the transcript, interview-derived strengths and your generated summary." />
            <DeletePartForm scope="checkins" label="Check-ins and personal goals" description="Deletes all monthly check-ins (including shared summaries) and your goals." />
            <DeleteAccountForm />
          </div>
        </SettingsCard>

        <Notice icon={<ShieldCheck className="size-4" aria-hidden />} title="About retention and compliance">
          Employers keep application data for the retention period they set (usually 6–12 months after a role closes), unless you withdraw or delete it sooner. KINDVA never makes automated hiring decisions. This is a prototype: its privacy architecture follows privacy-by-design principles, but it has not been audited or certified as GDPR-compliant.
        </Notice>
      </div>
    </div>
  );
}
