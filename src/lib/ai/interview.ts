import { GROWTH, type DimensionKey, type GrowthKey } from "@/lib/matching/dimensions";

/**
 * Interview service interface.
 *
 * The prototype ships with `SimulatedInterviewer`, a transparent rule-based
 * conversation engine. It is NOT a language model and is labelled as simulated
 * in the UI. A real provider (e.g. an LLM API) can implement the same interface;
 * see docs/INTEGRATIONS.md.
 *
 * Hard rules for every provider:
 *  - never invent experience, qualifications or achievements;
 *  - every extracted item must quote the candidate's own words (traceability);
 *  - everything is editable and must be approved by the candidate;
 *  - no emotion, voice, facial or personality inference.
 */

export interface Turn {
  role: "interviewer" | "candidate";
  text: string;
  questionId?: string;
  at: string;
}

export interface InterviewState {
  turns: Turn[];
  baseIndex: number; // which base question we are on
  followUpsAsked: string[]; // question ids that already had a follow-up
  done: boolean;
}

export interface ExtractedItem<T> {
  value: T;
  quote: string; // verbatim excerpt from the candidate's answers
}

export interface InterviewExtraction {
  skills: ExtractedItem<string>[];
  goals: ExtractedItem<GrowthKey>[];
  strengths: ExtractedItem<{ dimension: DimensionKey; direction: "higher" | "lower"; label: string }>[];
  summary: string;
  summarySources: string[];
}

export interface ProfileContext {
  firstName: string;
  headline: string | null;
  latestRole: { title: string; organisation: string } | null;
  education: { qualification: string; subject: string | null } | null;
  knownSkills: string[];
}

export interface InterviewProvider {
  readonly id: string;
  readonly isSimulated: boolean;
  start(ctx: ProfileContext): InterviewState;
  respond(state: InterviewState, answer: string, ctx: ProfileContext): InterviewState;
  extract(state: InterviewState, ctx: ProfileContext): InterviewExtraction;
}

/* ── Simulated provider ───────────────────────────────────────────────── */

export const BASE_QUESTIONS: { id: string; text: string }[] = [
  { id: "engaged", text: "Let's start simply. What kind of work makes you feel most engaged?" },
  { id: "proud", text: "Tell me about a project you're proud of. It can be from work, study, volunteering or something you did on your own." },
  { id: "environment", text: "What does a successful working environment look like for you?" },
  { id: "unfamiliar", text: "How do you usually approach a problem you've never seen before?" },
  { id: "collaboration", text: "Describe a time you worked with someone who approached a task very differently from you. What happened?" },
  { id: "learn", text: "What would you like to learn in your next role?" },
  { id: "future", text: "Last one: what responsibilities would you like to take on in the future?" },
];

const now = () => new Date().toISOString();
const words = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;

function followUpFor(qid: string, answer: string): string | null {
  const a = answer.toLowerCase();
  if (words(answer) < 18) return "Could you give me a concrete example? Even a small one is helpful.";
  if (qid === "proud") {
    const we = (a.match(/\bwe\b/g) ?? []).length;
    const i = (a.match(/\bi\b/g) ?? []).length;
    if (we > i) return "You described what the group did. What was your own part in it?";
    if (!/(result|outcome|improv|reduc|increas|saved|%|\d)/.test(a)) return "What was the outcome, and how did you know it had worked?";
  }
  if (qid === "collaboration" && /(disagree|conflict|argu|clash|tension)/.test(a)) return "How did the two of you resolve the disagreement in the end?";
  if (qid === "collaboration" && !/(learn|realis|understood|now i|since then)/.test(a)) return "Did that experience change how you work with others?";
  if (qid === "future" && /(lead|manag|team lead|responsib)/.test(a)) return "What draws you to that, and what support would help you get there?";
  if (qid === "learn" && !/(because|so that|in order|want to be able)/.test(a)) return "Why does that matter to you right now?";
  return null;
}

const ACKS = ["Thank you, that's helpful.", "Thanks for sharing that.", "That gives a clear picture.", "Thank you."];

