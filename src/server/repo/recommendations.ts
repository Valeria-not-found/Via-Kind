import "server-only";
import { getDb } from "../db";
import { computeMatch } from "@/lib/matching/engine";
import type { MatchResult } from "@/lib/matching/types";
import { getFullCandidate, listDiscoverableCandidateIds, type FullCandidate } from "./candidates";
import { listOpenJobs, getCompany, type JobRow } from "./companies";
import { candidateToMatchInput, employerMatchInput } from "./matching";

export type OpenJob = JobRow & { company_name: string; company_slug: string; brand_color: string };
export interface JobMatch { job: OpenJob; match: MatchResult }

/** All open jobs, each with its three-part match for this candidate. */
export async function jobMatchesForCandidate(candidate: FullCandidate): Promise<JobMatch[]> {
  const input = candidateToMatchInput(candidate);
  const jobs = await listOpenJobs();
  const inputs = await Promise.all(jobs.map((job) => employerMatchInput(job.company_id, job.id)));
  return jobs.flatMap((job, i) => {
    const e = inputs[i];
    return e ? [{ job, match: computeMatch(input, e) }] : [];
  });
}

const BAND_RANK = { strong: 4, good: 3, partial: 2, low: 1, insufficient: 0 } as const;

/**
 * Splits matches into the three recommendation categories. Each list is sorted
 * by its OWN dimension; we never merge them into a single ranking.
 */
export function categorise(matches: JobMatch[]) {
  const qualifiedFirst = (a: JobMatch, b: JobMatch) =>
    Number(a.match.qualifications.status === "missing_required") - Number(b.match.qualifications.status === "missing_required");
  const direct = matches
    .filter((x) => x.match.direct.band === "strong" || x.match.direct.band === "good")
    .sort((a, b) => qualifiedFirst(a, b) || (b.match.direct.score ?? 0) - (a.match.direct.score ?? 0));
  const complementary = matches
    .filter((x) => x.match.complementary.status === "identified")
    .sort((a, b) => qualifiedFirst(a, b) || Number(b.match.complementary.strength === "strong") - Number(a.match.complementary.strength === "strong") || b.match.complementary.contributions.length - a.match.complementary.contributions.length);
  const development = matches
    .filter((x) => x.match.development.band === "strong" || x.match.development.band === "good")
    .sort((a, b) => qualifiedFirst(a, b) || (b.match.development.score ?? 0) - (a.match.development.score ?? 0));
  return { direct, complementary, development };
}

export interface CandidateMatch { candidate: FullCandidate; match: MatchResult }

/** Discoverable candidates matched against one job (or the company in general). */
export async function candidateMatchesForCompany(companyId: string, jobId?: string | null): Promise<CandidateMatch[]> {
  const e = await employerMatchInput(companyId, jobId);
  if (!e) return [];
  const candidates = await Promise.all((await listDiscoverableCandidateIds()).map((cid) => getFullCandidate(cid)));
  return candidates.flatMap((c) => (c ? [{ candidate: c, match: computeMatch(candidateToMatchInput(c), e) }] : []));
}

export function categoriseCandidates(list: CandidateMatch[]) {
  const qualifiedFirst = (a: CandidateMatch, b: CandidateMatch) =>
    Number(a.match.qualifications.status === "missing_required") - Number(b.match.qualifications.status === "missing_required");
  return {
    direct: list
      .filter((x) => BAND_RANK[x.match.direct.band] >= 3)
      .sort((a, b) => qualifiedFirst(a, b) || (b.match.direct.score ?? 0) - (a.match.direct.score ?? 0)),
    complementary: list
      .filter((x) => x.match.complementary.status === "identified")
      .sort((a, b) => qualifiedFirst(a, b) || Number(b.match.complementary.strength === "strong") - Number(a.match.complementary.strength === "strong")),
    development: list
      .filter((x) => BAND_RANK[x.match.development.band] >= 3)
      .sort((a, b) => qualifiedFirst(a, b) || (b.match.development.score ?? 0) - (a.match.development.score ?? 0)),
  };
}

/* ── Feed ─────────────────────────────────────────────────────────────── */

export interface FeedPost {
  id: string;
  company_id: string;
  company_name: string;
  company_slug: string;
  brand_color: string;
  industry: string | null;
  location: string | null;
  kind: string;
  title: string;
  body: string;
  media_style: string;
  media_caption: string | null;
  is_video: number;
  job_id: string | null;
  job_title: string | null;
  created_at: string;
  liked: number;
  saved: number;
  reason: string;
  score: number;
}

