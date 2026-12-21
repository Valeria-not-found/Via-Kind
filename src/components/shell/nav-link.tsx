"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { clsx } from "clsx";
import type { ReactNode } from "react";

export function NavLink({ href, children, exact, badge, variant = "side" }: { href: string; children: ReactNode; exact?: boolean; badge?: number; variant?: "side" | "tab" }) {
  const path = usePathname();
  const active = exact ? path === href : path === href || path.startsWith(href + "/");
  if (variant === "tab")
    return (
      <Link href={href} aria-current={active ? "page" : undefined} className={clsx("relative flex flex-1 flex-col items-center gap-0.5 py-2 text-[10.5px] font-medium transition-colors", active ? "text-blue" : "text-ink-muted")}>
        {children}
        {!!badge && <span className="absolute right-[calc(50%-18px)] top-1 size-2 rounded-full bg-blue ring-2 ring-white" aria-label={`${badge} unread`} />}
      </Link>
    );
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={clsx(
        "group flex items-center gap-3 rounded-[10px] px-3 py-2 text-[14px] transition-colors",
        active ? "bg-white font-semibold text-navy shadow-card ring-1 ring-line" : "text-ink-muted hover:bg-navy/[0.04] hover:text-navy",
      )}
    >
      {children}
      {!!badge && <span className="ml-auto rounded-full bg-blue px-1.5 text-[11px] font-semibold leading-5 text-white">{badge}</span>}
    </Link>
  );
}