export const SimulatedInterviewer: InterviewProvider = {
  id: "simulated-rules-v1",
  isSimulated: true,

  start(ctx) {
    const intro = `Hi ${ctx.firstName}. I'll ask seven short questions, with an occasional follow-up. Answer in your own words; there are no right answers. Afterwards you'll review everything I noted and decide what to keep.`;
    return {
      turns: [
        { role: "interviewer", text: intro, at: now() },
        { role: "interviewer", text: BASE_QUESTIONS[0].text, questionId: BASE_QUESTIONS[0].id, at: now() },
      ],
      baseIndex: 0,
      followUpsAsked: [],
      done: false,
    };
  },

  respond(state, answer) {
    if (state.done) return state;
    const turns = [...state.turns];
    const skipped = answer.trim() === "[skip]";
    if (skipped) answer = "(Skipped)";
    const currentQ = [...turns].reverse().find((t) => t.role === "interviewer" && t.questionId)?.questionId ?? BASE_QUESTIONS[state.baseIndex].id;
    turns.push({ role: "candidate", text: answer.trim(), questionId: currentQ, at: now() });

    const baseId = BASE_QUESTIONS[state.baseIndex].id;
    const followUpsAsked = [...state.followUpsAsked];
    if (!skipped && !followUpsAsked.includes(baseId)) {
      const fu = followUpFor(baseId, answer);
      if (fu) {
        followUpsAsked.push(baseId);
        turns.push({ role: "interviewer", text: fu, questionId: `${baseId}:followup`, at: now() });
        return { ...state, turns, followUpsAsked };
      }
    }

    const nextIndex = state.baseIndex + 1;
    if (nextIndex >= BASE_QUESTIONS.length) {
      turns.push({
        role: "interviewer",
        text: "That's everything. Thank you! I've put together notes from your answers. Please review them: keep what's accurate, edit or remove anything that isn't.",
        at: now(),
      });
      return { ...state, turns, baseIndex: nextIndex, followUpsAsked, done: true };
    }
    const ack = ACKS[nextIndex % ACKS.length];
    turns.push({ role: "interviewer", text: `${ack} ${BASE_QUESTIONS[nextIndex].text}`, questionId: BASE_QUESTIONS[nextIndex].id, at: now() });
    return { ...state, turns, baseIndex: nextIndex, followUpsAsked };
  },

  extract(state, ctx) {
    const answers = state.turns.filter((t) => t.role === "candidate" && t.text !== "(Skipped)").map((t) => t.text);
    const sentences = answers.flatMap((a) => a.split(/(?<=[.!?])\s+|\n+/)).map((s) => s.trim()).filter(Boolean);
    const quoteFor = (re: RegExp) => sentences.find((s) => re.test(s.toLowerCase()));

    // Skills: only those the candidate literally mentioned.
    const skills: ExtractedItem<string>[] = [];
    for (const skill of SKILL_LEXICON) {
      const re = new RegExp(`(^|[^a-z0-9])${skill.toLowerCase().replace(/[.+#]/g, "\\$&")}([^a-z0-9]|$)`);
      const q = quoteFor(re);
      if (q && !ctx.knownSkills.some((k) => k.toLowerCase() === skill.toLowerCase())) skills.push({ value: skill, quote: q });
    }

    const goals: ExtractedItem<GrowthKey>[] = [];
    for (const [key, re] of GOAL_PATTERNS) {
      const q = quoteFor(re);
      if (q) goals.push({ value: key, quote: q });
    }

    const strengths: InterviewExtraction["strengths"] = [];
    for (const s of STRENGTH_PATTERNS) {
      const q = quoteFor(s.re);
      if (q) strengths.push({ value: { dimension: s.dimension, direction: s.direction, label: s.label }, quote: q });
    }

    // Summary assembled only from profile facts and extracted items.
    const parts: string[] = [];
    const sources: string[] = [];
    if (ctx.headline) {
      parts.push(`${ctx.headline}.`);
      sources.push("Headline (your profile)");
    }
    if (ctx.latestRole) {
      parts.push(`Most recently ${ctx.latestRole.title} at ${ctx.latestRole.organisation}.`);
      sources.push("Experience (your profile)");
    } else if (ctx.education) {
      parts.push(`Background in ${ctx.education.subject ?? ctx.education.qualification}.`);
      sources.push("Education (your profile)");
    }
    const allSkills = [...ctx.knownSkills.slice(0, 4), ...skills.map((s) => s.value)].slice(0, 6);
    if (allSkills.length) {
      parts.push(`Skills include ${listJoin(allSkills)}.`);
      sources.push("Skills (your profile and interview)");
    }
    if (strengths.length) {
      parts.push(`Describes ${listJoin(strengths.slice(0, 2).map((s) => s.value.label))}.`);
      sources.push("Interview answers");
    }
    if (goals.length) {
      parts.push(`Wants to ${listJoin(goals.slice(0, 3).map((g) => GROWTH[g.value].goal.charAt(0).toLowerCase() + GROWTH[g.value].goal.slice(1)))}.`);
      sources.push("Interview answers (goals)");
    }
    return { skills, goals, strengths, summary: parts.join(" "), summarySources: sources };
  },
};

