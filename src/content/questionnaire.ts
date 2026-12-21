import type { DimensionKey } from "@/lib/matching/dimensions";

/**
 * "Your Working Style" — the candidate working-preferences questionnaire.
 *
 * It describes preferences about working environments. It does NOT measure
 * intelligence, honesty, mental health, personality disorders or employee quality.
 *
 * Every scored question maps onto one shared dimension (0–1). Special answers
 * ("It depends", "Not sure yet", "No preference", "I'd like to explore this")
 * are stored but never scored, and never count as disagreement.
 */

export type SpecialAnswer = "depends" | "unsure" | "no_preference" | "explore";

export const SPECIAL_LABEL: Record<SpecialAnswer, string> = {
  depends: "It depends",
  unsure: "Not sure yet",
  no_preference: "No preference",
  explore: "I'd like to explore this",
};

export type Question =
  | {
      id: string;
      type: "scale";
      dimension: DimensionKey | null; // null = informational, not scored
      prompt: string;
      help?: string;
      low: string;
      high: string;
      /** If true, answering 5 means the LOW end of the dimension. */
      reverse?: boolean;
      specials: SpecialAnswer[];
      optional?: boolean;
    }
  | {
      id: string;
      type: "choice" | "scenario";
      dimension: DimensionKey | null;
      prompt: string;
      help?: string;
      options: { label: string; value: number | null; info?: string }[];
      specials: SpecialAnswer[];
      optional?: boolean;
    };

export interface QuestionSection {
  id: string;
  title: string;
  intro: string;
  questions: Question[];
}

const S: SpecialAnswer[] = ["depends", "unsure", "no_preference"];

