import {
  DIMENSION_KEYS,
  DIMENSIONS,
  IMPORTANCE_WEIGHT,
  type GrowthKey,
  type Importance,
} from "./dimensions";
import type {
  Band,
  CandidateMatchInput,
  ComplementaryResult,
  Confidence,
  Contribution,
  DevelopmentResult,
  DimensionComparison,
  DirectResult,
  EmployerMatchInput,
  MatchResult,
  PracticalCheck,
  PreferenceValue,
  QualificationResult,
} from "./types";

export const ENGINE_VERSION = "1.0.0";

/**
 * Tunable thresholds. Kept together so the model stays transparent and easy to
 * review. See docs/MATCHING.md for the rationale behind each value.
 */
export const THRESHOLDS = {
  aligned: 0.8, // similarity ≥ → "aligned"
  close: 0.55, // similarity ≥ → "close", below → "different"
  essentialConflictDistance: 0.5,
  realityGap: 0.3,
  minCoverage: 0.375, // need ≥ 3 of 8 dimensions on both sides
  complementGapMin: 0.3, // candidate must differ from team by at least this…
  complementSideMin: 0.6, // …and sit clearly on the needed side of the scale
  bands: { strong: 0.8, good: 0.65, partial: 0.5 },
} as const;

/* ── Helpers ───────────────────────────────────────────────────────────── */

const hasValue = (p?: PreferenceValue): p is PreferenceValue & { value: number } =>
  !!p && typeof p.value === "number" && Number.isFinite(p.value);

const clamp01 = (n: number) => Math.max(0, Math.min(1, n));

function bandFor(score: number | null): Band {
  if (score === null) return "insufficient";
  if (score >= THRESHOLDS.bands.strong) return "strong";
  if (score >= THRESHOLDS.bands.good) return "good";
  if (score >= THRESHOLDS.bands.partial) return "partial";
  return "low";
}

function weightFor(a: Importance | null, b: Importance | null): number {
  // The dimension matters as much as the side that cares most about it.
  // If neither side stated an importance we treat it as "flexible".
  const wa = a ? IMPORTANCE_WEIGHT[a] : null;
  const wb = b ? IMPORTANCE_WEIGHT[b] : null;
  if (wa === null && wb === null) return IMPORTANCE_WEIGHT.flexible;
  return Math.max(wa ?? 0, wb ?? 0);
}

export function normaliseTerm(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9+#.]+/g, " ")
    .trim();
}

const SYNONYMS: Record<string, string[]> = {
  javascript: ["js"],
  typescript: ["ts"],
  "power bi": ["powerbi"],
  "user research": ["ux research"],
  excel: ["microsoft excel", "ms excel"],
};

function termsMatch(a: string, b: string): boolean {
  const x = normaliseTerm(a);
  const y = normaliseTerm(b);
  if (!x || !y) return false;
  if (x === y) return true;
  // whole-word containment, e.g. "BSc Computer Science" ⟷ "computer science"
  const wordIn = (needle: string, hay: string) => new RegExp(`(^| )${needle.replace(/[.+#]/g, "\\$&")}( |$)`).test(hay);
  if (wordIn(x, y) || wordIn(y, x)) return true;
  for (const [canon, alts] of Object.entries(SYNONYMS)) {
    const group = [canon, ...alts];
    if (group.includes(x) && group.includes(y)) return true;
  }
  return false;
}

/* ── A. Direct compatibility ───────────────────────────────────────────── */