function listJoin(items: string[]) {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

export const SKILL_LEXICON = [
  "Python", "SQL", "Excel", "Power BI", "Tableau", "JavaScript", "TypeScript", "React", "Node.js", "Java", "C#", "Go", "Rust", "PostgreSQL",
  "Figma", "User research", "Usability testing", "Service design", "Prototyping", "Data analysis", "Machine learning", "Statistics",
  "Project management", "Scrum", "Jira", "Stakeholder communication", "Public speaking", "Facilitation", "Copywriting", "SEO",
  "Accounting", "Customer service", "Sales", "Negotiation", "Teaching", "Event planning", "Arduino", "HTML", "CSS", "SAP",
  "Photoshop", "Video editing", "Research", "Writing", "Mentoring", "Process documentation", "Logistics", "Budgeting",
];

const GOAL_PATTERNS: [GrowthKey, RegExp][] = [
  ["leadership", /\b(lead|leading|leader|leadership|manage a team|team lead|managing people)\b/],
  ["mentoring_others", /\b(mentor (others|juniors|people|new)|coach|help others grow|teach others)\b/],
  ["mentorship", /\b(be mentored|a mentor|learn from (experienced|senior|others)|guidance|someone experienced)\b/],
  ["technical_depth", /\b(specialis|specializ|deepen|expert|go deeper|master)\w*/],
  ["breadth", /\b(variety|different areas|several areas|broad|try different|explore different)\b/],
  ["training", /\b(course|certificat|training|qualification|degree|apprenticeship)\w*/],
  ["client_facing", /\b(client|customer)s?\b/],
  ["international", /\b(international|abroad|other countries|global)\b/],
  ["ownership", /\b(own (a|the|my)|ownership|from scratch|build something|start something|end to end|end-to-end)\b/],
];

const STRENGTH_PATTERNS: { re: RegExp; dimension: DimensionKey; direction: "higher" | "lower"; label: string }[] = [
  { re: /\b(experiment|a\/b|prototype|tried a new|new approach|tested)\w*/, dimension: "innovation", direction: "higher", label: "experimenting with new approaches" },
  { re: /\b(challeng|question(ed)? (the|our|an)|pushed back|disagreed)\w*/, dimension: "challenge", direction: "higher", label: "constructively questioning assumptions" },
  { re: /\b(process|checklist|documented|organis|organiz|structure|planning|run-?book)\w*/, dimension: "structure", direction: "lower", label: "creating structure and clear processes" },
  { re: /\b(workshop|facilitat|brought (people|everyone) together|collaborat)\w*/, dimension: "collaboration", direction: "higher", label: "bringing people together" },
  { re: /\b(on my own|independently|self-taught|taught myself|by myself)\b/, dimension: "autonomy", direction: "higher", label: "working independently" },
];

export function getInterviewProvider(): InterviewProvider {
  // A real provider would be selected here based on configuration, e.g.
  // if (process.env.INTERVIEW_PROVIDER === "llm") return new LlmInterviewer(...)
  return SimulatedInterviewer;
}
