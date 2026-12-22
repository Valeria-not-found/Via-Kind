import { requireEmployer } from "@/server/auth/session";
import { getTeam } from "@/server/repo/companies";
import { Badge, Card, EmptyState, LinkButton, Notice, PageHeader } from "@/components/ui";
import { DIMENSIONS, DIMENSION_LIST } from "@/lib/matching/dimensions";

export const metadata = { title: "Team profile" };

export default async function TeamPage({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  const { saved } = await searchParams;
  const user = await requireEmployer();
  const t = await getTeam(user.companyId);
  return (
    <>
      <PageHeader title="Team profile" description="Used for complementary recommendations. Visible to your hiring team only, never to candidates." actions={<LinkButton href="/employer/team/edit" variant="secondary">{t ? "Edit team profile" : "Create team profile"}</LinkButton>} />
      {saved && <Notice tone="sage" className="mb-6">Saved. Complementary recommendations now use the updated team needs.</Notice>}
      {!t ? (
        <EmptyState title="No team profile yet" action={<LinkButton href="/employer/team/edit">Describe your team</LinkButton>}>Without one, KINDVA can&apos;t suggest complementary candidates: differences are only treated as valuable when a team documents a specific need.</EmptyState>
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-[18px] font-bold">{t.team.name}</h2>
              <Badge tone="amber">Illustrative · aggregated</Badge>
            </div>
            <p className="mt-1 text-[13px] text-ink-muted">{t.team.size} people. Describes the team overall, not individuals.</p>
            {t.team.strengths && <p className="mt-3 text-[14px] leading-relaxed"><span className="font-semibold">Already brings: </span>{t.team.strengths}</p>}
            <ul className="mt-5 flex flex-col gap-3">
              {DIMENSION_LIST.filter((d) => t.traits[d.key] != null).map((d) => {
                const val = t.traits[d.key]!;
                return (
                  <li key={d.key}>
                    <div className="flex justify-between text-[12.5px]"><span className="font-semibold">{d.label}</span><span className="text-ink-muted">{val <= 0.35 ? d.low : val >= 0.65 ? d.high : "Balanced"}</span></div>
                    <div className="relative mt-1 h-1.5 rounded-full bg-line" role="img" aria-label={`${d.label}: ${Math.round(val * 100)}% towards ${d.high}`}>
                      <span className="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-navy" style={{ left: `${val * 100}%` }} />
                    </div>
                  </li>
                );
              })}
            </ul>
          </Card>
          <Card className="p-5 sm:p-6">
            <h2 className="font-display text-[18px] font-bold">Documented needs</h2>
            <ul className="mt-3 flex flex-col gap-3">
              {t.needs.map((n) => (
                <li key={n.id} className="rounded-[12px] bg-ivory p-3.5 ring-1 ring-line">
                  <p className="text-[13.5px] font-semibold">
                    {n.kind === "skill" ? `Skill: ${n.skill}` : `More ${(n.direction === "higher" ? DIMENSIONS[n.dimension!].high : DIMENSIONS[n.dimension!].low).toLowerCase()} (${DIMENSIONS[n.dimension!].label.toLowerCase()})`}
                  </p>
                  <p className="mt-0.5 text-[13px] text-ink-muted">{n.note}</p>
                </li>
              ))}
              {t.needs.length === 0 && <li className="text-[13.5px] text-ink-muted">No needs documented, so no complementary recommendations will be made.</li>}
            </ul>
          </Card>
        </div>
      )}
    </>
  );
}
