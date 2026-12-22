import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireEmployer } from "@/server/auth/session";
import { getCompany, getCompanyOpportunities, getDnaAnswers, valuedValues } from "@/server/repo/companies";
import { DnaEditor } from "@/components/employer/editors";
import { ImportanceEditor } from "@/components/onboarding/priorities";
import { saveCompanyPrioritiesAction } from "@/app/actions/employer";
import { PageHeader } from "@/components/ui";
import { EMPLOYER_STEPS } from "@/content/onboarding";

export const metadata = { title: "Edit Workplace DNA" };

export default async function DnaEdit({ params }: { params: Promise<{ part: string }> }) {
  const { part } = await params;
  const user = await requireEmployer();
  const c = (await getCompany(user.companyId))!;
  const step = EMPLOYER_STEPS.find((s) => s.slug === (part === "valued" ? "dna" : part));
  if (!step || !["valued", "priorities", "reality"].includes(part)) notFound();
  const done = "/employer/dna?saved=1";
  const v = await valuedValues(c.id);
  return (
    <div className="mx-auto max-w-3xl">
      <Link href="/employer/dna" className="mb-5 inline-flex items-center gap-1.5 text-[13.5px] text-ink-muted hover:text-navy"><ArrowLeft className="size-4" aria-hidden /> Workplace DNA</Link>
      <PageHeader title={step.title} description={step.intro} />
      {part === "valued" && <DnaEditor mode="valued" initial={await getDnaAnswers(c.id, "valued")} initialOpportunities={await getCompanyOpportunities(c.id)} next={done} />}
      {part === "reality" && <DnaEditor mode="current" initial={await getDnaAnswers(c.id, "current")} valued={await getDnaAnswers(c.id, "valued")} initialNote={c.reality_note ?? ""} next={done} />}
      {part === "priorities" && <ImportanceEditor perspective="employer" values={v.values} initial={v.importance} onSave={saveCompanyPrioritiesAction} next={done} />}
    </div>
  );
}