export const WORKING_STYLE: QuestionSection[] = [
  {
    id: "collaboration",
    title: "Collaboration",
    intro: "Some people do their best work alone, others thrive on constant exchange. Both are valuable.",
    questions: [
      {
        id: "collab_mode",
        type: "scale",
        dimension: "collaboration",
        prompt: "I do my best work…",
        low: "Mostly on my own",
        high: "Alongside others",
        specials: S,
      },
      {
        id: "collab_exchange",
        type: "scale",
        dimension: "collaboration",
        prompt: "How often do you enjoy exchanging ideas with colleagues?",
        low: "Occasionally",
        high: "Several times a day",
        specials: S,
      },
      {
        id: "collab_focus",
        type: "scale",
        dimension: "collaboration",
        prompt: "Do you prefer frequent communication or longer periods of focused work?",
        low: "Frequent communication",
        high: "Long, focused stretches",
        reverse: true,
        specials: S,
      },
      {
        id: "collab_team_size",
        type: "choice",
        dimension: null,
        prompt: "What team size feels most natural to you?",
        options: [
          { label: "A small team of 2–5", value: null, info: "small" },
          { label: "A mid-sized team of 6–12", value: null, info: "medium" },
          { label: "A larger group", value: null, info: "large" },
        ],
        specials: ["no_preference"],
        optional: true,
      },
    ],
  },
  {
    id: "autonomy",
    title: "Autonomy",
    intro: "How much freedom do you want in organising your work and making decisions?",
    questions: [
      {
        id: "auto_freedom",
        type: "scale",
        dimension: "autonomy",
        prompt: "When starting a new task, I prefer…",
        low: "Clear instructions",
        high: "Freedom to organise it myself",
        specials: S,
      },
      {
        id: "auto_decisions",
        type: "scale",
        dimension: "autonomy",
        prompt: "How comfortable are you making decisions independently?",
        low: "I like to check first",
        high: "Very comfortable",
        specials: S,
      },
      {
        id: "auto_responsibility",
        type: "choice",
        dimension: "autonomy",
        prompt: "How much responsibility would you like to take on?",
        options: [
          { label: "A well-defined part of the work", value: 0.2 },
          { label: "Ownership of a project", value: 0.65 },
          { label: "Ownership of outcomes, including setting direction", value: 1 },
        ],
        specials: ["depends", "explore"],
      },
    ],
  },
  {
    id: "structure",
    title: "Structure & change",
    intro: "Processes and predictability suit some people; variety and change suit others.",
    questions: [
      {
        id: "struct_process",
        type: "scale",
        dimension: "structure",
        prompt: "How important are clear processes to you?",
        low: "Not very important",
        high: "Very important",
        reverse: true,
        specials: S,
      },
      {
        id: "struct_hierarchy",
        type: "scale",
        dimension: "structure",
        prompt: "Which organisation suits you better?",
        low: "Clear roles and reporting lines",
        high: "A flat, fluid team",
        specials: S,
      },
      {
        id: "pace_routine",
        type: "scale",
        dimension: "pace",
        prompt: "Do you prefer predictable routines or changing tasks?",
        low: "Predictable routines",
        high: "Constantly changing tasks",
        specials: S,
      },
      {
        id: "pace_uncertainty",
        type: "scale",
        dimension: "pace",
        prompt: "How comfortable are you with uncertainty?",
        low: "I prefer clarity",
        high: "Very comfortable",
        specials: S,
      },
      {
        id: "pace_environment",
        type: "scale",
        dimension: "pace",
        prompt: "Do you prefer a calm environment or a fast-moving one?",
        low: "Calm",
        high: "Fast-moving",
        specials: S,
      },
    ],
  },
  {
    id: "innovation",
    title: "New ideas",
    intro: "Proven methods and experimentation both have their place. Where do you lean?",
    questions: [
      {
        id: "innov_methods",
        type: "scale",
        dimension: "innovation",
        prompt: "When approaching a problem, I usually prefer…",
        low: "Established methods",
        high: "Experimenting with new approaches",
        specials: S,
      },
      {
        id: "innov_creative",
        type: "scale",
        dimension: "innovation",
        prompt: "How important is creative problem-solving in your work?",
        low: "Nice to have",
        high: "Essential to me",
        specials: S,
      },
      {
        id: "innov_question",
        type: "scale",
        dimension: "innovation",
        prompt: "Do you enjoy questioning existing processes?",
        low: "Rarely",
        high: "Very much",
        specials: [...S, "explore"],
      },
    ],
  },
  {
    id: "challenge",
    title: "Communication & disagreement",
    intro: "Teams handle differences of opinion in very different ways. There is no right answer.",
    questions: [
      {
        id: "chal_comfort",
        type: "scale",
        dimension: "challenge",
        prompt: "How comfortable are you challenging other people's ideas?",
        low: "I find it hard",
        high: "Very comfortable",
        specials: S,
      },
      {
        id: "chal_scenario",
        type: "scenario",
        dimension: "challenge",
        prompt: "In a team meeting, a colleague proposes a plan you think has a flaw. What would you most likely do?",
        options: [
          { label: "Support the plan and see how it develops", value: 0.1 },
          { label: "Mention my concern to them privately afterwards", value: 0.4 },
          { label: "Raise it in the meeting and suggest an alternative", value: 0.85 },
          { label: "Ask questions until the weakness is clear to everyone", value: 0.7 },
        ],
        specials: ["depends"],
      },
      {
        id: "chal_resolution",
        type: "choice",
        dimension: "challenge",
        prompt: "How do you prefer disagreements to be resolved?",
        options: [
          { label: "By finding a consensus everyone can live with", value: 0.2 },
          { label: "The person accountable decides after hearing everyone", value: 0.5 },
          { label: "Through open debate until the best argument wins", value: 0.9 },
        ],
        specials: ["depends", "no_preference"],
      },
      {
        id: "comm_feedback",
        type: "choice",
        dimension: null,
        prompt: "How do you prefer to receive feedback?",
        options: [
          { label: "Direct and immediate", value: null, info: "direct" },
          { label: "Gradual and in context", value: null, info: "gradual" },
          { label: "Written, so I can reflect", value: null, info: "written" },
        ],
        specials: ["no_preference"],
        optional: true,
      },
    ],
  },
  {
    id: "atmosphere",
    title: "Working environment",
    intro: "What does a good working day feel like?",
    questions: [
      {
        id: "atmo_social",
        type: "scale",
        dimension: "atmosphere",
        prompt: "How important is a friendly social atmosphere to you?",
        low: "Not very important",
        high: "Very important",
        specials: S,
      },
      {
        id: "atmo_tradeoff",
        type: "scenario",
        dimension: "atmosphere",
        prompt: "A deadline is tight and the team is tense. What would you prioritise?",
        options: [
          { label: "Getting it done as efficiently as possible", value: 0.1 },
          { label: "Getting it done, then making time to reconnect", value: 0.45 },
          { label: "Keeping the team in good spirits, even if it takes a little longer", value: 0.9 },
        ],
        specials: ["depends"],
      },
    ],
  },
  {
    id: "development",
    title: "Learning & development",
    intro: "How you want to grow tells employers what kind of support would help you.",
    questions: [
      {
        id: "dev_learning",
        type: "scale",
        dimension: "development",
        prompt: "How important is continuous learning to you?",
        low: "I prefer to apply what I know",
        high: "Essential",
        specials: S,
      },
      {
        id: "dev_specialise",
        type: "choice",
        dimension: null,
        prompt: "Do you prefer specialising in one area or exploring several?",
        options: [
          { label: "Specialise deeply", value: null, info: "specialise" },
          { label: "A bit of both", value: null, info: "both" },
          { label: "Explore several areas", value: null, info: "explore" },
        ],
        specials: ["unsure"],
        optional: true,
      },
    ],
  },
];

