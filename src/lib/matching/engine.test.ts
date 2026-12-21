import { describe, expect, it } from "vitest";
import { computeMatch, computeDirect } from "./engine";
import { explainMatch } from "./explain";
import type { CandidateMatchInput, EmployerMatchInput, PreferenceSet } from "./types";
import type { DimensionKey, Importance } from "./dimensions";

/* ── Fixture helpers ───────────────────────────────────────────────────── */

function prefs(values: Partial<Record<DimensionKey, number | null>>, importance: Partial<Record<DimensionKey, Importance>> = {}): PreferenceSet {
  const out: PreferenceSet = {};
  for (const [k, v] of Object.entries(values) as [DimensionKey, number | null][]) {
    out[k] = { value: v, importance: importance[k] ?? "important", reason: v === null ? "unanswered" : undefined };
  }
  return out;
}

function candidate(over: Partial<CandidateMatchInput> = {}): CandidateMatchInput {
  return {
    id: "c1",
    name: "Test Candidate",
    preferences: {},
    strengths: [],
    skills: [],
    qualifications: [],
    languages: [],
    goals: [],
    workArrangement: "hybrid",
    workArrangementImportance: "flexible",
    employmentTypes: ["full_time"],
    location: "Berlin",
    ...over,
  };
}

function employer(over: Partial<EmployerMatchInput> = {}): EmployerMatchInput {
  return {
    companyId: "e1",
    companyName: "Test GmbH",
    valued: {},
    current: {},
    opportunities: [],
    job: {
      id: "j1",
      title: "Analyst",
      requirements: [],
      workArrangement: "hybrid",
      employmentType: "full_time",
      location: "Berlin",
      opportunities: [],
    },
    team: null,
    ...over,
  };
}

/** A structured, efficiency-oriented company (like the demo "Northvale"). */
const structured = prefs({
  collaboration: 0.5,
  autonomy: 0.25,
  structure: 0.1,
  pace: 0.15,
  innovation: 0.3,
  challenge: 0.2,
  atmosphere: 0.25,
  development: 0.5,
});

/* ── Tests ─────────────────────────────────────────────────────────────── */

