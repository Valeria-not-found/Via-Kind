import Link from "next/link";
import { clsx } from "clsx";
import { requireCandidate } from "@/server/auth/session";
import { getFullCandidate } from "@/server/repo/candidates";
import { jobMatchesForCandidate, personalisedFeed } from "@/server/repo/recommendations";
import { listOpenJobs, listPublishedCompanies } from "@/server/repo/companies";
import { CompanyMark, EmptyState, LinkButton, Notice, PageHeader } from "@/components/ui";
import { FeedPostCard } from "@/components/feed/feed-post";
import { JobCard } from "@/components/candidate/job-card";
import { explainMatch } from "@/lib/matching/explain";

export const metadata = { title: "Discover" };

const TABS = [
  { key: "feed", label: "For you" },
  { key: "jobs", label: "Roles" },
  { key: "companies", label: "Companies" },
  { key: "saved", label: "Saved" },
];

export default async function DiscoverPage({ searchParams }: { searchParams: Promise<{ tab?: string; welcome?: string; type?: string }> }) {
  const sp = await searchParams;
  const tab = TABS.some((t) => t.key === sp.tab) ? sp.tab! : "feed";
  const user = await requireCandidate();
  const c = (await getFullCandidate(user.candidateId))!;
  return (
    <div className="mx-auto max-w-3xl">
      {sp.welcome && (
        <Notice tone="sage" title="Your profile is live" className="mb-6">
          Employers can now discover the sections you made visible. Below are companies and roles that may suit the way you work, each with an explanation.
        </Notice>
      )}
      <PageHeader title="Discover" description="Personalised to your preferences and goals. Ordered by relevance to you, never by popularity." />
      <nav aria-label="Discover sections" className="sticky top-14 z-20 -mx-4 mb-6 flex gap-1 overflow-x-auto bg-ivory/90 px-4 py-2 backdrop-blur lg:top-16">
        {TABS.map((t) => (
          <Link key={t.key} href={`/candidate/discover${t.key === "feed" ? "" : `?tab=${t.key}`}`} aria-current={tab === t.key ? "page" : undefined} className={clsx("whitespace-nowrap rounded-full px-4 py-1.5 text-[13.5px] font-medium", tab === t.key ? "bg-navy text-ivory" : "text-ink-muted hover:bg-navy/5 hover:text-navy")}>
            {t.label}
          </Link>
        ))}
      </nav>

      {(tab === "feed" || tab === "saved") && await (async () => {
        const posts = await personalisedFeed(c, user.id, { savedOnly: tab === "saved" });
        return posts.length === 0 ? (
          <EmptyState title={tab === "saved" ? "Nothing saved yet" : "No posts yet"}>{tab === "saved" ? "Save posts to come back to them later." : "Companies' posts will appear here."}</EmptyState>
        ) : (
          <div className="mx-auto flex max-w-[540px] flex-col gap-6">{posts.map((p) => <FeedPostCard key={p.id} p={p} />)}</div>
        );
      })()}

      {tab === "jobs" && await (async () => {
        const matches = await jobMatchesForCandidate(c);
        const open = await listOpenJobs();
        if (open.length === 0) return <EmptyState title="No open roles right now" />;
        return (
          <>
            <p className="mb-4 text-[13.5px] text-ink-muted">Each card shows three separate kinds of compatibility. Roles are ordered by how well the way they work aligns with yours; open any role for the full explanation.</p>
            <div className="grid gap-4 sm:grid-cols-2">
              {matches.length
                ? [...matches].sort((a, b) => (b.match.direct.score ?? 0) - (a.match.direct.score ?? 0)).map((x) => (
                    <JobCard key={x.job.id} job={x.job} match={x.match} highlight={explainMatch(x.match, { perspective: "candidate", candidateName: user.fullName, companyName: x.job.company_name }).alignments[0]} />
                  ))
                : open.map((j) => <JobCard key={j.id} job={j} />)}
            </div>
          </>
        );
      })()}

      {tab === "companies" && (
        <div className="grid gap-4 sm:grid-cols-2">
          {(await listPublishedCompanies()).map((co) => (
            <Link key={co.id} href={`/candidate/companies/${co.slug}`} className="kv-card flex gap-4 p-5 transition-all hover:-translate-y-0.5 hover:shadow-lift">
              <CompanyMark name={co.name} color={co.brand_color} size={48} />
              <span className="min-w-0">
                <span className="block font-display text-[16px] font-bold">{co.name}</span>
                <span className="block text-[12.5px] text-ink-muted">{co.industry} · {co.location}</span>
                {co.tagline && <span className="mt-1.5 block text-[13.5px] text-navy-80">{co.tagline}</span>}
              </span>
            </Link>
          ))}
        </div>
      )}

      {c.profile.status === "draft" && (
        <Notice tone="blue" className="mt-8">Your profile is still a draft, so recommendations use only what you&apos;ve shared so far. <LinkButton href="/candidate/onboarding" variant="ghost" size="sm">Continue setup</LinkButton></Notice>
      )}
    </div>
  );
}
