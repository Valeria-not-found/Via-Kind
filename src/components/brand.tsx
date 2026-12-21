import Link from "next/link";
import { clsx } from "clsx";

/**
 * KINDVA K/V monogram: the K's lower leg continues into a V. The electric-blue
 * stroke completes the V and stands for the connection the product makes.
 */
export function Monogram({ size = 32, className, tone = "navy" }: { size?: number; className?: string; tone?: "navy" | "ivory" | "blue" }) {
  const bg = tone === "navy" ? "#18243A" : tone === "blue" ? "#5368D8" : "#F7F6F2";
  const fg = tone === "ivory" ? "#18243A" : "#F7F6F2";
  const accent = tone === "blue" ? "#F7F6F2" : "#7F90F0";
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" className={className} aria-hidden="true" focusable="false">
      <rect width="32" height="32" rx="8" fill={bg} />
      <path d="M10 8.5v15" stroke={fg} strokeWidth="2.8" strokeLinecap="round" />
      <path d="M21 8.5 11.2 16.6" stroke={fg} strokeWidth="2.8" strokeLinecap="round" />
      <path d="M13.4 14.9 17.6 23.5" stroke={fg} strokeWidth="2.8" strokeLinecap="round" />
      <path d="M17.6 23.5 23.4 11.6" stroke={accent} strokeWidth="2.8" strokeLinecap="round" />
    </svg>
  );
}

export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={clsx("font-display font-extrabold tracking-[0.18em] text-navy", className)} aria-label="KINDVA">
      KINDVA
    </span>
  );
}

export function Logo({ href = "/", className, compact }: { href?: string; className?: string; compact?: boolean }) {
  return (
    <Link href={href} className={clsx("inline-flex items-center gap-2.5 rounded-md", className)} aria-label="KINDVA home">
      <Monogram size={28} />
      {!compact && <Wordmark className="text-[15px]" />}
    </Link>
  );
}
