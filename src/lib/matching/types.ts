import type {
  DimensionKey,
  EmploymentType,
  GrowthKey,
  Importance,
  WorkArrangement,
} from "./dimensions";

/**
 * Matching inputs. These are plain data structures, independent of the UI and
 * the database, so the engine can be tested and replaced in isolation.
 */

export type DataSource = "self_reported" | "questionnaire" | "interview" | "employer_reported" | "illustrative";

export interface PreferenceValue {
  /** 0–1. `null` means "no answer", "it depends", "not sure yet" or "no preference". */
  value: number | null;
  importance: Importance | null;
  /** Why the value is null, if it is. Unanswered questions are never treated as disagreement. */
  reason?: "unanswered" | "depends" | "unsure" | "no_preference" | "explore";
  source?: DataSource;
  updatedAt?: string;
}

export type PreferenceSet = Partial<Record<DimensionKey, PreferenceValue>>;

export interface CandidateStrength {
  /** e.g. "Designed and ran A/B experiments for onboarding flows" */
  evidence: string;
  dimension: DimensionKey;
  direction: "higher" | "lower";
  source: "experience" | "interview" | "project";
}

export interface CandidateMatchInput {
  id: string;
  name: string;
  preferences: PreferenceSet;
  strengths: CandidateStrength[];
  skills: string[];
  qualifications: string[]; // degrees, subjects, certifications
  languages: { language: string; level: string }[];
  goals: GrowthKey[];
  workArrangement: WorkArrangement | null;
  workArrangementImportance: Importance | null;
  employmentTypes: EmploymentType[];
  location: string | null;
}

export interface TeamNeed {
  dimension: DimensionKey;
  direction: "higher" | "lower";
  note: string;
}

export interface TeamProfileInput {
  name: string;
  size: number;
  /** Aggregated, illustrative team tendencies on the shared scales. */
  traits: Partial<Record<DimensionKey, number>>;
  needs: TeamNeed[];
  skillGaps: string[];
  source: DataSource;
}

export interface RequirementInput {
  kind: "skill" | "qualification" | "language";
  name: string;
  required: boolean;
}

export interface EmployerMatchInput {
  companyId: string;
  companyName: string;
  /** "What we value" */
  valued: PreferenceSet;
  /** "How we currently work" (self-reported). Used in preference to `valued` when present. */
  current: PreferenceSet;
  /** Job-specific working requirements. Override company-level values for that job. */
  jobOverrides?: PreferenceSet;
  opportunities: GrowthKey[];
  job?: {
    id: string;
    title: string;
    requirements: RequirementInput[];
    workArrangement: WorkArrangement;
    employmentType: EmploymentType;
    location: string;
    opportunities: GrowthKey[];
  };
  team?: TeamProfileInput | null;
}

/* ── Outputs ───────────────────────────────────────────────────────────── */

export type Band = "strong" | "good" | "partial" | "low" | "insufficient";
export type Confidence = "high" | "medium" | "low";

export interface DimensionComparison {
  key: DimensionKey;
  candidate: number | null;
  employer: number | null;
  employerSource: "job" | "current" | "valued" | null;
  /** True when the company's stated value and its reported current way of working differ noticeably. */
  realityGap: boolean;
  candidateImportance: Importance | null;
  employerImportance: Importance | null;
  similarity: number | null;
  weight: number;
  status: "aligned" | "close" | "different" | "missing";
  missingSide?: "candidate" | "employer" | "both";
}

export interface DirectResult {
  score: number | null; // 0–1 weighted similarity, null if insufficient data
  band: Band;
  confidence: Confidence;
  coverage: number; // share of dimensions with data on both sides
  dimensions: DimensionComparison[];
  /** Essential preferences (either side) with a substantial difference. */
  essentialConflicts: DimensionKey[];
  practical: PracticalCheck[];
}

export interface PracticalCheck {
  key: "work_arrangement" | "employment_type";
  status: "match" | "mismatch" | "unknown";
  candidate: string | null;
  employer: string | null;
  essential: boolean;
}

export interface Contribution {
  kind: "working_style" | "skill";
  dimension?: DimensionKey;
  direction?: "higher" | "lower";
  skill?: string;
  teamNeed: string;
  evidence: string[];
  evidenceStrength: "strong" | "moderate";
}

export interface ComplementaryResult {
  status: "identified" | "none" | "no_team_profile";
  strength: "strong" | "moderate" | null;
  contributions: Contribution[];
  teamSource: DataSource | null;
}

export interface DevelopmentResult {
  score: number | null;
  band: Band;
  matched: { key: GrowthKey; offeredBy: "job" | "company" }[];
  unmatched: GrowthKey[];
  learningCultureAligned: boolean | null;
}

export interface QualificationResult {
  status: "meets_all" | "meets_required" | "missing_required" | "no_requirements";
  required: { name: string; kind: RequirementInput["kind"]; met: boolean }[];
  preferred: { name: string; kind: RequirementInput["kind"]; met: boolean }[];
}

export interface MatchResult {
  candidateId: string;
  companyId: string;
  jobId: string | null;
  direct: DirectResult;
  complementary: ComplementaryResult;
  development: DevelopmentResult;
  qualifications: QualificationResult;
  missingInformation: string[];
  computedAt: string;
  engineVersion: string;
}
