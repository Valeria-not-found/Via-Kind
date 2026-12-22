import { notFound } from "next/navigation";
import { requireEmployer } from "@/server/auth/session";
import { getCompany, getCompanyOpportunities, getDnaAnswers, getTeam, valuedValues } from "@/server/repo/companies";
import { EMPLOYER_STEPS } from "@/content/onboarding";
import { StepHeader } from "@/components/onboarding/step-header";
import { ImportanceEditor } from "@/components/onboarding/priorities";
import { CompanyForm, DnaEditor, JobForm, TeamEditor } from "@/components/employer/editors";
import { saveCompanyPrioritiesAction } from "@/app/actions/employer";
import { Notice } from "@/components/ui";

export async function generateMetadata({ params }: { params: Promise<{ step: string }> }) {
  const { step } = await params;
  return { title: EMPLOYER_STEPS.find((s) => s.slug === step)?.title ?? "Set up your company" };
}

export default async function EmployerOnboardingStep({ params }: { params: Promise<{ step: string }> }) {
  const { step } = await params;
  const def = EMPLOYER_STEPS.find((s) => s.slug === step);
  if (!def) notFound();
  const user = await requireEmployer();
  const c = (await getCompany(user.companyId))!;
  const nextSlug = (EMPLOYER_STEPS as readonly { slug: string }[])[def.n]?.slug;
  const next = nextSlug ? `/employer/onboarding/${nextSlug}` : "/employer";
  const header = <StepHeader n={def.n} total={EMPLOYER_STEPS.length} title={def.title} intro={def.intro} />;

  switch (def.slug) {
    case "company":
      return (
        <>
          {header}
          <CompanyForm next={next} c={{ ...c, contact_email: c.contact_email ?? user.email } as unknown as Record<string, string | null>} />
        </>
      );
    case "dna":
      return (
        <>
          {header}
          <DnaEditor mode="valued" initial={await getDnaAnswers(c.id, "valued")} initialOpportunities={await getCompanyOpportunities(c.id)} next={next} />
        </>
      );
    case "priorities": {
      const v = await valuedValues(c.id);
      return (
        <>
          {header}
          <ImportanceEditor perspective="employer" values={v.values} initial={v.importance} onSave={saveCompanyPrioritiesAction} next={next} />
        </>
      );
    }
    case "reality":
      return (
        <>
          {header}
          <DnaEditor mode="current" initial={await getDnaAnswers(c.id, "current")} valued={await getDnaAnswers(c.id, "valued")} initialNote={c.reality_note ?? ""} next={next} />
        </>
      );
    case "team": {
      const t = await getTeam(c.id);
      return (
        <>
          {header}
          <TeamEditor
            next={next}
            initial={{
              name: t?.team.name ?? "",
              size: t?.team.size ?? 5,
              strengths: t?.team.strengths ?? "",
              traits: t?.traits ?? {},
              needs: (t?.needs ?? []).filter((n) => n.kind === "working_style" && n.dimension && n.direction).map((n) => ({ dimension: n.dimension!, direction: n.direction!, note: n.note })),
              skillGaps: (t?.needs ?? []).filter((n) => n.kind === "skill" && n.skill).map((n) => ({ skill: n.skill!, note: n.note.startsWith("Skill gap:") ? "" : n.note })),
            }}
          />
        </>
      );
    }
    case "job":
      return (
        <>
          {header}
          <Notice tone="blue" title="Publishing makes your company visible" className="mb-6">
            When you publish a role, your company profile and the role appear in candidates&apos; discovery feeds. You can close the role or switch it to draft at any time.
          </Notice>
          <JobForm
            done="/employer/jobs/:id?created=1"
            companyValues={(await valuedValues(c.id)).values}
            initial={{ fields: { location: c.location ?? "", experienceLevel: "junior", employmentType: "full_time", workArrangement: "hybrid", salaryPeriod: "year" }, requirements: [{ kind: "skill", name: "", required: true }], overrides: {}, opportunities: [] }}
          />
        </>
      );
  }
}
