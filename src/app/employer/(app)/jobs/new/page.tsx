import { requireEmployer } from "@/server/auth/session";
import { getCompany, valuedValues } from "@/server/repo/companies";
import { JobForm } from "@/components/employer/editors";
import { PageHeader } from "@/components/ui";

export const metadata = { title: "New role" };

export default async function NewJobPage() {
  const user = await requireEmployer();
  const c = (await getCompany(user.companyId))!;
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader eyebrow="Jobs" title="New role" description="Describe the role, what's genuinely required, and anything about how this team works that differs from your company overall." />
      <JobForm
        done="/employer/jobs/:id?created=1"
        companyValues={(await valuedValues(c.id)).values}
        initial={{ fields: { location: c.location ?? "", experienceLevel: "junior", employmentType: "full_time", workArrangement: "hybrid", salaryPeriod: "year" }, requirements: [{ kind: "skill", name: "", required: true }], overrides: {}, opportunities: [] }}
      />
    </div>
  );
}
