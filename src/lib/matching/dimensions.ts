/**
 * The shared working-style dimensions.
 *
 * Every dimension is a normalised 0–1 scale with plain-language poles. Neither
 * pole is "better": 0.2 and 0.8 are simply different ways of working.
 *
 * Candidate questionnaire answers, company "Workplace DNA" answers, job-specific
 * requirements and illustrative team profiles are all expressed on these scales,
 * which is what makes them comparable.
 */

export const DIMENSION_KEYS = [
  "collaboration",
  "autonomy",
  "structure",
  "pace",
  "innovation",
  "challenge",
  "atmosphere",
  "development",
] as const;

export type DimensionKey = (typeof DIMENSION_KEYS)[number];

export interface DimensionDef {
  key: DimensionKey;
  label: string;
  /** What 0 means, in plain language. */
  low: string;
  /** What 1 means, in plain language. */
  high: string;
  /** One-sentence explanation shown next to charts. */
  explainer: string;
  /** Phrases used to generate readable explanations. */
  phrase: { low: string; mid: string; high: string };
}

export const DIMENSIONS: Record<DimensionKey, DimensionDef> = {
  collaboration: {
    key: "collaboration",
    label: "Collaboration",
    low: "Independent work",
    high: "Close collaboration",
    explainer: "How much of the work happens alone versus together with others.",
    phrase: {
      low: "independent, focused work",
      mid: "a mix of independent and collaborative work",
      high: "close, frequent collaboration",
    },
  },
  autonomy: {
    key: "autonomy",
    label: "Autonomy",
    low: "Clear guidance",
    high: "High autonomy",
    explainer: "How much freedom there is to organise work and make decisions independently.",
    phrase: {
      low: "clear guidance and well-defined tasks",
      mid: "regular guidance combined with independence",
      high: "a high degree of autonomy",
    },
  },
  structure: {
    key: "structure",
    label: "Structure",
    low: "Clear processes & hierarchy",
    high: "Flat & fluid",
    explainer: "How defined processes, roles and reporting lines are.",
    phrase: {
      low: "clear processes and reporting lines",
      mid: "defined teams with some flexibility",
      high: "a flat, fluid way of organising",
    },
  },
  pace: {
    key: "pace",
    label: "Pace of change",
    low: "Stable & predictable",
    high: "Fast-moving & changing",
    explainer: "How predictable the work is, and how comfortable things are with uncertainty.",
    phrase: {
      low: "a stable, predictable rhythm",
      mid: "a balance of stability and change",
      high: "a fast-moving, frequently changing environment",
    },
  },
  innovation: {
    key: "innovation",
    label: "Approach to new ideas",
    low: "Proven methods",
    high: "Experimentation",
    explainer: "Whether work favours established methods or trying new approaches.",
    phrase: {
      low: "established, proven methods",
      mid: "gradual improvement of existing methods",
      high: "experimentation and unconventional approaches",
    },
  },
  challenge: {
    key: "challenge",
    label: "Disagreement & debate",
    low: "Harmony & consensus",
    high: "Open debate",
    explainer: "How differences of opinion are handled, and how openly ideas are challenged.",
    phrase: {
      low: "consensus and harmony",
      mid: "constructive disagreement when it is useful",
      high: "open debate and challenging assumptions",
    },
  },
  atmosphere: {
    key: "atmosphere",
    label: "Efficiency & relationships",
    low: "Task-focused efficiency",
    high: "Relationship-focused",
    explainer: "When the two conflict, whether speed and efficiency or relationships and atmosphere come first.",
    phrase: {
      low: "efficiency and fast decisions",
      mid: "balancing efficiency with relationships",
      high: "strong relationships and a positive atmosphere",
    },
  },
  development: {
    key: "development",
    label: "Learning & development",
    low: "Apply existing expertise",
    high: "Continuous learning",
    explainer: "Whether the emphasis is on immediate productivity or on long-term learning and growth.",
    phrase: {
      low: "applying existing expertise productively",
      mid: "balancing productivity and development",
      high: "continuous learning and long-term development",
    },
  },
};

export const DIMENSION_LIST: DimensionDef[] = DIMENSION_KEYS.map((k) => DIMENSIONS[k]);

export function phraseFor(key: DimensionKey, value: number): string {
  const p = DIMENSIONS[key].phrase;
  if (value <= 0.35) return p.low;
  if (value >= 0.65) return p.high;
  return p.mid;
}

/* ── Importance ─────────────────────────────────────────────────────────── */

export const IMPORTANCE_LEVELS = ["essential", "important", "flexible", "none"] as const;
export type Importance = (typeof IMPORTANCE_LEVELS)[number];

