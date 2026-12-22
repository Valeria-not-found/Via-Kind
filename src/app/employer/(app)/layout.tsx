import { Bell, Briefcase, Building2, Dna, FileText, LayoutDashboard, MessageCircle, Settings, Users, UsersRound } from "lucide-react";
import { AppShell, type NavItem } from "@/components/shell/app-shell";
import { requireEmployer } from "@/server/auth/session";
import { getCompany } from "@/server/repo/companies";
import { unreadNotificationCount } from "@/server/repo/notifications";
import { unreadMessageCount } from "@/server/repo/messaging";
import { getDb } from "@/server/db";
import { VerifyBanner } from "@/components/shell/verify-banner";
import { m } from "@/lib/i18n";

export default async function EmployerLayout({ children }: { children: React.ReactNode }) {
  const user = await requireEmployer();
  const company = (await getCompany(user.companyId))!;
  const newApps = (await getDb().get<{ n: number }>(
    "SELECT COUNT(*) AS n FROM applications a JOIN jobs j ON j.id = a.job_id WHERE j.company_id = ? AND a.status = 'submitted'",
    company.id,
  ))!.n;
  const nav: NavItem[] = [
    { href: "/employer", label: m.nav.overview, icon: <LayoutDashboard />, exact: true },
    { href: "/employer/jobs", label: m.nav.jobs, icon: <Briefcase /> },
    { href: "/employer/candidates", label: m.nav.candidates, icon: <Users /> },
    { href: "/employer/applications", label: m.nav.applications, icon: <FileText />, badge: newApps },
    { href: "/employer/messages", label: m.nav.messages, icon: <MessageCircle />, badge: await unreadMessageCount(user) },
  ];
  const secondary: NavItem[] = [
    { href: "/employer/company", label: m.nav.company, icon: <Building2 /> },
    { href: "/employer/dna", label: m.nav.dna, icon: <Dna /> },
    { href: "/employer/team", label: m.nav.team, icon: <UsersRound /> },
    { href: "/employer/notifications", label: m.nav.notifications, icon: <Bell /> },
    { href: "/employer/settings", label: m.nav.settings, icon: <Settings /> },
  ];
  const roleLabel = ({ owner: "Owner", admin: "Admin", recruiter: "Recruiter", viewer: "Viewer" } as Record<string, string>)[user.companyRole ?? "viewer"] ?? "Member";
  return (
    <AppShell
      nav={nav}
      secondary={secondary}
      user={{ name: user.fullName, subtitle: `${roleLabel} · ${company.name}` }}
      company={{ name: company.name, color: company.brand_color }}
      notificationsHref="/employer/notifications"
      unreadNotifications={await unreadNotificationCount(user.id)}
      home="/employer"
      banner={!user.emailVerified ? <VerifyBanner /> : undefined}
    >
      {children}
    </AppShell>
  );
}
