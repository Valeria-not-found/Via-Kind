import { requireEmployer } from "@/server/auth/session";
import { getCompany, getCompanyOpportunities, valuedValues } from "@/server/repo/companies";
import { ValuesVsReality } from "@/components/company/company-profile";
import { Card, LinkButton, Notice, PageHeader } from "@/components/ui";
import { DIMENSION_LIST, GROWTH, IMPORTANCE_LABEL } from "@/lib/matching/dimensions";

export const metadata = { title: "Workplace DNA" };

export default async function DnaPage({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  const { saved } = await searchParams;
  const user = await requireEmployer();
  const c = (await getCompany(user.companyId))!;
  const v = await valuedValues(c.id);
  const cur = await valuedValues(c.id, "company_current");
  const opps = await getCompanyOpportunities(c.id);
  return (
    <>
      <PageHeader title="Workplace DNA" description="How you describe your culture, how you weight it in matching, and how you currently work. Changes recalculate recommendations straight away." />
      {saved && <Notice tone="sage" className="mb-6">Saved. Recommendations now use your updated Workplace DNA.</Notice>}
      <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
        <div>
          <ValuesVsReality valued={v.values} current={cur.values} importance={v.importance} note={c.reality_note} />
          <div className="mt-3 flex flex-wrap gap-2">
            <LinkButton href="/employer/dna/valued" variant="secondary" size="sm">Edit what we value</LinkButton>
            <LinkButton href="/employer/dna/reality" variant="secondary" size="sm">Edit how we currently work</LinkButton>
          </div>
        </div>
        <div className="flex flex-col gap-6">
          <Card className="p-5">
            <h2 className="font-display text-[16px] font-bold">Matching weights</h2>
            <p className="mt-1 text-[13px] text-ink-muted">Different weights produce different recommendations.</p>
            <ul className="mt-3 flex flex-col gap-1.5 text-[13.5px]">
              {DIMENSION_LIST.map((d) => (
                <li key={d.key} className="flex justify-between gap-2"><span>{d.label}</span><span className="text-ink-muted">{v.importance[d.key] ? IMPORTANCE_LABEL[v.importance[d.key]!] : "Not set"}</span></li>
              ))}
            </ul>
            <LinkButton href="/employer/dna/priorities" variant="secondary" size="sm" className="mt-4">Edit weights</LinkButton>
          </Card>
          <Card className="p-5">
            <h2 className="font-display text-[16px] font-bold">Development opportunities</h2>
            <p className="mt-2 text-[13.5px] text-ink-muted">{opps.length ? opps.map((g) => GROWTH[g].offer).join(" · ") : "None listed."}</p>
            <LinkButton href="/employer/dna/valued" variant="ghost" size="sm" className="mt-2">Edit</LinkButton>
          </Card>
        </div>
      </div>
    </>
  );
}