describe("direct compatibility", () => {
  it("scores a strong direct match when preferences align", () => {
    const c = candidate({
      preferences: prefs({
        collaboration: 0.5,
        autonomy: 0.25,
        structure: 0.15,
        pace: 0.2,
        innovation: 0.3,
        challenge: 0.25,
        atmosphere: 0.3,
        development: 0.5,
      }),
    });
    const m = computeMatch(c, employer({ valued: structured }));
    expect(m.direct.band).toBe("strong");
    expect(m.direct.score!).toBeGreaterThan(0.9);
    expect(m.direct.confidence).toBe("high");
    expect(m.direct.essentialConflicts).toEqual([]);
  });

  it("flags conflicting essential preferences", () => {
    const c = candidate({
      preferences: prefs({ autonomy: 1, structure: 0.9, pace: 0.9, innovation: 0.9 }, { autonomy: "essential" }),
    });
    const m = computeMatch(c, employer({ valued: structured }));
    expect(m.direct.essentialConflicts).toContain("autonomy");
    expect(m.direct.band === "low" || m.direct.band === "partial").toBe(true);
    const ex = explainMatch(m, { perspective: "candidate", candidateName: c.name, companyName: "Test GmbH" });
    expect(ex.differences.some((d) => d.includes("essential"))).toBe(true);
  });

  it("does not treat unanswered questions as disagreement", () => {
    const answered = prefs({ collaboration: 0.5, autonomy: 0.25, structure: 0.1, pace: 0.15 });
    const withGaps: PreferenceSet = {
      ...answered,
      innovation: { value: null, importance: null, reason: "unsure" },
      challenge: { value: null, importance: null, reason: "depends" },
    };
    const full = computeDirect(candidate({ preferences: answered }), employer({ valued: structured }));
    const gaps = computeDirect(candidate({ preferences: withGaps }), employer({ valued: structured }));
    expect(gaps.score).toBeCloseTo(full.score!, 5);
    expect(gaps.dimensions.find((d) => d.key === "innovation")?.status).toBe("missing");
  });

  it("returns 'insufficient' instead of a score when too little information exists", () => {
    const m = computeMatch(candidate({ preferences: prefs({ autonomy: 0.5, pace: 0.5 }) }), employer({ valued: structured }));
    expect(m.direct.score).toBeNull();
    expect(m.direct.band).toBe("insufficient");
    expect(m.direct.confidence).toBe("low");
    expect(m.missingInformation.length).toBeGreaterThan(0);
  });

  it("different employer weighting produces different results", () => {
    const c = candidate({ preferences: prefs({ collaboration: 0.9, autonomy: 0.9, structure: 0.5, pace: 0.5 }) });
    const base = { collaboration: 0.9, autonomy: 0.2, structure: 0.5, pace: 0.5 };
    const teamworkFirst = prefs(base, { collaboration: "essential", autonomy: "none", structure: "none", pace: "none" });
    const autonomyFirst = prefs(base, { collaboration: "none", autonomy: "essential", structure: "none", pace: "none" });
    // candidate importance neutral so only employer weighting differs
    for (const k of Object.keys(c.preferences) as DimensionKey[]) c.preferences[k]!.importance = "none";
    const a = computeDirect(c, employer({ valued: teamworkFirst }));
    const b = computeDirect(c, employer({ valued: autonomyFirst }));
    expect(a.score!).toBeGreaterThan(b.score!);
  });

  it("uses job-specific requirements over company culture, and current reality over stated values", () => {
    const c = candidate({ preferences: prefs({ collaboration: 0.1, autonomy: 0.5, structure: 0.5, pace: 0.5 }) });
    const valued = prefs({ collaboration: 0.9, autonomy: 0.5, structure: 0.5, pace: 0.5 });
    const withJob = computeDirect(c, employer({ valued, jobOverrides: prefs({ collaboration: 0.1 }) }));
    const withoutJob = computeDirect(c, employer({ valued }));
    expect(withJob.dimensions.find((d) => d.key === "collaboration")?.employerSource).toBe("job");
    expect(withJob.score!).toBeGreaterThan(withoutJob.score!);

    const reality = computeDirect(c, employer({ valued, current: prefs({ collaboration: 0.2 }) }));
    const collab = reality.dimensions.find((d) => d.key === "collaboration")!;
    expect(collab.employerSource).toBe("current");
    expect(collab.realityGap).toBe(true);
  });
});

describe("complementary contribution", () => {
  const team = {
    name: "Operations Analytics",
    size: 6,
    traits: { innovation: 0.2, challenge: 0.15, structure: 0.1 },
    needs: [
      { dimension: "innovation" as const, direction: "higher" as const, note: "We tend to rely on established methods." },
      { dimension: "challenge" as const, direction: "higher" as const, note: "We rarely question existing processes." },
    ],
    skillGaps: ["Python"],
    source: "illustrative" as const,
  };

  it("identifies a complementary candidate even when direct compatibility is low", () => {
    const c = candidate({
      preferences: prefs({ collaboration: 0.6, autonomy: 0.8, structure: 0.8, pace: 0.85, innovation: 0.95, challenge: 0.9, atmosphere: 0.4, development: 0.9 }),
      strengths: [
        { evidence: "Designed and ran pricing experiments at a scale-up", dimension: "innovation", direction: "higher", source: "experience" },
      ],
      skills: ["SQL", "Python"],
    });
    const m = computeMatch(c, employer({ valued: structured, team }));
    expect(["low", "partial"]).toContain(m.direct.band);
    expect(m.complementary.status).toBe("identified");
    expect(m.complementary.strength).toBe("strong");
    expect(m.complementary.contributions.map((x) => x.dimension ?? x.skill)).toEqual(
      expect.arrayContaining(["innovation", "challenge", "Python"]),
    );
    const ex = explainMatch(m, { perspective: "employer", candidateName: c.name, companyName: "Test GmbH" });
    expect(ex.complementary.join(" ")).toContain("experimental problem-solving");
  });

  it("never invents a contribution from difference alone without a documented need", () => {
    const c = candidate({ preferences: prefs({ innovation: 1, challenge: 1, pace: 1, autonomy: 1 }) });
    const m = computeMatch(c, employer({ valued: structured, team: { ...team, needs: [], skillGaps: [] } }));
    expect(m.complementary.status).toBe("no_team_profile");
    expect(m.complementary.contributions).toHaveLength(0);
  });

  it("does not flag a candidate who is similar to the team", () => {
    const c = candidate({ preferences: prefs({ innovation: 0.25, challenge: 0.2, structure: 0.1, pace: 0.2 }) });
    const m = computeMatch(c, employer({ valued: structured, team: { ...team, skillGaps: [] } }));
    expect(m.complementary.status).toBe("none");
  });
});