export const ALL_QUESTIONS: Question[] = WORKING_STYLE.flatMap((s) => s.questions);
export const SCORED_QUESTIONS = ALL_QUESTIONS.filter((q) => q.dimension !== null);

export interface StoredAnswer {
  question_id: string;
  value: number | null; // scale: 1–5; choice: option index
  special: SpecialAnswer | "skipped" | null;
}

/** Converts raw answers into dimension values (0–1). Special/skipped answers are excluded. */
export function deriveDimensionValues(answers: StoredAnswer[]): Partial<Record<DimensionKey, { value: number | null; reason?: string; answered: number }>> {
  const byDim: Partial<Record<DimensionKey, { vals: number[]; specials: string[] }>> = {};
  const map = new Map(answers.map((a) => [a.question_id, a]));
  for (const q of SCORED_QUESTIONS) {
    const dim = q.dimension as DimensionKey;
    const bucket = (byDim[dim] ??= { vals: [], specials: [] });
    const a = map.get(q.id);
    if (!a || a.special || a.value === null) {
      if (a?.special) bucket.specials.push(a.special);
      continue;
    }
    if (q.type === "scale") {
      let v = (a.value - 1) / 4;
      if (q.reverse) v = 1 - v;
      bucket.vals.push(Math.max(0, Math.min(1, v)));
    } else {
      const opt = q.options[a.value];
      if (opt && typeof opt.value === "number") bucket.vals.push(opt.value);
    }
  }
  const out: Partial<Record<DimensionKey, { value: number | null; reason?: string; answered: number }>> = {};
  for (const [dim, b] of Object.entries(byDim) as [DimensionKey, { vals: number[]; specials: string[] }][]) {
    if (b.vals.length === 0) {
      const reason = b.specials.includes("explore")
        ? "explore"
        : b.specials.includes("depends")
          ? "depends"
          : b.specials.includes("unsure")
            ? "unsure"
            : b.specials.includes("no_preference")
              ? "no_preference"
              : "unanswered";
      out[dim] = { value: null, reason, answered: 0 };
    } else {
      const mean = b.vals.reduce((s, v) => s + v, 0) / b.vals.length;
      out[dim] = { value: Math.round(mean * 100) / 100, answered: b.vals.length };
    }
  }
  return out;
}

/* ── Workplace DNA (employer) ──────────────────────────────────────────── */

export interface DnaQuestion {
  id: string;
  dimension: DimensionKey;
  title: string;
  prompt: string;
  options: { label: string; value: number }[];
}

