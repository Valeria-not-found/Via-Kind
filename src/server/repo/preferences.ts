import "server-only";
import { getDb, now } from "../db";
import { ALL_QUESTIONS, deriveDimensionValues, type StoredAnswer } from "@/content/questionnaire";
import { DIMENSION_KEYS } from "@/lib/matching/dimensions";

/** Re-derives a candidate's normalised dimension values from their raw answers, keeping importance. */
export async function recomputeCandidatePreferences(candidateId: string) {
  const db = getDb();
  const answers = await db.all<StoredAnswer>("SELECT question_id, value, special FROM questionnaire_answers WHERE candidate_id = ?", candidateId);
  const derived = deriveDimensionValues(answers);
  const t = now();
  for (const k of DIMENSION_KEYS) {
    const d = derived[k];
    const existing = await db.get<{ importance: string | null }>("SELECT importance FROM preferences WHERE owner_type='candidate' AND owner_id=? AND dimension=?", candidateId, k);
    await db.run(
      `INSERT INTO preferences (owner_type,owner_id,dimension,value,importance,reason,source,updated_at) VALUES ('candidate',?,?,?,?,?,'questionnaire',?)
       ON CONFLICT(owner_type,owner_id,dimension) DO UPDATE SET value=excluded.value, reason=excluded.reason, updated_at=excluded.updated_at`,
      candidateId, k, d?.value ?? null, existing?.importance ?? null, d?.value == null ? (d?.reason ?? "unanswered") : null, t,
    );
  }
  // informational answers stored on the profile for display
  const info = (qid: string) => {
    const a = answers.find((x) => x.question_id === qid);
    const q = ALL_QUESTIONS.find((x) => x.id === qid);
    if (!a || a.value === null || !q || q.type === "scale") return null;
    return q.options[a.value]?.info ?? null;
  };
  await db.run("UPDATE candidate_profiles SET team_size_pref=?, feedback_style=?, specialisation_pref=?, updated_at=? WHERE id=?", info("collab_team_size"), info("comm_feedback"), info("dev_specialise"), t, candidateId);
}

