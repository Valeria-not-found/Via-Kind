import { requireCandidate } from "@/server/auth/session";
import { getCandidateRow } from "@/server/repo/candidates";
import { getDb } from "@/server/db";
import { AccountSettings, SettingsCard } from "@/components/account/settings-sections";
import { setEmploymentStatusAction } from "@/app/actions/candidate-app";
import { Button, LinkButton, PageHeader } from "@/components/ui";

export const metadata = { title: "Settings" };

export default async function CandidateSettings({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  const { saved } = await searchParams;
  const user = await requireCandidate();
  const p = (await getCandidateRow(user.candidateId))!;
  const offers = await getDb().all<{ company_id: string; name: string }>(
    "SELECT DISTINCT c.id AS company_id, c.name FROM applications a JOIN jobs j ON j.id = a.job_id JOIN companies c ON c.id = j.company_id WHERE a.candidate_id = ? AND a.status IN ('accepted','offer_received')",
    user.candidateId,
  );
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Settings" />
      <div className="flex flex-col gap-6">
        <AccountSettings user={user} saved={saved} />
        <SettingsCard id="status" title="Your situation" description="While you're employed, employers can't discover your profile and KINDVA offers private monthly check-ins instead.">
          <form action={setEmploymentStatusAction} className="flex flex-col gap-3">
            {([
              ["seeking", "I'm open to opportunities"],
              ["not_seeking", "Not looking right now (profile not discoverable)"],
              ["employed", "I've started a new job"],
            ] as const).map(([v, l]) => (
              <label key={v} className="flex items-center gap-3 text-[14px]"><input type="radio" name="status" value={v} defaultChecked={p.employment_status === v} className="size-4 accent-[#5368D8]" /> {l}</label>
            ))}
            {offers.length > 0 && (
              <label className="ml-7 flex flex-col gap-1 text-[12.5px] font-medium">Employer (only roles where you received or accepted an offer)
                <select name="companyId" defaultValue={p.employer_company_id ?? ""} className="h-10 max-w-xs rounded-[10px] border border-line-strong bg-white px-3 text-[14px]">
                  <option value="">Not on KINDVA</option>
                  {offers.map((o) => <option key={o.company_id} value={o.company_id}>{o.name}</option>)}
                </select>
              </label>
            )}
            <Button variant="secondary" size="sm" className="w-fit">Save</Button>
          </form>
        </SettingsCard>
        <SettingsCard id="privacy" title="Privacy and your data" description="See who viewed your profile, export your data, or delete it.">
          <LinkButton href="/candidate/privacy" variant="secondary" size="sm">Open privacy centre</LinkButton>
        </SettingsCard>
      </div>
    </div>
  );
}
