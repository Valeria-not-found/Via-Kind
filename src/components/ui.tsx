import Link from "next/link";
import { clsx } from "clsx";
import type { ComponentProps, ReactNode } from "react";

/* ── Buttons ───────────────────────────────────────────────────────────── */

type Variant = "primary" | "secondary" | "ghost" | "danger" | "dark";
type Size = "sm" | "md" | "lg";

const base =
  "inline-flex items-center justify-center gap-2 rounded-[10px] font-medium transition-[background,color,border,transform,box-shadow] duration-150 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 select-none whitespace-nowrap";
const variants: Record<Variant, string> = {
  primary: "bg-blue text-white hover:bg-blue-hover shadow-[0_1px_0_rgba(255,255,255,0.15)_inset,0_1px_2px_rgba(24,36,58,0.12)]",
  secondary: "bg-white text-navy border border-line-strong hover:border-navy/30 hover:bg-ivory",
  ghost: "text-navy hover:bg-navy/[0.05]",
  danger: "bg-white text-rose-ink border border-rose-ink/25 hover:bg-rose-soft",
  dark: "bg-navy text-ivory hover:bg-navy-80",
};
const sizes: Record<Size, string> = {
  sm: "h-8 px-3 text-[13px]",
  md: "h-10 px-4 text-sm",
  lg: "h-12 px-6 text-[15px]",
};

export function buttonClass(variant: Variant = "primary", size: Size = "md", className?: string) {
  return clsx(base, variants[variant], sizes[size], className);
}

export function Button({ variant = "primary", size = "md", className, ...props }: ComponentProps<"button"> & { variant?: Variant; size?: Size }) {
  return <button className={buttonClass(variant, size, className)} {...props} />;
}

export function LinkButton({ variant = "primary", size = "md", className, ...props }: ComponentProps<typeof Link> & { variant?: Variant; size?: Size }) {
  return <Link className={buttonClass(variant, size, className)} {...props} />;
}

/* ── Surfaces ──────────────────────────────────────────────────────────── */

export function Card({ className, as: As = "div", ...props }: Omit<ComponentProps<"div">, "ref"> & { as?: "div" | "section" | "article" | "li" }) {
  const Tag = As as "div";
  return <Tag className={clsx("kv-card", className)} {...props} />;
}

export function PageHeader({ eyebrow, title, description, actions }: { eyebrow?: ReactNode; title: ReactNode; description?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between animate-fade-up">
      <div className="max-w-2xl">
        {eyebrow && <p className="kv-eyebrow mb-2">{eyebrow}</p>}
        <h1 className="font-display text-[28px] font-bold leading-tight text-navy sm:text-[32px]">{title}</h1>
        {description && <p className="mt-2 text-[15px] leading-relaxed text-ink-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </header>
  );
}

export function SectionTitle({ children, action, id }: { children: ReactNode; action?: ReactNode; id?: string }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-3">
      <h2 id={id} className="font-display text-[17px] font-bold text-navy">
        {children}
      </h2>
      {action}
    </div>
  );
}

/* ── Badges ────────────────────────────────────────────────────────────── */

export type Tone = "neutral" | "blue" | "sage" | "lavender" | "amber" | "rose" | "navy";
const tones: Record<Tone, string> = {
  neutral: "bg-ivory text-ink-muted border-line",
  blue: "bg-blue-soft text-blue border-blue/15",
  sage: "bg-sage text-sage-ink border-sage-ink/10",
  lavender: "bg-lavender text-navy border-navy/5",
  amber: "bg-amber-soft text-amber-ink border-amber-ink/10",
  rose: "bg-rose-soft text-rose-ink border-rose-ink/10",
  navy: "bg-navy text-ivory border-navy",
};

export function Badge({ tone = "neutral", className, children, icon }: { tone?: Tone; className?: string; children: ReactNode; icon?: ReactNode }) {
  return (
    <span className={clsx("inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[12px] font-medium leading-5", tones[tone], className)}>
      {icon}
      {children}
    </span>
  );
}

export function Chip({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={clsx("inline-flex items-center rounded-md bg-ivory px-2 py-0.5 text-[13px] text-navy-80 border border-line", className)}>{children}</span>;
}

/* ── Identity ──────────────────────────────────────────────────────────── */

export function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");
}

const AVATAR_TONES = ["#E8E7F5", "#DCE7DE", "#F1E9DA", "#E3ECF4", "#F2E4E1"];
export function Avatar({ name, size = 40, className }: { name: string; size?: number; className?: string }) {
  const n = [...name].reduce((s, c) => s + c.charCodeAt(0), 0);
  return (
    <span
      aria-hidden="true"
      className={clsx("inline-flex shrink-0 items-center justify-center rounded-full font-display font-bold text-navy", className)}
      style={{ width: size, height: size, background: AVATAR_TONES[n % AVATAR_TONES.length], fontSize: size * 0.36 }}
    >
      {initials(name)}
    </span>
  );
}

