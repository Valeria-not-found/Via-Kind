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

export function employerMatchInput(companyId: string, jobId?: string | null): EmployerMatchInput | null {
  const company = getCompany(companyId);
  if (!company) return null;
  const job = jobId ? getJob(jobId) : undefined;
  const team = getTeam(company.id, job?.team_id ?? null);
  return {
    companyId: company.id,
    companyName: company.name,
    valued: loadPreferences("company_valued", company.id),
    current: loadPreferences("company_current", company.id),
    jobOverrides: job ? loadPreferences("job", job.id) : undefined,
    opportunities: getCompanyOpportunities(company.id),
    job: job
      ? {
          id: job.id,
          title: job.title,
          requirements: getRequirements(job.id).map((r) => ({ kind: r.kind, name: r.name, required: !!r.required })),
          workArrangement: job.work_arrangement as WorkArrangement,
          employmentType: job.employment_type as EmploymentType,
          location: job.location,
          opportunities: getJobOpportunities(job.id),
        }
      : undefined,
    team: teamToMatchInput(team),
  };
}

/** Computes a match on demand. Results are derived, never stored as a hidden score. */
export function matchFor(candidateId: string, companyId: string, jobId?: string | null): MatchResult | null {
  const c = getFullCandidate(candidateId);
  const e = employerMatchInput(companyId, jobId);
  if (!c || !e) return null;
  return computeMatch(candidateToMatchInput(c), e);
}

export function matchWithCandidate(c: FullCandidate, companyId: string, jobId?: string | null): MatchResult | null {
  const e = employerMatchInput(companyId, jobId);
  if (!e) return null;
  return computeMatch(candidateToMatchInput(c), e);
}
