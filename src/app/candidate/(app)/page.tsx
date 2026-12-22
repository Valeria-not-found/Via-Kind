import Link from "next/link";
import { ArrowRight, Sparkles, Sprout, Users, CalendarCheck } from "lucide-react";
import { requireCandidate } from "@/server/auth/session";
import { getFullCandidate, profileCompleteness } from "@/server/repo/candidates";
import { categorise, jobMatchesForCandidate, type JobMatch } from "@/server/repo/recommendations";
import { listApplicationsForCandidate } from "@/server/repo/applications";
import { getDb } from "@/server/db";
import { Badge, Card, EmptyState, LinkButton, PageHeader, ProgressBar, SectionTitle } from "@/components/ui";
import { JobCard } from "@/components/candidate/job-card";
import { StatusBadge } from "@/components/status";
import { explainMatch, firstName } from "@/lib/matching/explain";
import { formatRelative } from "@/lib/format";
import { ONBOARDING_STEPS } from "@/content/onboarding";

export const metadata = { title: "Home" };

export default async function CandidateHome() {
  const user = await requireCandidate();
  const c = (await getFullCandidate(user.candidateId))!;
  const completeness = profileCompleteness(c);
  const employed = c.profile.employment_status === "employed";
  const matches = await jobMatchesForCandidate(c);
  // Home shows practical, varied suggestions: skip roles whose employment type the
  // candidate didn't choose, and avoid repeating a role across the three rows.
  const practical = matches.filter((x) => !x.match.direct.practical.some((p) => p.key === "employment_type" && p.status === "mismatch"));
  const all = categorise(practical);
  const seen = new Set<string>();
  const pick = (list: JobMatch[]) => {
    const fresh = list.filter((x) => !seen.has(x.job.id)).slice(0, 3);
    const out = fresh.length ? fresh : list.slice(0, 3);
    out.forEach((x) => seen.add(x.job.id));
    return out;
  };
  const cats = { direct: pick(all.direct), complementary: pick(all.complementary), development: pick(all.development) };
  const apps = (await listApplicationsForCandidate(c.profile.id)).filter((a) => a.status !== "withdrawn");
  const period = new Date().toISOString().slice(0, 7);
  const checkinDone = employed && !!await getDb().get("SELECT 1 FROM checkins WHERE candidate_id = ? AND period = ?", c.profile.id, period);

  const hello = new Date().getHours() < 12 ? "Good morning" : new Date().getHours() < 18 ? "Good afternoon" : "Good evening";

  return (
    <>
      <PageHeader
        eyebrow={new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}
        title={`${hello}, ${firstName(user.fullName)}.`}
        description={employed ? "Your growth space. Private by default." : "Here's what may suit the way you work, explained."}
      />

      {c.profile.status === "draft" && (
        <Card className="mb-8 overflow-hidden">
          <div className="grid gap-6 p-6 sm:grid-cols-[1fr_auto] sm:items-center">
            <div>
              <Badge tone="blue">Profile in draft</Badge>
              <h2 className="mt-3 font-display text-[20px] font-bold">Finish your profile to start matching</h2>
              <p className="mt-1 text-[14px] text-ink-muted">
                Step {Math.min(c.profile.onboarding_step, ONBOARDING_STEPS.length)} of {ONBOARDING_STEPS.length} · {completeness.pct}% complete. Your progress is saved automatically.
              </p>
              <ProgressBar value={completeness.pct} label="Profile completeness" className="mt-4 max-w-md" />
            </div>
            <LinkButton href={`/candidate/onboarding/${ONBOARDING_STEPS[Math.min(c.profile.onboarding_step, ONBOARDING_STEPS.length) - 1].slug}`} size="lg">
              Continue <ArrowRight className="size-4" aria-hidden />
            </LinkButton>
          </div>
        </Card>
      )}

      {employed && (
        <Card className="mb-8 flex flex-col gap-4 bg-sage/50 p-6 sm:flex-row sm:items-center">
          <CalendarCheck className="size-8 text-sage-ink" aria-hidden />
          <div className="flex-1">
            <h2 className="font-display text-[18px] font-bold">{checkinDone ? "This month's check-in is done" : "Your monthly check-in is ready"}</h2>
            <p className="text-[14px] text-ink-muted">About two minutes. Private unless you choose to share something.</p>
          </div>
          <LinkButton href={checkinDone ? "/candidate/growth" : "/candidate/growth/checkin"} variant={checkinDone ? "secondary" : "primary"}>
            {checkinDone ? "View growth" : "Start check-in"}
          </LinkButton>
        </Card>
      )}

      {!employed && (
        <div className="flex flex-col gap-10">
          <RecommendationRow
            icon={<Users className="size-4" aria-hidden />}
            title="Strong direct matches"
            subtitle="Workplaces whose way of working aligns with yours."
            items={cats.direct}
            explain={(x) => explainMatch(x.match, { perspective: "candidate", candidateName: user.fullName, companyName: x.job.company_name }).alignments[0]}
          />
          <RecommendationRow
            icon={<Sparkles className="size-4" aria-hidden />}
            title="Where you could make a difference"
            subtitle="Teams that documented a need your experience speaks to."
            items={cats.complementary}
            explain={(x) => explainMatch(x.match, { perspective: "candidate", candidateName: user.fullName, companyName: x.job.company_name }).complementary[0]}
          />
          <RecommendationRow
            icon={<Sprout className="size-4" aria-hidden />}
            title="Room to grow"
            subtitle="Roles that support the development goals you set."
            items={cats.development}
            explain={(x) => explainMatch(x.match, { perspective: "candidate", candidateName: user.fullName, companyName: x.job.company_name }).development[0]}
          />
        </div>
      )}

      <section className="mt-12" aria-labelledby="apps">
        <SectionTitle id="apps" action={<Link className="kv-link text-[13.5px]" href="/candidate/applications">View all</Link>}>Your applications</SectionTitle>
        {apps.length === 0 ? (
          <EmptyState title="No applications yet" action={<LinkButton href="/candidate/discover" variant="secondary">Discover companies</LinkButton>}>
            When you apply, you&apos;ll be able to follow every step here.
          </EmptyState>
        ) : (
          <Card as="section" className="divide-y divide-line">
            {apps.slice(0, 4).map((a) => (
              <Link key={a.id} href={`/candidate/applications#${a.id}`} className="flex items-center gap-4 px-5 py-4 hover:bg-ivory/60">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{a.job_title}</p>
                  <p className="text-[13px] text-ink-muted">{a.company_name} · updated {formatRelative(a.updated_at)}</p>
                </div>
                <StatusBadge status={a.status} />
              </Link>
            ))}
          </Card>
        )}
      </section>
    </>
  );
}

function RecommendationRow({ icon, title, subtitle, items, explain }: { icon: React.ReactNode; title: string; subtitle: string; items: JobMatch[]; explain: (x: JobMatch) => string | undefined }) {
  return (
    <section aria-label={title}>
      <div className="mb-4 flex items-end justify-between gap-4">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 flex size-8 items-center justify-center rounded-[9px] bg-white text-navy ring-1 ring-line">{icon}</span>
          <div>
            <h2 className="font-display text-[18px] font-bold">{title}</h2>
            <p className="text-[13.5px] text-ink-muted">{subtitle}</p>
          </div>
        </div>
        <Link href="/candidate/discover?tab=jobs" className="kv-link hidden text-[13.5px] sm:block">All roles</Link>
      </div>
      {items.length === 0 ? (
        <p className="rounded-[12px] border border-dashed border-line-strong px-5 py-6 text-[14px] text-ink-muted">
          Nothing here yet. Completing your working-style questions and goals helps KINDVA find these.
        </p>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {items.map((x) => <JobCard key={x.job.id} job={x.job} match={x.match} highlight={explain(x)} />)}
        </div>
      )}
    </section>
  );
}
