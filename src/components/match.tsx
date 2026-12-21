import { AlertTriangle, CheckCircle2, CircleDashed, Info, Sparkles, Sprout, Users, XCircle } from "lucide-react";
import { clsx } from "clsx";
import type { ReactNode } from "react";
import { DIMENSIONS, DIMENSION_LIST, IMPORTANCE_LABEL, type DimensionKey } from "@/lib/matching/dimensions";
import type { Band, MatchResult, PreferenceSet } from "@/lib/matching/types";
import { BAND_LABEL, explainMatch, type Perspective } from "@/lib/matching/explain";
import { Badge, type Tone } from "@/components/ui";

const BAND_TONE: Record<Band, Tone> = { strong: "blue", good: "lavender", partial: "neutral", low: "amber", insufficient: "neutral" };

export function bandTone(b: Band): Tone {
  return BAND_TONE[b];
}

/** Compact three-facet summary. Deliberately three separate indicators, never one score. */
export function MatchFacets({ match }: { match: MatchResult; size?: "sm" | "md" }) {
  const comp = match.complementary;
  const compLabel = comp.status === "identified" ? (comp.strength === "strong" ? "Strong" : "Possible") : comp.status === "no_team_profile" ? "No team data" : "None found";
  const compOn = comp.status === "identified";
  const items: { icon: ReactNode; label: string; short?: string; value: string; on: boolean; strong: boolean }[] = [
    { icon: <Users className="size-3.5" aria-hidden />, label: "Direct", value: BAND_LABEL[match.direct.band], on: ["strong", "good"].includes(match.direct.band), strong: match.direct.band === "strong" },
    { icon: <Sparkles className="size-3.5" aria-hidden />, label: "Complementary", short: "Complement", value: compLabel, on: compOn, strong: comp.strength === "strong" },
    { icon: <Sprout className="size-3.5" aria-hidden />, label: "Growth", value: BAND_LABEL[match.development.band], on: ["strong", "good"].includes(match.development.band), strong: match.development.band === "strong" },
  ];
  return (
    <dl className="grid grid-cols-3 overflow-hidden rounded-[10px] border border-line bg-ivory/60">
      {items.map((it) => (
        <div key={it.label} className="flex min-w-0 flex-col gap-0.5 border-l border-line px-2.5 py-2 first:border-l-0">
          <dt className="flex items-center gap-1 truncate text-[11px] text-ink-muted">
            {it.icon}
            {it.short ? (
              <><span className="truncate sm:hidden" aria-hidden>{it.short}</span><span className="hidden truncate sm:inline" aria-hidden>{it.label}</span><span className="sr-only">{it.label}</span></>
            ) : (
              <span className="truncate">{it.label}</span>
            )}
          </dt>
          <dd className={clsx("truncate text-[13px] font-semibold", it.strong ? "text-blue" : it.on ? "text-navy" : "text-ink-soft")}>{it.value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function QualificationBadge({ match }: { match: MatchResult }) {
  const q = match.qualifications;
  if (q.status === "no_requirements") return null;
  if (q.status === "missing_required")
    return <Badge tone="rose" icon={<XCircle className="size-3.5" aria-hidden />}>Missing a required qualification</Badge>;
  return <Badge tone="sage" icon={<CheckCircle2 className="size-3.5" aria-hidden />}>Meets required qualifications</Badge>;
}

function Section({ icon, title, badge, children, description }: { icon: ReactNode; title: string; badge?: ReactNode; children: ReactNode; description: string }) {
  return (
    <section className="border-t border-line py-5 first:border-t-0 first:pt-0">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-[9px] bg-ivory text-navy ring-1 ring-line">{icon}</span>
          <div>
            <h3 className="font-display text-[15.5px] font-bold">{title}</h3>
            <p className="text-[12.5px] text-ink-muted">{description}</p>
          </div>
        </div>
        {badge}
      </div>
      <div className="mt-3 pl-11">{children}</div>
    </section>
  );
}

function Bullets({ items, tone }: { items: string[]; tone: "pos" | "diff" | "neutral" }) {
  if (!items.length) return null;
  const dot = tone === "pos" ? "bg-blue" : tone === "diff" ? "bg-amber-ink" : "bg-ink-soft";
  return (
    <ul className="flex flex-col gap-2 text-[14px] leading-relaxed text-navy-80">
      {items.map((t, i) => (
        <li key={i} className="flex gap-2.5">
          <span className={clsx("mt-[9px] size-1.5 shrink-0 rounded-full", dot)} aria-hidden />
          <span>{t}</span>
        </li>
      ))}
    </ul>
  );
}

/** Full, explained match. Used on job pages (candidate view) and candidate pages (employer view). */
export function MatchExplanation({
  match,
  perspective,
  candidateName,
  companyName,
  jobTitle,
  hideDimensionDetail,
}: {
  match: MatchResult;
  perspective: Perspective;
  candidateName: string;
  companyName: string;
  jobTitle?: string;
  /** Set when the candidate has not shared their working-style profile with this viewer. */
  hideDimensionDetail?: boolean;
}) {
  const ex = explainMatch(match, { perspective, candidateName, companyName, jobTitle });
  const d = match.direct;
  return (
    <div>
      <Section
        icon={<Users className="size-4" aria-hidden />}
        title="Direct compatibility"
        description={perspective === "candidate" ? "How naturally you could work in this environment." : "How naturally this candidate could work in your environment."}
        badge={<Badge tone={BAND_TONE[d.band]}>{BAND_LABEL[d.band]}</Badge>}
      >
        <Bullets items={ex.alignments.slice(0, 4)} tone="pos" />
        {ex.differences.length > 0 && (
          <div className="mt-3">
            <p className="mb-1.5 text-[12.5px] font-semibold uppercase tracking-wide text-amber-ink">Potential differences</p>
            <Bullets items={ex.differences} tone="diff" />
          </div>
        )}
        {ex.alignments.length === 0 && ex.differences.length === 0 && <p className="text-[14px] text-ink-muted">Not enough shared information to compare working styles yet.</p>}
        {hideDimensionDetail ? (
          <p className="mt-3 text-[12.5px] text-ink-muted">The candidate hasn&apos;t shared their detailed working-style profile, so the dimension-by-dimension comparison is hidden.</p>
        ) : (
          <DimensionComparisonTable match={match} perspective={perspective} />
        )}
      </Section>

      <Section
        icon={<Sparkles className="size-4" aria-hidden />}
        title="Complementary contribution"
        description={perspective === "candidate" ? "What you could bring that the team has said it lacks." : "What this candidate could bring that your team documented as a need."}
        badge={
          match.complementary.status === "identified" ? (
            <Badge tone={match.complementary.strength === "strong" ? "sage" : "neutral"}>{match.complementary.strength === "strong" ? "Strong evidence" : "Some evidence"}</Badge>
          ) : undefined
        }
      >
        {match.complementary.status === "identified" ? (
          <>
            <Bullets items={ex.complementary} tone="pos" />
            <details className="mt-2 text-[13px]">
              <summary className="cursor-pointer text-blue">Show evidence</summary>
              <ul className="mt-2 flex flex-col gap-1.5 text-ink-muted">
                {match.complementary.contributions.flatMap((c) => c.evidence).map((e, i) => (
                  <li key={i}>• {e}</li>
                ))}
              </ul>
            </details>
          </>
        ) : (
          <p className="text-[14px] text-ink-muted">
            {match.complementary.status === "no_team_profile"
              ? "The employer hasn't documented team needs, so no complementary contribution can be assessed."
              : "No documented team need matches this profile. That's not a negative signal, just no specific evidence."}
          </p>
        )}
      </Section>

      <Section
        icon={<Sprout className="size-4" aria-hidden />}
        title="Development opportunity"
        description={perspective === "candidate" ? "Whether this role supports the goals you set." : "Whether your role supports the goals this candidate set."}
        badge={<Badge tone={BAND_TONE[match.development.band]}>{BAND_LABEL[match.development.band]}</Badge>}
      >
        {ex.development.length ? <Bullets items={ex.development} tone="pos" /> : <p className="text-[14px] text-ink-muted">No overlap between stated goals and documented opportunities.</p>}
      </Section>

      {match.qualifications.status !== "no_requirements" && (
        <Section icon={<CheckCircle2 className="size-4" aria-hidden />} title="Qualifications" description="Evaluated separately from working style." badge={<QualificationBadge match={match} />}>
          <ul className="grid gap-1.5 text-[14px] sm:grid-cols-2">
            {[...match.qualifications.required.map((r) => ({ ...r, required: true })), ...match.qualifications.preferred.map((r) => ({ ...r, required: false }))].map((r) => (
              <li key={r.name} className="flex items-center gap-2">
                {r.met ? <CheckCircle2 className="size-4 text-sage-ink" aria-label="Met" /> : r.required ? <XCircle className="size-4 text-rose-ink" aria-label="Not met" /> : <CircleDashed className="size-4 text-ink-soft" aria-label="Not met" />}
                <span>{r.name}</span>
                <span className="text-[12px] text-ink-soft">{r.required ? "required" : "preferred"}</span>
              </li>
            ))}
          </ul>
          {ex.qualifications.length > 0 && <p className="mt-2 text-[13px] text-ink-muted">{ex.qualifications.join(" ")}</p>}
        </Section>
      )}

      <div className="mt-2 rounded-[12px] bg-ivory p-4 ring-1 ring-line">
        <p className="mb-1.5 flex items-center gap-1.5 text-[12.5px] font-semibold text-navy"><Info className="size-3.5" aria-hidden /> Limitations and missing information</p>
        <ul className="flex flex-col gap-1 text-[12.5px] leading-relaxed text-ink-muted">
          {ex.limitations.map((l, i) => <li key={i}>{l}</li>)}
        </ul>
      </div>
    </div>
  );
}

function DimensionComparisonTable({ match, perspective }: { match: MatchResult; perspective: Perspective }) {
  return (
    <details className="mt-4 group">
      <summary className="cursor-pointer text-[13px] font-medium text-blue">Compare all eight dimensions</summary>
      <div className="mt-3 flex flex-col gap-3">
        {match.direct.dimensions.map((d) => (
          <div key={d.key}>
            <div className="mb-1 flex items-center justify-between text-[12.5px]">
              <span className="font-medium">{DIMENSIONS[d.key].label}</span>
              <span className="text-ink-muted">
                {d.status === "missing" ? `Missing (${d.missingSide === "candidate" ? (perspective === "candidate" ? "you" : "candidate") : d.missingSide === "employer" ? "employer" : "both"})` : d.status === "aligned" ? "Aligned" : d.status === "close" ? "Close" : "Different"}
                {d.employerSource === "job" && " · role-specific"}
              </span>
            </div>
            <DualScale candidate={d.candidate} employer={d.employer} dim={d.key} perspective={perspective} />
          </div>
        ))}
        <p className="flex items-center gap-4 text-[11.5px] text-ink-muted">
          <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-blue" /> {perspective === "candidate" ? "You" : "Candidate"}</span>
          <span className="flex items-center gap-1.5"><span className="size-2.5 rotate-45 rounded-[2px] bg-navy" /> {perspective === "candidate" ? "Workplace" : "Your workplace"}</span>
        </p>
      </div>
    </details>
  );
}

function DualScale({ candidate, employer, dim, perspective }: { candidate: number | null; employer: number | null; dim: DimensionKey; perspective: Perspective }) {
  const def = DIMENSIONS[dim];
  const label = `${def.label}: ${perspective === "candidate" ? "you" : "candidate"} ${candidate === null ? "no answer" : Math.round(candidate * 100) + "% towards " + def.high}; workplace ${employer === null ? "no answer" : Math.round(employer * 100) + "% towards " + def.high}.`;
  return (
    <div role="img" aria-label={label}>
      <div className="relative h-1.5 rounded-full bg-line">
        {candidate !== null && <span className="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-blue ring-2 ring-white" style={{ left: `${candidate * 100}%` }} />}
        {employer !== null && <span className="absolute top-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rotate-45 rounded-[2px] bg-navy ring-2 ring-white" style={{ left: `${employer * 100}%` }} />}
      </div>
      <div className="mt-1 flex justify-between text-[11px] text-ink-soft" aria-hidden>
        <span>{def.low}</span>
        <span>{def.high}</span>
      </div>
    </div>
  );
}

/** Working-style profile: one clear scale per dimension, with plain-language explanation and importance. */
export function WorkingStyleProfile({ prefs, compact }: { prefs: PreferenceSet; compact?: boolean }) {
  return (
    <ul className={clsx("grid gap-x-8", compact ? "gap-y-4 sm:grid-cols-2" : "gap-y-5 md:grid-cols-2")}>
      {DIMENSION_LIST.map((def) => {
        const p = prefs[def.key];
        const v = typeof p?.value === "number" ? p.value : null;
        const text =
          v === null
            ? p?.reason === "depends"
              ? "It depends on the situation"
              : p?.reason === "explore"
                ? "Would like to explore this"
                : p?.reason === "no_preference"
                  ? "No particular preference"
                  : "Not answered yet"
            : v <= 0.35
              ? `Leans towards ${def.low.toLowerCase()}`
              : v >= 0.65
                ? `Leans towards ${def.high.toLowerCase()}`
                : "Balanced between both";
        return (
          <li key={def.key}>
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-[13.5px] font-semibold">{def.label}</span>
              {p?.importance && p.importance !== "flexible" && p.importance !== "none" && (
                <span className={clsx("text-[11px] font-semibold uppercase tracking-wide", p.importance === "essential" ? "text-blue" : "text-ink-muted")}>{IMPORTANCE_LABEL[p.importance]}</span>
              )}
            </div>
            <div className="relative mt-2 h-2 rounded-full bg-line" role="img" aria-label={`${def.label}: ${text}.`}>
              <span className="absolute inset-y-0 left-1/2 w-px bg-line-strong" aria-hidden />
              {v !== null ? (
                <span className="absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-blue ring-[3px] ring-white shadow-card transition-[left] duration-700" style={{ left: `${v * 100}%` }} />
              ) : (
                <span className="absolute inset-0 rounded-full border border-dashed border-line-strong bg-white" />
              )}
            </div>
            <div className="mt-1.5 flex justify-between text-[11.5px] text-ink-soft" aria-hidden>
              <span>{def.low}</span>
              <span>{def.high}</span>
            </div>
            {!compact && <p className="mt-1 text-[13px] text-ink-muted">{text}. <span className="text-ink-soft">{def.explainer}</span></p>}
          </li>
        );
      })}
    </ul>
  );
}

export function EvidenceNote({ children }: { children: ReactNode }) {
  return (
    <p className="flex items-start gap-1.5 text-[12px] text-ink-muted">
      <AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden />
      {children}
    </p>
  );
}
