import Link from "next/link";
import { Bell, LogOut, Menu } from "lucide-react";
import type { ReactNode } from "react";
import { Logo } from "@/components/brand";
import { Avatar, CompanyMark } from "@/components/ui";
import { logoutAction } from "@/app/actions/auth";
import { NavLink } from "./nav-link";
import { m } from "@/lib/i18n";

export interface NavItem { href: string; label: string; icon: ReactNode; badge?: number; exact?: boolean; mobile?: boolean }

/**
 * Shared shell for both roles: a calm sidebar on desktop, a compact top bar
 * plus (for candidates) a bottom tab bar on mobile.
 */
export function AppShell({
  nav,
  secondary,
  user,
  company,
  notificationsHref,
  unreadNotifications,
  home,
  children,
  bottomTabs,
  banner,
}: {
  nav: NavItem[];
  secondary?: NavItem[];
  user: { name: string; subtitle: string };
  company?: { name: string; color: string };
  notificationsHref: string;
  unreadNotifications: number;
  home: string;
  children: ReactNode;
  bottomTabs?: boolean;
  banner?: ReactNode;
}) {
  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[248px_1fr]">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-screen flex-col border-r border-line bg-ivory px-4 py-5 lg:flex">
        <div className="px-2"><Logo href={home} /></div>
        {company && (
          <div className="mt-6 flex items-center gap-2.5 rounded-[12px] border border-line bg-white px-3 py-2.5">
            <CompanyMark name={company.name} color={company.color} size={28} />
            <span className="truncate text-[13.5px] font-semibold">{company.name}</span>
          </div>
        )}
        <nav aria-label="Main" className="mt-6 flex flex-col gap-0.5">
          {nav.map((n) => (
            <NavLink key={n.href} href={n.href} exact={n.exact} badge={n.badge}>
              <span className="text-ink-soft [&_svg]:size-[18px]" aria-hidden>{n.icon}</span>
              {n.label}
            </NavLink>
          ))}
        </nav>
        {secondary && (
          <nav aria-label="Secondary" className="mt-6 flex flex-col gap-0.5 border-t border-line pt-4">
            {secondary.map((n) => (
              <NavLink key={n.href} href={n.href} exact={n.exact} badge={n.badge}>
                <span className="text-ink-soft [&_svg]:size-[18px]" aria-hidden>{n.icon}</span>
                {n.label}
              </NavLink>
            ))}
          </nav>
        )}
        <div className="mt-auto flex items-center gap-2.5 rounded-[12px] px-2 py-2">
          <Avatar name={user.name} size={34} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13.5px] font-semibold">{user.name}</p>
            <p className="truncate text-[12px] text-ink-muted">{user.subtitle}</p>
          </div>
          <form action={logoutAction}>
            <button type="submit" className="rounded-md p-1.5 text-ink-soft hover:bg-navy/5 hover:text-navy" aria-label={m.nav.signOut} title={m.nav.signOut}>
              <LogOut className="size-4" aria-hidden />
            </button>
          </form>
        </div>
      </aside>

      <div className="flex min-w-0 flex-col">
        {/* Top bar */}
        <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-line bg-ivory/85 px-4 backdrop-blur-md sm:px-6 lg:h-16 lg:px-10">
          <div className="lg:hidden"><Logo href={home} compact /></div>
          {/* Mobile menu (employer and secondary items) */}
          <details className="group relative lg:hidden">
            <summary className="flex cursor-pointer list-none items-center rounded-md p-2 text-navy hover:bg-navy/5 [&::-webkit-details-marker]:hidden" aria-label="Open menu">
              <Menu className="size-5" aria-hidden />
            </summary>
            <div className="absolute left-0 top-11 z-50 w-64 rounded-[14px] border border-line bg-white p-2 shadow-pop">
              {[...nav, ...(secondary ?? [])].map((n) => (
                <NavLink key={n.href} href={n.href} exact={n.exact} badge={n.badge}>
                  <span className="text-ink-soft [&_svg]:size-[18px]" aria-hidden>{n.icon}</span>
                  {n.label}
                </NavLink>
              ))}
              <form action={logoutAction} className="mt-1 border-t border-line pt-1">
                <button className="flex w-full items-center gap-3 rounded-[10px] px-3 py-2 text-[14px] text-ink-muted hover:bg-navy/5" type="submit">
                  <LogOut className="size-[18px]" aria-hidden /> {m.nav.signOut}
                </button>
              </form>
            </div>
          </details>
          <div className="flex-1" />
          <Link href={notificationsHref} className="relative rounded-full p-2 text-navy hover:bg-navy/5" aria-label={`${m.nav.notifications}${unreadNotifications ? `, ${unreadNotifications} unread` : ""}`}>
            <Bell className="size-5" aria-hidden />
            {unreadNotifications > 0 && (
              <span className="absolute right-1 top-1 flex min-w-4 items-center justify-center rounded-full bg-blue px-1 text-[10px] font-bold leading-4 text-white">{unreadNotifications}</span>
            )}
          </Link>
          <span className="lg:hidden"><Avatar name={user.name} size={30} /></span>
        </header>
        {banner}
        <main id="main" className={`mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 lg:px-10 lg:py-10 ${bottomTabs ? "pb-28 lg:pb-10" : ""}`}>{children}</main>
      </div>

      {bottomTabs && (
        <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-40 flex border-t border-line bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
          {nav.filter((n) => n.mobile !== false).slice(0, 5).map((n) => (
            <NavLink key={n.href} href={n.href} exact={n.exact} badge={n.badge} variant="tab">
              <span className="[&_svg]:size-[22px]" aria-hidden>{n.icon}</span>
              {n.label}
            </NavLink>
          ))}
        </nav>
      )}
    </div>
  );
}