export function computeDirect(c: CandidateMatchInput, e: EmployerMatchInput): DirectResult {
  const dimensions: DimensionComparison[] = DIMENSION_KEYS.map((key) => {
    const cp = c.preferences[key];
    const job = e.jobOverrides?.[key];
    const cur = e.current[key];
    const val = e.valued[key];

    // Candidates experience the workplace as it currently is, so "how we currently
    // work" takes precedence over "what we value"; job-specific needs override both.
    let employer: number | null = null;
    let employerSource: DimensionComparison["employerSource"] = null;
    if (hasValue(job)) {
      employer = job.value;
      employerSource = "job";
    } else if (hasValue(cur)) {
      employer = cur.value;
      employerSource = "current";
    } else if (hasValue(val)) {
      employer = val.value;
      employerSource = "valued";
    }

    const realityGap = hasValue(cur) && hasValue(val) && Math.abs(cur.value - val.value) >= THRESHOLDS.realityGap;
    const employerImportance = job?.importance ?? val?.importance ?? null;
    const candidateImportance = cp?.importance ?? null;
    const candidate = hasValue(cp) ? clamp01(cp.value) : null;

    if (candidate === null || employer === null) {
      return {
        key,
        candidate,
        employer,
        employerSource,
        realityGap,
        candidateImportance,
        employerImportance,
        similarity: null,
        weight: 0,
        status: "missing",
        missingSide: candidate === null && employer === null ? "both" : candidate === null ? "candidate" : "employer",
      };
    }

    const similarity = 1 - Math.abs(candidate - clamp01(employer));
    const weight = weightFor(candidateImportance, employerImportance);
    const status = similarity >= THRESHOLDS.aligned ? "aligned" : similarity >= THRESHOLDS.close ? "close" : "different";
    return {
      key,
      candidate,
      employer,
      employerSource,
      realityGap,
      candidateImportance,
      employerImportance,
      similarity,
      weight,
      status,
    };
  });

  const scored = dimensions.filter((d) => d.similarity !== null);
  const coverage = scored.length / DIMENSION_KEYS.length;
  const totalWeight = scored.reduce((s, d) => s + d.weight, 0);
  const score =
    coverage >= THRESHOLDS.minCoverage && totalWeight > 0
      ? scored.reduce((s, d) => s + d.weight * (d.similarity as number), 0) / totalWeight
      : null;

  const essentialConflicts = scored
    .filter(
      (d) =>
        (d.candidateImportance === "essential" || d.employerImportance === "essential") &&
        1 - (d.similarity as number) >= THRESHOLDS.essentialConflictDistance,
    )
    .map((d) => d.key);

  const confidence: Confidence = coverage >= 0.75 ? "high" : coverage >= 0.5 ? "medium" : "low";

  return {
    score,
    band: bandFor(score),
    confidence,
    coverage,
    dimensions,
    essentialConflicts,
    practical: computePractical(c, e),
  };
}

function computePractical(c: CandidateMatchInput, e: EmployerMatchInput): PracticalCheck[] {
  if (!e.job) return [];
  const checks: PracticalCheck[] = [];
  const ca = c.workArrangement;
  const ja = e.job.workArrangement;
  let arrangement: PracticalCheck["status"] = "unknown";
  if (ca) {
    if (ca === "flexible" || ja === "flexible" || ca === ja) arrangement = "match";
    else if ((ca === "hybrid" && ja === "remote") || (ca === "remote" && ja === "hybrid")) arrangement = "match";
    else arrangement = "mismatch";
  }
  checks.push({
    key: "work_arrangement",
    status: arrangement,
    candidate: ca,
    employer: ja,
    essential: c.workArrangementImportance === "essential",
  });
  checks.push({
    key: "employment_type",
    status: c.employmentTypes.length === 0 ? "unknown" : c.employmentTypes.includes(e.job.employmentType) ? "match" : "mismatch",
    candidate: c.employmentTypes.join(", ") || null,
    employer: e.job.employmentType,
    essential: false,
  });
  return checks;
}

/* ── B. Complementary contribution ─────────────────────────────────────── */

/**
 * A complementary contribution is only identified when ALL of these hold:
 *  1. the employer documented a team characteristic or gap (a TeamNeed / skill gap);
 *  2. the candidate has a relevant preference, skill or demonstrated strength;
 *  3. there is a plausible connection: the candidate sits clearly on the needed side
 *     of the scale AND differs meaningfully from the team's current tendency.
 * Difference alone is never treated as a contribution.
 */
export function computeComplementary(c: CandidateMatchInput, e: EmployerMatchInput): ComplementaryResult {
  const team = e.team;
  if (!team || (team.needs.length === 0 && team.skillGaps.length === 0)) {
    return { status: "no_team_profile", strength: null, contributions: [], teamSource: team?.source ?? null };
  }

  const contributions: Contribution[] = [];

  for (const need of team.needs) {
    const pref = c.preferences[need.dimension];
    const teamValue = team.traits[need.dimension];
    const evidence: string[] = [];
    let preferenceEvidence = false;

    if (hasValue(pref) && typeof teamValue === "number") {
      const v = pref.value;
      const onSide = need.direction === "higher" ? v >= THRESHOLDS.complementSideMin : v <= 1 - THRESHOLDS.complementSideMin;
      const gap = need.direction === "higher" ? v - teamValue : teamValue - v;
      if (onSide && gap >= THRESHOLDS.complementGapMin) {
        preferenceEvidence = true;
        evidence.push(
          `Stated preference for ${need.direction === "higher" ? DIMENSIONS[need.dimension].phrase.high : DIMENSIONS[need.dimension].phrase.low}.`,
        );
      }
    }

    const demonstrated = c.strengths.filter((s) => s.dimension === need.dimension && s.direction === need.direction);
    for (const s of demonstrated) evidence.push(s.evidence);

    // A stated preference alone is "moderate" evidence; demonstrated experience is required for "strong".
    // Demonstrated experience without a matching preference still counts, as moderate evidence.
    if (preferenceEvidence || demonstrated.length > 0) {
      contributions.push({
        kind: "working_style",
        dimension: need.dimension,
        direction: need.direction,
        teamNeed: need.note,
        evidence,
        evidenceStrength: preferenceEvidence && demonstrated.length > 0 ? "strong" : "moderate",
      });
    }
  }

  for (const gap of team.skillGaps) {
    const has = c.skills.find((s) => termsMatch(s, gap));
    if (has) {
      contributions.push({
        kind: "skill",
        skill: has,
        teamNeed: `The team documented a gap in ${gap}.`,
        evidence: [`Lists ${has} as a skill.`],
        evidenceStrength: "moderate",
      });
    }
  }

  if (contributions.length === 0) {
    return { status: "none", strength: null, contributions, teamSource: team.source };
  }
  const strength = contributions.some((x) => x.evidenceStrength === "strong") ? "strong" : "moderate";
  return { status: "identified", strength, contributions, teamSource: team.source };
}

