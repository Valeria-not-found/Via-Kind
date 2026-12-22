import { requireEmployer } from "@/server/auth/session";
import { getCompany } from "@/server/repo/companies";
import { getDb } from "@/server/db";
import { AccountSettings, SettingsCard } from "@/components/account/settings-sections";
import { saveRetentionAction } from "@/app/actions/employer";
import { Avatar, Badge, Button, PageHeader, Select } from "@/components/ui";

export const metadata = { title: "Settings" };

export default async function EmployerSettings({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  const { saved } = await searchParams;
  const user = await requireEmployer();
  const c = (await getCompany(user.companyId))!;
  const members = await getDb().all<{ full_name: string; email: string; role: string }>(
    "SELECT u.full_name, u.email, m.role FROM company_members m JOIN users u ON u.id = m.user_id WHERE m.company_id = ? ORDER BY m.created_at",
    c.id,
  );
  return (
    <>
      <PageHeader title="Settings" />
      <div className="flex max-w-3xl flex-col gap-6">
        <AccountSettings user={user} saved={saved} />
        <SettingsCard id="team" title="Hiring team" description="Owners, admins and recruiters can edit; viewers can read. Inviting colleagues needs email delivery, which isn't connected in this prototype.">
          <ul className="flex flex-col gap-2">
            {members.map((m) => (
              <li key={m.email} className="flex items-center gap-3">
                <Avatar name={m.full_name} size={32} />
                <span className="min-w-0 flex-1"><span className="block text-[14px] font-medium">{m.full_name}</span><span className="text-[12.5px] text-ink-muted">{m.email}</span></span>
                <Badge>{m.role}</Badge>
              </li>
            ))}
          </ul>
        </SettingsCard>
        <SettingsCard id="retention" title="Candidate data retention" description="How long application data is kept after a role closes. Candidates can withdraw or delete at any time, which removes your access immediately.">
          <form action={saveRetentionAction} className="flex items-end gap-3">
            <label className="flex flex-col gap-1 text-[12.5px] font-medium">Keep for
              <Select name="months" defaultValue={String(c.retention_months)}>
                {[3, 6, 12, 18, 24].map((m) => <option key={m} value={m}>{m} months</option>)}
              </Select>
            </label>
            <Button variant="secondary" size="sm">Save</Button>
          </form>
          <p className="mt-3 text-[12.5px] text-ink-muted">Automatic deletion would run as a scheduled job in production; in this prototype the setting is stored and shown to candidates, but nothing is deleted automatically. KINDVA is a prototype and is not certified as GDPR-compliant.</p>
        </SettingsCard>
      </div>
    </>
  );
}
