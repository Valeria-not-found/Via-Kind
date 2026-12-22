import { notFound } from "next/navigation";
import { requireEmployer } from "@/server/auth/session";
import { getJob, getJobOpportunities, getRequirements, valuedValues } from "@/server/repo/companies";
import { loadPreferences } from "@/server/repo/candidates";
import { JobForm } from "@/components/employer/editors";
import { PageHeader } from "@/components/ui";
import type { DimensionKey, Importance } from "@/lib/matching/dimensions";

export const metadata = { title: "Edit role" };

export default async function EditJobPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireEmployer();
  const j = await getJob(id);
  if (!j || j.company_id !== user.companyId) notFound();
  const prefs = await loadPreferences("job", j.id);
  const overrides: Partial<Record<DimensionKey, { value: number; importance: Importance }>> = {};
  for (const [k, p] of Object.entries(prefs)) if (p && p.value != null) overrides[k as DimensionKey] = { value: p.value, importance: p.importance ?? "important" };
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader eyebrow="Jobs" title={`Edit: ${j.title}`} />
      <JobForm
        done="/employer/jobs/:id?saved=1"
        companyValues={(await valuedValues(user.companyId)).values}
        initial={{
          id: j.id,
          fields: {
            title: j.title, summary: j.summary, description: j.description, responsibilities: j.responsibilities,
            experienceLevel: j.experience_level, employmentType: j.employment_type, location: j.location, workArrangement: j.work_arrangement,
            salaryMin: j.salary_min?.toString() ?? "", salaryMax: j.salary_max?.toString() ?? "", salaryPeriod: j.salary_period ?? "year", deadline: j.deadline ?? "",
          },
          requirements: (await getRequirements(j.id)).map((r) => ({ kind: r.kind, name: r.name, required: !!r.required })),
          overrides,
          opportunities: await getJobOpportunities(j.id),
        }}
      />
    </div>
  );
}