export const IMPORTANCE_LABEL: Record<Importance, string> = {
  essential: "Essential",
  important: "Important",
  flexible: "Flexible",
  none: "Not particularly important",
};

/** Numeric weights used by the direct-compatibility model. */
export const IMPORTANCE_WEIGHT: Record<Importance, number> = {
  essential: 3,
  important: 2,
  flexible: 1,
  none: 0.35,
};

/* ── Development opportunities / goals (shared vocabulary) ─────────────── */

export const GROWTH_KEYS = [
  "leadership",
  "mentoring_others",
  "mentorship",
  "technical_depth",
  "breadth",
  "training",
  "client_facing",
  "international",
  "ownership",
] as const;
export type GrowthKey = (typeof GROWTH_KEYS)[number];

export const GROWTH: Record<GrowthKey, { goal: string; offer: string; skillPhrase: string }> = {
  leadership: {
    goal: "Develop leadership skills",
    offer: "Opportunities to lead projects or people",
    skillPhrase: "leadership skills",
  },
  mentoring_others: {
    goal: "Mentor others",
    offer: "Opportunities to mentor colleagues",
    skillPhrase: "experience mentoring others",
  },
  mentorship: {
    goal: "Be mentored by experienced colleagues",
    offer: "Structured mentoring",
    skillPhrase: "guidance from an experienced mentor",
  },
  technical_depth: {
    goal: "Deepen specialist expertise",
    offer: "Room to build deep specialist expertise",
    skillPhrase: "deeper specialist expertise",
  },
  breadth: {
    goal: "Explore several areas",
    offer: "Rotation or work across several areas",
    skillPhrase: "breadth across several areas",
  },
  training: {
    goal: "Structured training and qualifications",
    offer: "Training budget or formal qualifications",
    skillPhrase: "formal training",
  },
  client_facing: {
    goal: "Gain client-facing experience",
    offer: "Direct client or customer contact",
    skillPhrase: "client-facing experience",
  },
  international: {
    goal: "Work internationally",
    offer: "International teams or travel",
    skillPhrase: "international experience",
  },
  ownership: {
    goal: "Own and build something new",
    offer: "Ownership of new initiatives",
    skillPhrase: "ownership of new initiatives",
  },
};

/* ── Motivations ───────────────────────────────────────────────────────── */

export const MOTIVATION_KEYS = [
  "learning",
  "recognition",
  "responsibility",
  "independence",
  "stability",
  "progression",
  "impact",
  "financial",
  "creative",
] as const;
export type MotivationKey = (typeof MOTIVATION_KEYS)[number];

export const MOTIVATION_LABEL: Record<MotivationKey, string> = {
  learning: "Learning",
  recognition: "Recognition",
  responsibility: "Responsibility",
  independence: "Independence",
  stability: "Stability",
  progression: "Career progression",
  impact: "Meaningful impact",
  financial: "Financial development",
  creative: "Creative freedom",
};

/* ── Practical preferences ─────────────────────────────────────────────── */

export const WORK_ARRANGEMENTS = ["remote", "hybrid", "onsite", "flexible"] as const;
export type WorkArrangement = (typeof WORK_ARRANGEMENTS)[number];
export const WORK_ARRANGEMENT_LABEL: Record<WorkArrangement, string> = {
  remote: "Remote",
  hybrid: "Hybrid",
  onsite: "On-site",
  flexible: "Flexible",
};

export const EMPLOYMENT_TYPES = ["full_time", "part_time", "internship", "apprenticeship", "contract", "working_student"] as const;
export type EmploymentType = (typeof EMPLOYMENT_TYPES)[number];
export const EMPLOYMENT_TYPE_LABEL: Record<EmploymentType, string> = {
  full_time: "Full-time",
  part_time: "Part-time",
  internship: "Internship",
  apprenticeship: "Apprenticeship",
  contract: "Contract",
  working_student: "Working student",
};

export const EXPERIENCE_LEVELS = ["entry", "junior", "mid", "senior", "lead"] as const;
export type ExperienceLevel = (typeof EXPERIENCE_LEVELS)[number];
export const EXPERIENCE_LEVEL_LABEL: Record<ExperienceLevel, string> = {
  entry: "Entry level / no experience required",
  junior: "Junior",
  mid: "Mid-level",
  senior: "Senior",
  lead: "Lead",
};

export const INDUSTRIES = [
  "Logistics & supply chain",
  "Design & research",
  "Software & technology",
  "Sustainability",
  "Finance",
  "Healthcare",
  "Education",
  "Retail & e-commerce",
  "Manufacturing",
  "Media & creative",
  "Public sector",
  "Consulting",
] as const;
