import { Bell, Compass, FileText, Home, MessageCircle, Settings, ShieldCheck, Sprout, User } from "lucide-react";
import { AppShell, type NavItem } from "@/components/shell/app-shell";
import { requireCandidate } from "@/server/auth/session";
import { getCandidateRow } from "@/server/repo/candidates";
import { unreadNotificationCount } from "@/server/repo/notifications";
import { unreadMessageCount } from "@/server/repo/messaging";
import { VerifyBanner } from "@/components/shell/verify-banner";
import { m } from "@/lib/i18n";

export default async function CandidateLayout({ children }: { children: React.ReactNode }) {
  const user = await requireCandidate();
  const profile = (await getCandidateRow(user.candidateId))!;
  const employed = profile.employment_status === "employed";
  const nav: NavItem[] = [
    { href: "/candidate", label: m.nav.home, icon: <Home />, exact: true },
    { href: "/candidate/discover", label: m.nav.discover, icon: <Compass /> },
    { href: "/candidate/applications", label: m.nav.applications, icon: <FileText /> },
    { href: "/candidate/messages", label: m.nav.messages, icon: <MessageCircle />, badge: await unreadMessageCount(user) },
    { href: "/candidate/profile", label: m.nav.profile, icon: <User /> },
  ];
  const secondary: NavItem[] = [
    ...(employed ? [{ href: "/candidate/growth", label: m.nav.growth, icon: <Sprout /> }] : []),
    { href: "/candidate/notifications", label: m.nav.notifications, icon: <Bell /> },
    { href: "/candidate/privacy", label: m.nav.privacy, icon: <ShieldCheck /> },
    { href: "/candidate/settings", label: m.nav.settings, icon: <Settings /> },
  ];
  if (employed) nav.splice(2, 0, { href: "/candidate/growth", label: m.nav.growth, icon: <Sprout />, mobile: true });
  return (
    <AppShell
      nav={employed ? nav.filter((n) => n.href !== "/candidate/applications") : nav}
      secondary={employed ? [{ href: "/candidate/applications", label: m.nav.applications, icon: <FileText /> }, ...secondary.filter((s) => s.href !== "/candidate/growth")] : secondary}
      user={{ name: user.fullName, subtitle: employed ? "Employee" : profile.status === "published" ? "Profile published" : "Profile in draft" }}
      notificationsHref="/candidate/notifications"
      unreadNotifications={await unreadNotificationCount(user.id)}
      home="/candidate"
      bottomTabs
      banner={!user.emailVerified ? <VerifyBanner /> : undefined}
    >
      {children}
    </AppShell>
  );
}
