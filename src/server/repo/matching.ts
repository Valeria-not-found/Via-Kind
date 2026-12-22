import "server-only";
import { computeMatch } from "@/lib/matching/engine";
import type { CandidateMatchInput, EmployerMatchInput, MatchResult } from "@/lib/matching/types";
import type { EmploymentType, WorkArrangement } from "@/lib/matching/dimensions";
import { getFullCandidate, type FullCandidate } from "./candidates";
import {
  getCompany,
  getCompanyOpportunities,
  getJob,
  getJobOpportunities,
  getRequirements,
  getTeam,
  teamToMatchInput,
} from "./companies";
import { loadPreferences } from "./candidates";

/** Adapts stored data to the engine's plain input format. */
export function candidateToMatchInput(c: FullCandidate): CandidateMatchInput {
  return {
    id: c.profile.id,
    name: c.profile.full_name,
    preferences: c.preferences,
    strengths: c.strengths.map((s) => ({ evidence: s.evidence, dimension: s.dimension, direction: s.direction, source: s.source })),
    skills: c.skills.map((s) => s.name),
    qualifications: [
      ...c.education.flatMap((e) => [e.qualification, e.subject ?? "", `${e.qualification} ${e.subject ?? ""}`.trim()]).filter(Boolean),
      ...c.skills.filter((s) => s.category === "certification").map((s) => s.name),
    ],
    languages: c.languages.map((l) => ({ language: l.language, level: l.level })),
    goals: c.goals,
    workArrangement: c.profile.work_arrangement,
    workArrangementImportance: c.profile.work_arrangement_importance,
    employmentTypes: c.employmentTypes as EmploymentType[],
    location: c.profile.location,
  };
}

export async function employerMatchInput(companyId: string, jobId?: string | null): Promise<EmployerMatchInput | null> {
  const company = await getCompany(companyId);
  if (!company) return null;
  const job = jobId ? await getJob(jobId) : undefined;
  const team = await getTeam(company.id, job?.team_id ?? null);
  return {
    companyId: company.id,
    companyName: company.name,
    valued: await loadPreferences("company_valued", company.id),
    current: await loadPreferences("company_current", company.id),
    jobOverrides: job ? await loadPreferences("job", job.id) : undefined,
    opportunities: await getCompanyOpportunities(company.id),
    job: job
      ? {
          id: job.id,
          title: job.title,
          requirements: (await getRequirements(job.id)).map((r) => ({ kind: r.kind, name: r.name, required: !!r.required })),
          workArrangement: job.work_arrangement as WorkArrangement,
          employmentType: job.employment_type as EmploymentType,
          location: job.location,
          opportunities: await getJobOpportunities(job.id),
        }
      : undefined,
    team: teamToMatchInput(team),
  };
}

/** Computes a match on demand. Results are derived, never stored as a hidden score. */
export async function matchFor(candidateId: string, companyId: string, jobId?: string | null): Promise<MatchResult | null> {
  const c = await getFullCandidate(candidateId);
  const e = await employerMatchInput(companyId, jobId);
  if (!c || !e) return null;
  return computeMatch(candidateToMatchInput(c), e);
}

export async function matchWithCandidate(c: FullCandidate, companyId: string, jobId?: string | null): Promise<MatchResult | null> {
  const e = await employerMatchInput(companyId, jobId);
  if (!e) return null;
  return computeMatch(candidateToMatchInput(c), e);
}
