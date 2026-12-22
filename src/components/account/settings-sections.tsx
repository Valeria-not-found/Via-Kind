import type { ReactNode } from "react";
import type { SessionUser } from "@/server/auth/session";
import { getDb } from "@/server/db";
import { saveNotificationPrefsAction } from "@/app/actions/account";
import { signOutEverywhereAction } from "@/app/actions/auth";
import { Badge, Button, Card } from "@/components/ui";
import { ChangePasswordForm } from "./password-change";

export function SettingsCard({ title, description, children, id }: { title: string; description?: ReactNode; children: ReactNode; id?: string }) {
  return (
    <Card as="section" className="p-5 sm:p-6" aria-labelledby={id ? `${id}-h` : undefined}>
      <h2 id={id ? `${id}-h` : undefined} className="font-display text-[17px] font-bold">{title}</h2>
      {description && <p className="mt-1 text-[13.5px] text-ink-muted">{description}</p>}
      <div className="mt-4">{children}</div>
    </Card>
  );
}

export async function AccountSettings({ user, saved }: { user: SessionUser; saved?: string }) {
  const s = await getDb().get<{ notify_messages: number; notify_applications: number; notify_recommendations: number; notify_checkins: number }>(
    "SELECT * FROM account_settings WHERE user_id = ?",
    user.id,
  ) ?? { notify_messages: 1, notify_applications: 1, notify_recommendations: 1, notify_checkins: 1 };
  const prefs: [string, string, string, number][] = [
    ["messages", "Messages", "New messages and interview invitations.", s.notify_messages],
    ["applications", "Applications", user.role === "candidate" ? "Status changes on your applications." : "New applications and withdrawals.", s.notify_applications],
    ...(user.role === "candidate"
      ? ([
          ["recommendations", "Recommendations", "Companies and roles that may suit you.", s.notify_recommendations],
          ["checkins", "Monthly check-in reminders", "Only if you're employed through KINDVA. Turn off any time.", s.notify_checkins],
        ] as [string, string, string, number][])
      : []),
  ];
  return (
    <>
      <SettingsCard id="account" title="Account" description={<>{user.email} {user.emailVerified ? <Badge tone="sage">Verified</Badge> : <Badge tone="amber">Not verified</Badge>} {user.isDemo && <Badge tone="lavender">Demo account</Badge>}</>}>
        <ChangePasswordForm />
      </SettingsCard>
      <SettingsCard id="notif" title="Notifications" description="In-app notifications. Email and push are prepared in the data model but not connected in this prototype.">
        <form action={saveNotificationPrefsAction} className="flex flex-col gap-3">
          {prefs.map(([k, label, help, on]) => (
            <label key={k} className="flex items-start gap-3">
              <input type="checkbox" name={k} defaultChecked={!!on} className="mt-1 size-4 accent-[#5368D8]" />
              <span><span className="block text-[14px] font-medium">{label}</span><span className="text-[12.5px] text-ink-muted">{help}</span></span>
            </label>
          ))}
          <div className="flex items-center gap-3">
            <Button variant="secondary" size="sm" className="w-fit">Save preferences</Button>
            {saved === "notifications" && <span className="text-[13px] text-sage-ink" role="status">Saved.</span>}
          </div>
        </form>
      </SettingsCard>
      <SettingsCard id="sessions" title="Sessions" description="Signed in on another device you no longer use? Sign out everywhere, including here.">
        <form action={signOutEverywhereAction}><Button variant="secondary" size="sm">Sign out everywhere</Button></form>
      </SettingsCard>
    </>
  );
}