/* ── C. Developmental compatibility ────────────────────────────────────── */

export function computeDevelopment(c: CandidateMatchInput, e: EmployerMatchInput): DevelopmentResult {
  const jobOffers = new Set<GrowthKey>(e.job?.opportunities ?? []);
  const companyOffers = new Set<GrowthKey>(e.opportunities);
  const matched: DevelopmentResult["matched"] = [];
  const unmatched: GrowthKey[] = [];
  for (const g of c.goals) {
    if (jobOffers.has(g)) matched.push({ key: g, offeredBy: "job" });
    else if (companyOffers.has(g)) matched.push({ key: g, offeredBy: "company" });
    else unmatched.push(g);
  }

  const cDev = c.preferences.development;
  const eDev = e.current.development ?? e.valued.development;
  const learningCultureAligned =
    hasValue(cDev) && hasValue(eDev) ? !(cDev.value >= 0.65 && eDev.value <= 0.35) : null;

  if (c.goals.length === 0) {
    return { score: null, band: "insufficient", matched, unmatched, learningCultureAligned };
  }
  let score = matched.length / c.goals.length;
  if (learningCultureAligned === false) score *= 0.8;
  return { score, band: bandFor(score), matched, unmatched, learningCultureAligned };
}

/* ── Qualifications (evaluated separately from working style) ─────────── */

export function computeQualifications(c: CandidateMatchInput, e: EmployerMatchInput): QualificationResult {
  const reqs = e.job?.requirements ?? [];
  if (reqs.length === 0) return { status: "no_requirements", required: [], preferred: [] };

  const evaluate = (r: (typeof reqs)[number]) => {
    let met = false;
    if (r.kind === "skill") met = c.skills.some((s) => termsMatch(s, r.name)) || c.qualifications.some((q) => termsMatch(q, r.name));
    else if (r.kind === "qualification") met = c.qualifications.some((q) => termsMatch(q, r.name));
    else met = c.languages.some((l) => termsMatch(l.language, r.name.split(/[ (]/)[0] ?? r.name));
    return { name: r.name, kind: r.kind, met };
  };

  const required = reqs.filter((r) => r.required).map(evaluate);
  const preferred = reqs.filter((r) => !r.required).map(evaluate);
  const status = required.some((r) => !r.met)
    ? "missing_required"
    : preferred.every((p) => p.met)
      ? "meets_all"
      : "meets_required";
  return { status, required, preferred };
}

/* ── Orchestration ─────────────────────────────────────────────────────── */

export function computeMatch(c: CandidateMatchInput, e: EmployerMatchInput, now = new Date()): MatchResult {
  const direct = computeDirect(c, e);
  const complementary = computeComplementary(c, e);
  const development = computeDevelopment(c, e);
  const qualifications = computeQualifications(c, e);

  const missingInformation: string[] = [];
  const candMissing = direct.dimensions.filter((d) => d.missingSide === "candidate" || d.missingSide === "both");
  const empMissing = direct.dimensions.filter((d) => d.missingSide === "employer" || d.missingSide === "both");
  if (candMissing.length)
    missingInformation.push(
      `${c.name} has not shared a preference for: ${candMissing.map((d) => DIMENSIONS[d.key].label.toLowerCase()).join(", ")}.`,
    );
  if (empMissing.length)
    missingInformation.push(
      `${e.companyName} has not described: ${empMissing.map((d) => DIMENSIONS[d.key].label.toLowerCase()).join(", ")}.`,
    );
  if (c.goals.length === 0) missingInformation.push(`${c.name} has not listed development goals.`);
  if (complementary.status === "no_team_profile")
    missingInformation.push(`No team profile with documented needs, so complementary contribution cannot be assessed.`);

  return {
    candidateId: c.id,
    companyId: e.companyId,
    jobId: e.job?.id ?? null,
    direct,
    complementary,
    development,
    qualifications,
    missingInformation,
    computedAt: now.toISOString(),
    engineVersion: ENGINE_VERSION,
  };
}
