import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireEmployer } from "@/server/auth/session";
import { getFullCandidate, type FullCandidate } from "@/server/repo/candidates";
import { getCompany, getJob } from "@/server/repo/companies";
import { employerAccess, logAccess } from "@/server/repo/applications";
import { matchWithCandidate } from "@/server/repo/matching";
import type { MatchResult } from "@/lib/matching/types";
import { Avatar, Badge, EmptyState, LinkButton, Notice, PageHeader } from "@/components/ui";
import { QualificationBadge, bandTone } from "@/components/match";
import { BAND_LABEL, explainMatch } from "@/lib/matching/explain";
import { DIMENSION_LIST, GROWTH, phraseFor } from "@/lib/matching/dimensions";

export const metadata = { title: "Compare candidates" };

export default async function ComparePage({ searchParams }: { searchParams: Promise<{ ids?: string | string[]; job?: string }> }) {
  const sp = await searchParams;
  const user = await requireEmployer();
  const company = (await getCompany(user.companyId))!;
  const job = sp.job ? await getJob(sp.job) : undefined;
  const jobOk = job && job.company_id === company.id ? job : undefined;
  const ids = [...new Set([sp.ids ?? []].flat())].slice(0, 4);
  const rows: { c: FullCandidate; access: NonNullable<Awaited<ReturnType<typeof employerAccess>>>; match: MatchResult; ex: ReturnType<typeof explainMatch> }[] = [];
  for (const id of ids) {
    const access = await employerAccess(company.id, id);
    const c = access && (await getFullCandidate(id));
    if (!access || !c) continue;
    const match = await matchWithCandidate(c, company.id, jobOk?.id);
    if (!match) continue;
    await logAccess(user.id, company.id, id, "compared");
    rows.push({ c, access, match, ex: explainMatch(match, { perspective: "employer", candidateName: c.profile.full_name, companyName: company.name, jobTitle: jobOk?.title }) });
  }
  const back = jobOk ? `/employer/jobs/${jobOk.id}` : "/employer/candidates";

  if (rows.length < 2)
    return (
      <>
        <PageHeader title="Compare candidates" />
        <EmptyState title="Choose at least two candidates" action={<LinkButton href={back} variant="secondary">Back to candidates</LinkButton>}>Tick “Compare” on two to four candidate cards, then select “Compare selected”.</EmptyState>
      </>
    );

  return (
    <>
      <Link href={back} className="mb-5 inline-flex items-center gap-1.5 text-[13.5px] text-ink-muted hover:text-navy"><ArrowLeft className="size-4" aria-hidden /> Back</Link>
      <PageHeader title="Compare candidates" description={`Side by side${jobOk ? ` for ${jobOk.title}` : " against your company culture"}. Shown in the order you selected. This is not a ranking: each person brings something different.`} />
      <div className="kv-card overflow-x-auto">
        <table className="w-full min-w-[720px] border-collapse">
          <caption className="sr-only">Candidate comparison</caption>
          <thead>
            <tr>
              <td className="w-44" />
              {rows.map(({ c }) => (
                <th key={c.profile.id} scope="col" className="px-4 py-4 text-left align-top">
                  <Link href={`/employer/candidates/${c.profile.id}${jobOk ? `?job=${jobOk.id}` : ""}`} className="flex items-center gap-2.5 hover:text-blue">
                    <Avatar name={c.profile.full_name} size={36} />
                    <span>
                      <span className="block font-display text-[15px] font-bold">{c.profile.full_name}</span>
                      <span className="block text-[12px] font-normal text-ink-muted">{c.profile.headline}</span>
                    </span>
                  </Link>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr><Head>Direct</Head>{rows.map((r) => <Cell key={r.c.profile.id}><Badge tone={bandTone(r.match.direct.band)}>{BAND_LABEL[r.match.direct.band]}</Badge><p className="mt-1.5 text-ink-muted">{r.ex.alignments[0] ?? "—"}</p></Cell>)}</tr>
            <tr><Head>Potential differences</Head>{rows.map((r) => <Cell key={r.c.profile.id}>{r.ex.differences.length ? <ul className="flex flex-col gap-1">{r.ex.differences.slice(0, 3).map((d, i) => <li key={i}>{d}</li>)}</ul> : <span className="text-ink-soft">None identified</span>}</Cell>)}</tr>
            <tr><Head>Complementary</Head>{rows.map((r) => <Cell key={r.c.profile.id}>{r.match.complementary.status === "identified" ? <><Badge tone={r.match.complementary.strength === "strong" ? "sage" : "neutral"}>{r.match.complementary.strength === "strong" ? "Strong evidence" : "Some evidence"}</Badge><p className="mt-1.5">{r.ex.complementary[0]}</p></> : <span className="text-ink-soft">No documented need addressed</span>}</Cell>)}</tr>
            <tr><Head>Development</Head>{rows.map((r) => <Cell key={r.c.profile.id}><Badge tone={bandTone(r.match.development.band)}>{BAND_LABEL[r.match.development.band]}</Badge><p className="mt-1.5 text-ink-muted">{r.access.allowed.has("goals") ? r.c.goals.map((g) => GROWTH[g].goal).join(", ") || "No goals set" : "Goals not shared"}</p></Cell>)}</tr>
            <tr><Head>Qualifications</Head>{rows.map((r) => <Cell key={r.c.profile.id}>{r.match.qualifications.status === "no_requirements" ? <span className="text-ink-soft">No requirements</span> : <QualificationBadge match={r.match} />}</Cell>)}</tr>
            <tr><Head>Skills</Head>{rows.map((r) => <Cell key={r.c.profile.id}>{r.access.allowed.has("skills") ? r.c.skills.slice(0, 8).map((s) => s.name).join(", ") || "—" : <span className="text-ink-soft">Not shared</span>}</Cell>)}</tr>
            {DIMENSION_LIST.map((d) => (
              <tr key={d.key}>
                <Head>{d.label}</Head>
                {rows.map((r) => {
                  const v = r.c.preferences[d.key]?.value;
                  return <Cell key={r.c.profile.id}>{!r.access.allowed.has("working_style") ? <span className="text-ink-soft">Not shared</span> : v == null ? <span className="text-ink-soft">Not answered</span> : phraseFor(d.key, v)}</Cell>;
                })}
              </tr>
            ))}
            <tr><Head>Confidence</Head>{rows.map((r) => <Cell key={r.c.profile.id}><span className="text-ink-muted">{r.ex.limitations[0]}</span></Cell>)}</tr>
          </tbody>
        </table>
      </div>
      <Notice tone="lavender" className="mt-6">Differences are not deficits. Unanswered questions are treated as unknown, never as disagreement.</Notice>
    </>
  );
}

function Cell({ children }: { children: React.ReactNode }) {
  return <td className="border-t border-line px-4 py-3 align-top text-[13.5px]">{children}</td>;
}
function Head({ children }: { children: React.ReactNode }) {
  return <th scope="row" className="w-44 border-t border-line bg-ivory/60 px-4 py-3 text-left align-top text-[12.5px] font-semibold text-ink-muted">{children}</th>;
}
