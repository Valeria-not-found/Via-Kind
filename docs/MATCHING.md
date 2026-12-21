# Matching

The engine lives in `src/lib/matching/` and is pure: no database, no network. It is covered by unit tests (`engine.test.ts`, `src/server/__tests__/demo-scenarios.test.ts`). The version is `ENGINE_VERSION = "1.0.0"` and is stored with each result.

## Principles

1. **Three kinds of compatibility, never combined.** Direct, Complementary and Developmental compatibility answer different questions, so they are shown side by side. They are never averaged into one number, and no candidate is ever labelled "the best".
2. **Explanations, not verdicts.** Each result says what matched, what differed, what information is missing and how confident it is. The engine recommends; people decide. Nothing in KINDVA rejects, shortlists or ranks people automatically.
3. **Unknown is not zero.** An unanswered question, "It depends", "Not sure" or "No preference" is treated as *unknown*. It does not count against anyone; it lowers the confidence instead.
4. **Qualifications are separate.** Required and preferred skills, qualifications and languages are evaluated on their own and shown next to the compatibility results, not blended into them.
5. **No protected characteristics.** There are no inputs for age, gender, ethnicity, religion, disability, health or sexual orientation, and nothing is inferred from names, photos, voice or writing style.

## Shared dimensions

Candidates, company Workplace DNA, jobs and team profiles are all described on the same 8 scales, each from 0 to 1. Neither end of a scale is "better".

| Dimension | 0 | 1 |
| --- | --- | --- |
| Collaboration | Independent work | Close collaboration |
| Autonomy | Clear guidance | High autonomy |
| Structure | Clear processes and hierarchy | Flat and fluid |
| Pace of change | Stable and predictable | Fast-moving and changing |
| Approach to new ideas | Proven methods | Experimentation |
| Disagreement & debate | Harmony & consensus | Open debate |
| Efficiency & relationships | Task-focused efficiency | Relationship-focused |
| Learning & development | Apply existing expertise | Continuous learning |

Definitions and explanations live in `src/lib/matching/dimensions.ts`. Questionnaire answers are converted into these values. The raw answers stay private to the candidate.

## A. Direct compatibility (working style)

For each dimension:

- **Employer value:** the job-specific override if one is set; otherwise how the company *currently* works; otherwise what the company *values*. Candidates experience the current reality, so it takes precedence over aspirations.
- **Similarity:** `1 − |candidate − employer|`. At 0.8 or above the dimension is *aligned*, at 0.55 or above *close*, and below that *different*.
- **Weight:** the larger of the two sides' importance, with *essential* = 3, *important* = 2, *flexible* = 1 and *not important* = 0.35. If neither side gave an importance, it counts as flexible.
- **Missing values:** if either side is missing, the dimension is skipped and reported as missing information.

The score is the weighted mean of similarities, and is calculated only if at least 3 of the 8 dimensions are known on both sides. Otherwise the result is "insufficient information". Score bands: strong ≥ 0.8, good ≥ 0.65, partial ≥ 0.5. Confidence depends on coverage: high ≥ 75%, medium ≥ 50%, otherwise low.

The result also includes:
- **Essential conflicts:** a dimension one side marked essential, where the two sides are at least 0.5 apart.
- **Reality gaps:** the company's current and valued positions differ by 0.3 or more, shown as "still working towards this".
- **Practical checks** (work arrangement, employment type): shown separately.

## B. Complementary contribution

Difference alone is **never** treated as a contribution. A contribution is identified only when all three of these hold:

1. The employer documented a team need on a dimension, or a skill gap, in their team profile.
2. The candidate has relevant evidence: a stated preference, a demonstrated strength from their experience or the interview that they approved, or a listed skill.
3. The connection is plausible. The candidate is clearly on the needed side of the scale (≥ 0.6 towards it) **and** at least 0.3 further than the team's current tendency.

A stated preference alone counts as *moderate* evidence. Preference **plus** a demonstrated strength counts as *strong*. Without a team profile, the result is "cannot be assessed", not "no match". Team profiles are illustrative, aggregated descriptions entered by the employer, not data about individual employees.

## C. Developmental compatibility

This compares the candidate's development goals with the growth opportunities offered by the job, or else by the company. The score is the share of goals that can be met. If the candidate wants a strong learning culture (≥ 0.65) but the company describes a low one (≤ 0.35), the score is reduced by 20%. Without goals, the result is "insufficient information".

## Qualifications

Each requirement is marked as met or not met, using normalised term matching, separately for required and preferred items. The status is one of: meets all, meets required, or missing required. Recommendation lists show qualified people first within each category. Nobody is hidden, and the requirement status is always visible.

## Where results appear

- **Candidates:** job and company pages show the three results, with explanations and "what we don't know yet". The discovery feed uses them only to choose *what* to show. There are no like counts or popularity ranking, and a "Shown because…" note explains each post.
- **Employers:** each job shows three separate lists: strong direct matches, strong complementary matches and strong developmental matches. Candidate pages show the full explanation. Working-style details appear only if the candidate shared that section. Comparison is side by side, with no ranking.

## Limitations

- The thresholds are reasoned defaults, not empirically validated. They are collected in `THRESHOLDS` in `engine.ts` so they can be reviewed.
- Self-reported data (candidate preferences, company values, team profiles) can be inaccurate. The UI labels its source.
- Term matching for skills is lexical; synonyms beyond simple normalisation are not recognised.
- Strengths extracted by the simulated interview come from keyword patterns. Candidates review and approve them before they are used.
