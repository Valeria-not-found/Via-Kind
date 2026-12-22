import "server-only";
import { getDb } from "../db";
import { DIMENSION_KEYS, type DimensionKey, type GrowthKey, type Importance } from "@/lib/matching/dimensions";
import { loadPreferences } from "./candidates";
import type { TeamProfileInput } from "@/lib/matching/types";

export interface CompanyRow {
  id: string;
  name: string;
  slug: string;
  brand_color: string;
  industry: string | null;
  location: string | null;
  size_band: string | null;
  website: string | null;
  tagline: string | null;
  description: string | null;
  mission: string | null;
  products: string | null;
  contact_email: string | null;
  reality_note: string | null;
  onboarding_step: number;
  status: "draft" | "published";
  retention_months: number;
  updated_at: string;
}

export interface JobRow {
  id: string;
  company_id: string;
  title: string;
  summary: string;
  description: string;
  responsibilities: string;
  experience_level: string;
  employment_type: string;
  location: string;
  work_arrangement: "remote" | "hybrid" | "onsite" | "flexible";
  salary_min: number | null;
  salary_max: number | null;
  salary_currency: string | null;
  salary_period: string | null;
  deadline: string | null;
  status: "draft" | "open" | "closed";
  team_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface Requirement { id: string; kind: "skill" | "qualification" | "language"; name: string; required: number }

export interface TeamRow { id: string; company_id: string; name: string; size: number; strengths: string | null; source: string; updated_at: string }
export interface TeamNeedRow { id: string; kind: "working_style" | "skill"; dimension: DimensionKey | null; direction: "higher" | "lower" | null; skill: string | null; note: string }

export async function getCompany(idOrSlug: string): Promise<CompanyRow | undefined> {
  return await getDb().get<CompanyRow>("SELECT * FROM companies WHERE id = ? OR slug = ?", idOrSlug, idOrSlug);
}

export async function listPublishedCompanies(): Promise<CompanyRow[]> {
  return await getDb().all<CompanyRow>("SELECT * FROM companies WHERE status = 'published' ORDER BY name");
}

export async function getCompanyOpportunities(companyId: string): Promise<GrowthKey[]> {
  return (await getDb().all<{ growth_key: GrowthKey }>("SELECT growth_key FROM company_opportunities WHERE company_id = ?", companyId)).map((r) => r.growth_key);
}

export async function getJob(jobId: string): Promise<JobRow | undefined> {
  return await getDb().get<JobRow>("SELECT * FROM jobs WHERE id = ?", jobId);
}

export async function listJobs(companyId: string, opts: { includeClosed?: boolean; includeDraft?: boolean } = {}): Promise<JobRow[]> {
  const statuses = ["open", ...(opts.includeClosed ? ["closed"] : []), ...(opts.includeDraft ? ["draft"] : [])];
  return await getDb().all<JobRow>(
    `SELECT * FROM jobs WHERE company_id = ? AND status IN (${statuses.map(() => "?").join(",")}) ORDER BY status = 'open' DESC, created_at DESC`,
    companyId,
    ...statuses,
  );
}

export async function listOpenJobs(): Promise<(JobRow & { company_name: string; company_slug: string; brand_color: string })[]> {
  return await getDb().all(
    `SELECT j.*, c.name AS company_name, c.slug AS company_slug, c.brand_color FROM jobs j JOIN companies c ON c.id = j.company_id
      WHERE j.status = 'open' AND c.status = 'published' ORDER BY j.created_at DESC`,
  );
}

export async function getRequirements(jobId: string): Promise<Requirement[]> {
  return await getDb().all<Requirement>("SELECT id, kind, name, required FROM job_requirements WHERE job_id = ? ORDER BY required DESC, kind", jobId);
}

export async function getJobOpportunities(jobId: string): Promise<GrowthKey[]> {
  return (await getDb().all<{ growth_key: GrowthKey }>("SELECT growth_key FROM job_opportunities WHERE job_id = ?", jobId)).map((r) => r.growth_key);
}

export async function getTeam(companyId: string, teamId?: string | null): Promise<{ team: TeamRow; traits: Partial<Record<DimensionKey, number>>; needs: TeamNeedRow[] } | null> {
  const db = getDb();
  const team = teamId
    ? await db.get<TeamRow>("SELECT * FROM team_profiles WHERE id = ? AND company_id = ?", teamId, companyId)
    : await db.get<TeamRow>("SELECT * FROM team_profiles WHERE company_id = ? ORDER BY updated_at DESC LIMIT 1", companyId);
  if (!team) return null;
  const traits: Partial<Record<DimensionKey, number>> = {};
  for (const t of await db.all<{ dimension: DimensionKey; value: number }>("SELECT dimension, value FROM team_traits WHERE team_id = ?", team.id)) traits[t.dimension] = t.value;
  const needs = await db.all<TeamNeedRow>("SELECT id, kind, dimension, direction, skill, note FROM team_needs WHERE team_id = ?", team.id);
  return { team, traits, needs };
}

export function teamToMatchInput(t: Awaited<ReturnType<typeof getTeam>>): TeamProfileInput | null {
  if (!t) return null;
  return {
    name: t.team.name,
    size: t.team.size,
    traits: t.traits,
    needs: t.needs
      .filter((n) => n.kind === "working_style" && n.dimension && n.direction)
      .map((n) => ({ dimension: n.dimension as DimensionKey, direction: n.direction as "higher" | "lower", note: n.note })),
    skillGaps: t.needs.filter((n) => n.kind === "skill" && n.skill).map((n) => n.skill as string),
    source: t.team.source as TeamProfileInput["source"],
  };
}

export async function getDnaAnswers(companyId: string, layer: "valued" | "current"): Promise<Record<string, number | null>> {
  const rows = await getDb().all<{ question_id: string; value: number | null }>(
    "SELECT question_id, value FROM company_dna_answers WHERE company_id = ? AND layer = ?",
    companyId,
    layer,
  );
  return Object.fromEntries(rows.map((r) => [r.question_id, r.value]));
}

/** The company's stated ("what we value") values and importance per dimension. */
export async function valuedValues(companyId: string, layer: "company_valued" | "company_current" = "company_valued") {
  const prefs = await loadPreferences(layer, companyId);
  return {
    values: Object.fromEntries(DIMENSION_KEYS.map((k) => [k, prefs[k]?.value ?? null])) as Record<DimensionKey, number | null>,
    importance: Object.fromEntries(DIMENSION_KEYS.map((k) => [k, prefs[k]?.importance ?? null])) as Record<DimensionKey, Importance | null>,
  };
}

export async function listCompanyPosts(companyId: string) {
  return await getDb().all<{ id: string; kind: string; title: string; body: string; media_style: string; media_caption: string | null; is_video: number; job_title: string | null; created_at: string }>(
    `SELECT p.id, p.kind, p.title, p.body, p.media_style, p.media_caption, p.is_video, j.title AS job_title, p.created_at
       FROM company_posts p LEFT JOIN jobs j ON j.id = p.job_id WHERE p.company_id = ? ORDER BY p.created_at DESC`,
    companyId,
  );
}