export const WORKPLACE_DNA: DnaQuestion[] = [
  {
    id: "teamwork",
    dimension: "collaboration",
    title: "Teamwork",
    prompt: "What kind of contributors does your work rely on?",
    options: [
      { label: "Independent contributors", value: 0.15 },
      { label: "A balance between the two", value: 0.5 },
      { label: "Highly collaborative people", value: 0.9 },
    ],
  },
  {
    id: "efficiency",
    dimension: "atmosphere",
    title: "Efficiency & relationships",
    prompt: "When the two come into conflict, what matters more?",
    options: [
      { label: "Maximum efficiency and fast decisions", value: 0.1 },
      { label: "A balance depending on the situation", value: 0.5 },
      { label: "Strong relationships and a positive atmosphere", value: 0.9 },
    ],
  },
  {
    id: "disagreement",
    dimension: "challenge",
    title: "Disagreement",
    prompt: "How do you prefer differences of opinion to play out?",
    options: [
      { label: "Consensus and harmony", value: 0.15 },
      { label: "Constructive disagreement", value: 0.55 },
      { label: "Open debate and frequent challenges to existing ideas", value: 0.9 },
    ],
  },
  {
    id: "innovation",
    dimension: "innovation",
    title: "Innovation",
    prompt: "How does your organisation approach new methods?",
    options: [
      { label: "Established methods and consistency", value: 0.15 },
      { label: "Gradual improvement", value: 0.5 },
      { label: "Experimentation and unconventional approaches", value: 0.9 },
    ],
  },
  {
    id: "perspectives",
    dimension: "challenge",
    title: "Diversity of perspectives",
    prompt: "What do you value when people approach problems differently?",
    options: [
      { label: "Similar approaches and strong alignment", value: 0.15 },
      { label: "Different perspectives where useful", value: 0.55 },
      { label: "Actively challenging assumptions", value: 0.9 },
    ],
  },
  {
    id: "structure",
    dimension: "structure",
    title: "Structure",
    prompt: "How is your organisation structured?",
    options: [
      { label: "Clear hierarchy", value: 0.1 },
      { label: "Defined teams with some flexibility", value: 0.5 },
      { label: "A relatively flat structure", value: 0.9 },
    ],
  },
  {
    id: "autonomy",
    dimension: "autonomy",
    title: "Autonomy",
    prompt: "How much independence do people have day to day?",
    options: [
      { label: "Close supervision", value: 0.1 },
      { label: "Regular guidance and independence", value: 0.5 },
      { label: "High levels of individual autonomy", value: 0.9 },
    ],
  },
  {
    id: "development",
    dimension: "development",
    title: "Development",
    prompt: "What does your organisation prioritise?",
    options: [
      { label: "Immediate productivity", value: 0.15 },
      { label: "A balance between productivity and development", value: 0.5 },
      { label: "Long-term employee development", value: 0.9 },
    ],
  },
  {
    id: "adaptability",
    dimension: "pace",
    title: "Adaptability",
    prompt: "How much change is normal for you?",
    options: [
      { label: "Stability and predictability", value: 0.1 },
      { label: "A combination of stability and change", value: 0.5 },
      { label: "Frequent change and experimentation", value: 0.9 },
    ],
  },
];

/** Two DNA questions feed "challenge"; the stored dimension value is their mean. */
export function deriveDnaValues(answers: Record<string, number | null>): Partial<Record<DimensionKey, number | null>> {
  const acc: Partial<Record<DimensionKey, number[]>> = {};
  const seen = new Set<DimensionKey>();
  for (const q of WORKPLACE_DNA) {
    seen.add(q.dimension);
    const v = answers[q.id];
    if (typeof v === "number") (acc[q.dimension] ??= []).push(v);
  }
  const out: Partial<Record<DimensionKey, number | null>> = {};
  for (const d of seen) {
    const vals = acc[d];
    out[d] = vals && vals.length ? Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 100) / 100 : null;
  }
  return out;
}