/**
 * Personalised, explainable feed. Ranking uses relevance to the candidate
 * (industries, location, working-style fit, relevant open roles) and recency.
 * Popularity is deliberately NOT a ranking signal and like counts are not shown.
 */
export async function personalisedFeed(candidate: FullCandidate, userId: string, opts: { savedOnly?: boolean } = {}): Promise<FeedPost[]> {
  const db = getDb();
  const rows = await db.all<Omit<FeedPost, "reason" | "score">>(
    `SELECT p.id, p.company_id, c.name AS company_name, c.slug AS company_slug, c.brand_color, c.industry, c.location,
            p.kind, p.title, p.body, p.media_style, p.media_caption, p.is_video, p.job_id, j.title AS job_title, p.created_at,
            EXISTS(SELECT 1 FROM post_reactions r WHERE r.post_id = p.id AND r.user_id = ? AND r.kind = 'like') AS liked,
            EXISTS(SELECT 1 FROM post_reactions r WHERE r.post_id = p.id AND r.user_id = ? AND r.kind = 'save') AS saved
       FROM company_posts p JOIN companies c ON c.id = p.company_id LEFT JOIN jobs j ON j.id = p.job_id
      WHERE c.status = 'published' ${opts.savedOnly ? "AND EXISTS(SELECT 1 FROM post_reactions r WHERE r.post_id = p.id AND r.user_id = ? AND r.kind = 'save')" : ""}`,
    userId,
    userId,
    ...(opts.savedOnly ? [userId] : []),
  );

  const matches = await jobMatchesForCandidate(candidate);
  const bestByCompany = new Map<string, JobMatch>();
  for (const jm of matches) {
    const cur = bestByCompany.get(jm.job.company_id);
    if (!cur || (jm.match.direct.score ?? 0) > (cur.match.direct.score ?? 0)) bestByCompany.set(jm.job.company_id, jm);
  }
  const city = candidate.profile.location?.split(",")[0]?.trim().toLowerCase();

  const ranked = rows
    .map((p) => {
      let score = 0;
      const reasons: string[] = [];
      if (p.industry && candidate.industries.includes(p.industry)) {
        score += 2;
        reasons.push(`you're interested in ${p.industry.toLowerCase()}`);
      }
      const best = bestByCompany.get(p.company_id);
      if (best) {
        const d = best.match.direct.band;
        if (d === "strong" || d === "good") {
          score += d === "strong" ? 3 : 2;
          reasons.push("their way of working aligns with your preferences");
        }
        if (best.match.development.band === "strong") {
          score += 1.5;
          reasons.push("they offer development you're looking for");
        }
      }
      if (city && p.location?.toLowerCase().includes(city)) {
        score += 1;
        reasons.push(`they're based in ${candidate.profile.location?.split(",")[0]}`);
      }
      if (p.location?.toLowerCase().includes("remote") && candidate.profile.work_arrangement !== "onsite") {
        score += 0.75;
        reasons.push("they work remotely");
      }
      if (p.job_id) {
        const jm = matches.find((x) => x.job.id === p.job_id);
        const typeMismatch = jm?.match.direct.practical.some((x) => x.key === "employment_type" && x.status === "mismatch");
        if (typeMismatch) score -= 2.5; // e.g. an apprenticeship shown to someone looking for full-time roles
        else if (jm && jm.match.qualifications.status !== "missing_required") {
          score += 1.5;
          reasons.push("you meet the required qualifications for this role");
        }
      }
      const ageDays = (Date.now() - new Date(p.created_at).getTime()) / 864e5;
      score += Math.max(0, 2 - ageDays / 10);
      return {
        ...p,
        score,
        reason: reasons.length ? `Shown because ${reasons.slice(0, 2).join(" and ")}.` : "Shown because it's recent.",
      };
    })
    .sort((a, b) => b.score - a.score);
  return withVariety(ranked);
}

/** Avoids showing the same company twice in a row when another relevant post is close behind. */
function withVariety(sorted: FeedPost[]): FeedPost[] {
  const rest = [...sorted];
  const out: FeedPost[] = [];
  while (rest.length) {
    const last = out[out.length - 1]?.company_id;
    const i = rest.slice(0, 4).findIndex((x) => x.company_id !== last);
    out.push(...rest.splice(i === -1 ? 0 : i, 1));
  }
  return out;
}

export function companyById(id: string) {
  return getCompany(id);
}