describe("developmental compatibility", () => {
  it("finds a strong developmental opportunity", () => {
    const c = candidate({
      goals: ["leadership", "mentorship"],
      preferences: prefs({ development: 0.9, autonomy: 0.5, structure: 0.5, pace: 0.5 }),
    });
    const e = employer({
      valued: prefs({ development: 0.9, autonomy: 0.5, structure: 0.5 }),
      opportunities: ["mentorship"],
      job: { ...employer().job!, opportunities: ["leadership"] },
    });
    const m = computeMatch(c, e);
    expect(m.development.band).toBe("strong");
    expect(m.development.matched.map((x) => x.key).sort()).toEqual(["leadership", "mentorship"]);
    expect(m.development.matched.find((x) => x.key === "leadership")?.offeredBy).toBe("job");
    const ex = explainMatch(m, { perspective: "candidate", candidateName: c.name, companyName: "Test GmbH" });
    expect(ex.development[0]).toMatch(/This role offers/);
  });

  it("reports insufficient information when no goals are given", () => {
    const m = computeMatch(candidate(), employer({ opportunities: ["training"] }));
    expect(m.development.band).toBe("insufficient");
  });
});

describe("qualifications are evaluated separately", () => {
  it("a missing required qualification is never hidden by good working-style alignment", () => {
    const c = candidate({
      preferences: prefs({ collaboration: 0.5, autonomy: 0.25, structure: 0.1, pace: 0.15, innovation: 0.3, challenge: 0.2, atmosphere: 0.25, development: 0.5 }),
      skills: ["Excel"],
    });
    const e = employer({
      valued: structured,
      job: {
        ...employer().job!,
        requirements: [
          { kind: "skill", name: "SQL", required: true },
          { kind: "skill", name: "Excel", required: true },
          { kind: "skill", name: "Power BI", required: false },
        ],
      },
    });
    const m = computeMatch(c, e);
    expect(m.direct.band).toBe("strong");
    expect(m.qualifications.status).toBe("missing_required");
    expect(m.qualifications.required.find((r) => r.name === "SQL")?.met).toBe(false);
    const ex = explainMatch(m, { perspective: "employer", candidateName: c.name, companyName: "Test GmbH" });
    expect(ex.qualifications[0]).toContain("Missing required: SQL");
  });

  it("matches qualifications by whole words and synonyms", () => {
    const c = candidate({ skills: ["JS", "Microsoft Excel"], qualifications: ["BSc Computer Science"], languages: [{ language: "German", level: "C1" }] });
    const e = employer({
      job: {
        ...employer().job!,
        requirements: [
          { kind: "skill", name: "JavaScript", required: true },
          { kind: "skill", name: "Excel", required: true },
          { kind: "qualification", name: "Computer Science", required: true },
          { kind: "language", name: "German (C1)", required: true },
          { kind: "skill", name: "Java", required: false },
        ],
      },
    });
    const m = computeMatch(c, e);
    expect(m.qualifications.status).toBe("meets_required");
    expect(m.qualifications.preferred[0].met).toBe(false); // "JS" must not match "Java"
  });
});

describe("practical fit", () => {
  it("flags an essential working-arrangement mismatch", () => {
    const c = candidate({ workArrangement: "remote", workArrangementImportance: "essential" });
    const m = computeMatch(c, employer({ job: { ...employer().job!, workArrangement: "onsite" } }));
    const wa = m.direct.practical.find((p) => p.key === "work_arrangement")!;
    expect(wa.status).toBe("mismatch");
    expect(wa.essential).toBe(true);
  });
});