export function CompanyMark({ name, color, size = 40, className }: { name: string; color: string; size?: number; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={clsx("inline-flex shrink-0 items-center justify-center font-display font-extrabold text-white", className)}
      style={{ width: size, height: size, background: color, borderRadius: size * 0.26, fontSize: size * 0.38, letterSpacing: "-0.02em" }}
    >
      {initials(name.replace("&", ""))}
    </span>
  );
}

/* ── Feedback ──────────────────────────────────────────────────────────── */

export function ProgressBar({ value, label, className }: { value: number; label: string; className?: string }) {
  const v = Math.max(0, Math.min(100, value));
  return (
    <div className={clsx("h-1.5 w-full overflow-hidden rounded-full bg-line", className)} role="progressbar" aria-label={label} aria-valuenow={Math.round(v)} aria-valuemin={0} aria-valuemax={100}>
      <div className="h-full rounded-full bg-blue transition-[width] duration-500 ease-out" style={{ width: `${v}%` }} />
    </div>
  );
}

export function EmptyState({ icon, title, children, action }: { icon?: ReactNode; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-[14px] border border-dashed border-line-strong bg-white/50 px-6 py-12 text-center">
      {icon && <div className="mb-3 text-ink-soft">{icon}</div>}
      <p className="font-display text-[16px] font-bold text-navy">{title}</p>
      {children && <div className="mt-1.5 max-w-sm text-sm text-ink-muted">{children}</div>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Notice({ tone = "lavender", title, children, icon, className }: { tone?: "lavender" | "sage" | "amber" | "rose" | "blue"; title?: string; children: ReactNode; icon?: ReactNode; className?: string }) {
  const t = {
    lavender: "bg-lavender/60 border-navy/5",
    sage: "bg-sage/60 border-sage-ink/10",
    amber: "bg-amber-soft border-amber-ink/10",
    rose: "bg-rose-soft border-rose-ink/10",
    blue: "bg-blue-soft border-blue/10",
  }[tone];
  return (
    <div className={clsx("flex gap-3 rounded-[12px] border px-4 py-3 text-[13.5px] leading-relaxed text-navy-80", t, className)} role="note">
      {icon && <div className="mt-0.5 shrink-0">{icon}</div>}
      <div>
        {title && <p className="font-semibold text-navy">{title}</p>}
        {children}
      </div>
    </div>
  );
}

export function Stat({ label, value, hint, href }: { label: string; value: ReactNode; hint?: string; href?: string }) {
  const inner = (
    <>
      <p className="text-[13px] text-ink-muted">{label}</p>
      <p className="mt-1 font-display text-[30px] font-bold leading-none text-navy">{value}</p>
      {hint && <p className="mt-2 text-[12px] text-ink-soft">{hint}</p>}
    </>
  );
  return href ? (
    <Link href={href} className="kv-card block p-5 transition-shadow hover:shadow-lift">
      {inner}
    </Link>
  ) : (
    <div className="kv-card p-5">{inner}</div>
  );
}

/* ── Forms ─────────────────────────────────────────────────────────────── */

export const inputClass =
  "w-full rounded-[10px] border border-line-strong bg-white px-3.5 py-2.5 text-[15px] text-navy placeholder:text-ink-soft transition-colors hover:border-navy/25 focus:border-blue focus:outline-none focus:ring-4 focus:ring-blue/10 aria-[invalid=true]:border-rose-ink/60";

export function Field({ label, htmlFor, hint, error, children, optional, className }: { label: string; htmlFor: string; hint?: ReactNode; error?: string; children: ReactNode; optional?: boolean; className?: string }) {
  return (
    <div className={clsx("flex flex-col gap-1.5", className)}>
      <label htmlFor={htmlFor} className="text-[13.5px] font-medium text-navy">
        {label} {optional && <span className="font-normal text-ink-soft">(optional)</span>}
      </label>
      {children}
      {hint && !error && <p id={`${htmlFor}-hint`} className="text-[12.5px] leading-snug text-ink-muted">{hint}</p>}
      {error && (
        <p id={`${htmlFor}-error`} className="text-[12.5px] font-medium text-rose-ink" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

export function Input({ className, ...props }: ComponentProps<"input">) {
  return <input className={clsx(inputClass, className)} {...props} />;
}
export function Textarea({ className, ...props }: ComponentProps<"textarea">) {
  return <textarea className={clsx(inputClass, "min-h-[96px] leading-relaxed", className)} {...props} />;
}
export function Select({ className, ...props }: ComponentProps<"select">) {
  return <select className={clsx(inputClass, "appearance-none bg-[url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%2212%22 height=%2212%22 viewBox=%220 0 24 24%22 fill=%22none%22 stroke=%22%235b6478%22 stroke-width=%222%22><path d=%22m6 9 6 6 6-6%22/></svg>')] bg-[right_12px_center] bg-no-repeat pr-9", className)} {...props} />;
}

export function Divider({ className }: { className?: string }) {
  return <hr className={clsx("border-line", className)} />;
}
