import "server-only";
import { getDb } from "../db";
import { DIMENSION_KEYS, type DimensionKey, type GrowthKey, type Importance, type MotivationKey } from "@/lib/matching/dimensions";
import type { PreferenceSet, PreferenceValue } from "@/lib/matching/types";
import { PROFILE_SECTIONS, type ProfileSection } from "@/content/sections";

export interface CandidateRow {
  id: string;
  user_id: string;
  full_name: string;
  email: string;
  headline: string | null;
  location: string | null;
  contact_email: string | null;
  phone: string | null;
  availability: string | null;
  work_arrangement: "remote" | "hybrid" | "onsite" | "flexible" | null;
  work_arrangement_importance: Importance | null;
  intro: string | null;
  ai_summary: string | null;
  ai_summary_approved_at: string | null;
  career_goals: string | null;
  team_size_pref: string | null;
  feedback_style: string | null;
  specialisation_pref: string | null;
  cv_file_name: string | null;
  status: "draft" | "published" | "hidden";
  onboarding_step: number;
  published_at: string | null;
  employment_status: "seeking" | "employed" | "not_seeking";
  employer_company_id: string | null;
  employed_since: string | null;
  checkin_reminders: number;
  updated_at: string;
}

export interface Education { id: string; institution: string; qualification: string; subject: string | null; start_date: string | null; end_date: string | null; notes: string | null }
export interface Experience { id: string; kind: string; organisation: string; title: string; start_date: string | null; end_date: string | null; description: string | null; achievements: string | null }
export interface Skill { id: string; name: string; category: "technical" | "professional" | "certification" }
export interface Language { id: string; language: string; level: string }
export interface Strength { id: string; evidence: string; dimension: DimensionKey; direction: "higher" | "lower"; source: "experience" | "interview" | "project" }

export interface FullCandidate {
  profile: CandidateRow;
  industries: string[];
  employmentTypes: string[];
  education: Education[];
  experience: Experience[];
  skills: Skill[];
  languages: Language[];
  goals: GrowthKey[];
  motivations: MotivationKey[];
  strengths: Strength[];
  preferences: PreferenceSet;
  visibility: Record<ProfileSection, boolean>;
}

const PROFILE_SQL = `SELECT p.*, u.full_name, u.email FROM candidate_profiles p JOIN users u ON u.id = p.user_id WHERE p.id = ? AND u.deleted_at IS NULL`;

export async function getCandidateRow(candidateId: string): Promise<CandidateRow | undefined> {
  return await getDb().get<CandidateRow>(PROFILE_SQL, candidateId);
}

export async function loadPreferences(ownerType: "candidate" | "company_valued" | "company_current" | "job", ownerId: string): Promise<PreferenceSet> {
  const rows = await getDb().all<{ dimension: DimensionKey; value: number | null; importance: Importance | null; reason: string | null; source: string; updated_at: string }>(
    "SELECT dimension, value, importance, reason, source, updated_at FROM preferences WHERE owner_type = ? AND owner_id = ?",
    ownerType,
    ownerId,
  );
  const out: PreferenceSet = {};
  for (const r of rows) {
    out[r.dimension] = {
      value: r.value,
      importance: r.importance,
      reason: (r.reason ?? undefined) as PreferenceValue["reason"],
      source: r.source as PreferenceValue["source"],
      updatedAt: r.updated_at,
    };
  }
  return out;
}

export async function getFullCandidate(candidateId: string): Promise<FullCandidate | null> {
  const db = getDb();
  const profile = await getCandidateRow(candidateId);
  if (!profile) return null;
  const tags = await db.all<{ kind: string; value: string }>("SELECT kind, value FROM candidate_tags WHERE candidate_id = ?", candidateId);
  const vis = await db.all<{ section: ProfileSection; visible: number }>("SELECT section, visible FROM profile_visibility WHERE candidate_id = ?", candidateId);
  const visibility = Object.fromEntries(PROFILE_SECTIONS.map((s) => [s, s !== "contact"])) as Record<ProfileSection, boolean>;
  for (const v of vis) visibility[v.section] = !!v.visible;

  return {
    profile,
    industries: tags.filter((t) => t.kind === "industry").map((t) => t.value),
    employmentTypes: tags.filter((t) => t.kind === "employment_type").map((t) => t.value),
    education: await db.all<Education>("SELECT * FROM candidate_education WHERE candidate_id = ? ORDER BY sort, start_date DESC", candidateId),
    experience: await db.all<Experience>("SELECT * FROM candidate_experience WHERE candidate_id = ? ORDER BY sort, start_date DESC", candidateId),
    skills: await db.all<Skill>("SELECT id, name, category FROM candidate_skills WHERE candidate_id = ? ORDER BY category, name", candidateId),
    languages: await db.all<Language>("SELECT id, language, level FROM candidate_languages WHERE candidate_id = ?", candidateId),
    goals: (await db.all<{ goal_key: GrowthKey }>("SELECT goal_key FROM candidate_goals WHERE candidate_id = ?", candidateId)).map((g) => g.goal_key),
    motivations: (await db
      .all<{ motivation_key: MotivationKey }>("SELECT motivation_key FROM candidate_motivations WHERE candidate_id = ? ORDER BY rank", candidateId))
      .map((m) => m.motivation_key),
    strengths: await db.all<Strength>("SELECT id, evidence, dimension, direction, source FROM candidate_strengths WHERE candidate_id = ? AND approved = 1", candidateId),
    preferences: await loadPreferences("candidate", candidateId),
    visibility,
  };
}

/** Candidates that employers may discover: published, actively seeking, not deleted. */
export async function listDiscoverableCandidateIds(): Promise<string[]> {
  return (await getDb()
    .all<{ id: string }>(
      `SELECT p.id FROM candidate_profiles p JOIN users u ON u.id = p.user_id
        WHERE p.status = 'published' AND p.employment_status = 'seeking' AND u.deleted_at IS NULL
        ORDER BY p.updated_at DESC`,
    ))
    .map((r) => r.id);
}

export function preferenceCompleteness(prefs: PreferenceSet): number {
  return DIMENSION_KEYS.filter((k) => typeof prefs[k]?.value === "number").length / DIMENSION_KEYS.length;
}

/** Profile completeness used for onboarding nudges. */
export function profileCompleteness(c: FullCandidate): { pct: number; missing: string[] } {
  const checks: [boolean, string][] = [
    [!!c.profile.headline, "Headline"],
    [!!c.profile.location, "Location"],
    [!!c.profile.intro, "Introduction"],
    [c.education.length > 0 || c.experience.length > 0, "Education or experience"],
    [c.skills.length >= 3, "At least three skills"],
    [c.languages.length > 0, "Languages"],
    [preferenceCompleteness(c.preferences) >= 0.5, "Working-style questionnaire"],
    [c.goals.length > 0, "Development goals"],
    [!!c.profile.ai_summary_approved_at, "Approved professional summary"],
  ];
  const done = checks.filter(([ok]) => ok).length;
  return { pct: Math.round((done / checks.length) * 100), missing: checks.filter(([ok]) => !ok).map(([, l]) => l) };
}
