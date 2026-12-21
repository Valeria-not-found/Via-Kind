import { DIMENSIONS, GROWTH, type DimensionKey, phraseFor, WORK_ARRANGEMENT_LABEL, EMPLOYMENT_TYPE_LABEL, type WorkArrangement, type EmploymentType } from "./dimensions";
import type { MatchResult, Band } from "./types";

/**
 * Plain-language explanations of a match. Every sentence is derived from a
 * specific field of the structured result, so nothing is invented.
 */

export type Perspective = "candidate" | "employer";

export interface Explanation {
  alignments: string[];
  differences: string[];
  complementary: string[];
  development: string[];
  qualifications: string[];
  limitations: string[];
}

export const BAND_LABEL: Record<Band, string> = {
  strong: "Strong",
  good: "Good",
  partial: "Partial",
  low: "Limited",
  insufficient: "Not enough information",
};

const SOURCE_LABEL = {
  job: "this role",
  current: "how the company currently works",
  valued: "what the company says it values",
} as const;

export function explainMatch(
  m: MatchResult,
  opts: { perspective: Perspective; candidateName: string; companyName: string; jobTitle?: string },
): Explanation {
  const you = opts.perspective === "candidate";
  const subj = you ? "Your" : `${firstName(opts.candidateName)}'s`;
  const subjLower = you ? "your" : `${firstName(opts.candidateName)}'s`;
  const company = you ? opts.companyName : "your";

  const alignments: string[] = [];
  const differences: string[] = [];

  for (const d of m.direct.dimensions) {
    if (d.status === "missing" || d.candidate === null || d.employer === null) continue;
    const cPhrase = phraseFor(d.key, d.candidate);
    const ePhrase = phraseFor(d.key, d.employer);
    const where = SOURCE_LABEL[d.employerSource ?? "valued"];
    if (d.status === "aligned") {
      alignments.push(
        you
          ? `Your preference for ${cPhrase} aligns with ${where} at ${opts.companyName}.`
          : `${subj} preference for ${cPhrase} aligns with ${where === SOURCE_LABEL.job ? "this role" : `${company} ${where === SOURCE_LABEL.current ? "current working environment" : "stated priorities"}`}.`,
      );
    } else if (d.status === "different") {
      const essential =
        d.candidateImportance === "essential"
          ? ` ${you ? "You" : firstName(opts.candidateName)} marked this as essential.`
          : d.employerImportance === "essential"
            ? ` ${you ? `${opts.companyName} marks` : "You marked"} this as essential.`
            : "";
      differences.push(
        `${DIMENSIONS[d.key].label}: ${subjLower} preference is ${cPhrase}, while ${where} points to ${ePhrase}.${essential}`,
      );
    }
    if (d.realityGap) {
      differences.push(
        `${DIMENSIONS[d.key].label}: ${you ? opts.companyName : "Your company"} reports a difference between what it values and how it currently works. The comparison uses the current situation.`,
      );
    }
  }

  for (const p of m.direct.practical) {
    if (p.status === "mismatch") {
      if (p.key === "work_arrangement")
        differences.push(
          `Working arrangement: ${you ? "you prefer" : `${firstName(opts.candidateName)} prefers`} ${WORK_ARRANGEMENT_LABEL[p.candidate as WorkArrangement]?.toLowerCase() ?? p.candidate}, this role is ${WORK_ARRANGEMENT_LABEL[p.employer as WorkArrangement]?.toLowerCase() ?? p.employer}.${p.essential ? " Marked as essential." : ""}`,
        );
      else
        differences.push(
          `Employment type: this role is ${EMPLOYMENT_TYPE_LABEL[p.employer as EmploymentType]?.toLowerCase() ?? p.employer}, which is not among ${subjLower} preferred employment types.`,
        );
    }
  }

  const complementary: string[] = [];
  for (const c of m.complementary.contributions) {
    if (c.kind === "working_style" && c.dimension) {
      complementary.push(
        you
          ? `The team at ${opts.companyName} documented this need: "${c.teamNeed}" Your profile shows relevant ${c.evidenceStrength === "strong" ? "preferences and experience" : "evidence"}.`
          : `${firstName(opts.candidateName)} brings ${describeContribution(c.dimension, c.direction ?? "higher", c.evidence)}, which may complement your team. Documented need: "${c.teamNeed}"`,
      );
    } else if (c.kind === "skill" && c.skill) {
      complementary.push(
        you
          ? `You list ${c.skill}, a skill ${opts.companyName}'s team documented as a gap.`
          : `${firstName(opts.candidateName)} lists ${c.skill}, which your team documented as a gap.`,
      );
    }
  }

  const development: string[] = [];
  for (const g of m.development.matched) {
    const where = g.offeredBy === "job" ? "This role offers" : `${you ? opts.companyName : "Your company"} offers`;
    development.push(
      you
        ? `${where} ${GROWTH[g.key].offer.toLowerCase()}, matching your goal: ${GROWTH[g.key].goal.toLowerCase()}.`
        : `${where} ${GROWTH[g.key].offer.toLowerCase()}, supporting ${firstName(opts.candidateName)}'s stated goal to ${GROWTH[g.key].goal.charAt(0).toLowerCase() + GROWTH[g.key].goal.slice(1)}.`,
    );
  }
  if (m.development.learningCultureAligned === false) {
    development.push(
      you
        ? `You value continuous learning; ${opts.companyName} currently emphasises immediate productivity.`
        : `${firstName(opts.candidateName)} values continuous learning; your profile emphasises immediate productivity.`,
    );
  }

  const qualifications: string[] = [];
  const q = m.qualifications;
  const missingReq = q.required.filter((r) => !r.met);
  if (q.status === "missing_required") {
    qualifications.push(
      `Missing required: ${missingReq.map((r) => r.name).join(", ")}. Working-style compatibility does not make up for a genuinely required qualification.`,
    );
  } else if (q.status === "meets_all" || q.status === "meets_required") {
    if (q.required.length) qualifications.push(`Meets all ${q.required.length} required qualification${q.required.length > 1 ? "s" : ""}.`);
  }
  const prefMet = q.preferred.filter((p) => p.met);
  if (q.preferred.length) qualifications.push(`${prefMet.length} of ${q.preferred.length} preferred qualifications met.`);

  const limitations = [...m.missingInformation];
  if (m.direct.confidence !== "high")
    limitations.push(
      `Confidence is ${m.direct.confidence}: only ${Math.round(m.direct.coverage * 100)}% of working-style dimensions could be compared.`,
    );
  if (m.complementary.teamSource === "illustrative")
    limitations.push("The team profile is illustrative and self-reported by the employer, not independently verified.");
  limitations.push(
    "Compatibility indicators describe alignment between stated preferences. They are not predictions of job performance or of a successful hire.",
  );

  return { alignments, differences, complementary, development, qualifications, limitations };
}

function describeContribution(dimension: DimensionKey, direction: "higher" | "lower", evidence: string[]): string {
  const shown = evidence.find((e) => !e.startsWith("Stated preference"));
  const noun = CONTRIBUTION_NOUN[dimension][direction];
  return shown ? `${noun} (${shown.replace(/\.$/, "")})` : `a stated preference for ${DIMENSIONS[dimension].phrase[direction === "higher" ? "high" : "low"]}`;
}

const CONTRIBUTION_NOUN: Record<DimensionKey, { higher: string; lower: string }> = {
  collaboration: { higher: "experience facilitating collaboration", lower: "experience in focused, independent work" },
  autonomy: { higher: "experience working with high autonomy", lower: "experience executing reliably within clear guidance" },
  structure: { higher: "experience working in flat, fluid teams", lower: "experience creating clear processes" },
  pace: { higher: "experience in fast-changing environments", lower: "experience building stable, predictable routines" },
  innovation: { higher: "experience with experimental problem-solving", lower: "experience applying proven methods rigorously" },
  challenge: { higher: "experience constructively challenging assumptions", lower: "experience building consensus" },
  atmosphere: { higher: "a focus on team relationships", lower: "a focus on efficiency and fast decisions" },
  development: { higher: "an emphasis on learning", lower: "an emphasis on applying existing expertise" },
};

export function firstName(full: string): string {
  return full.split(" ")[0] ?? full;
}

export function pct(n: number | null): string {
  return n === null ? "–" : `${Math.round(n * 100)}%`;
}
