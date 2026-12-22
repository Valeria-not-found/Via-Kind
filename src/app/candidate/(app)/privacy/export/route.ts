import { NextResponse } from "next/server";
import { getCurrentUser } from "@/server/auth/session";
import { getDb } from "@/server/db";

/**
 * Data export: everything KINDVA stores about the signed-in candidate, as JSON.
 * Other people's personal data (e.g. employer staff details beyond a name) is excluded.
 */
export async function GET() {
  const user = await getCurrentUser();
  if (!user || user.role !== "candidate" || !user.candidateId) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const db = getDb();
  const cid = user.candidateId;
  const by = async (sql: string, ...p: unknown[]) => await db.all(sql, ...p);
  const data = {
    exported_at: new Date().toISOString(),
    note: "Export from the KINDVA prototype. Individual questionnaire answers and private check-ins are included because they are yours; they are never shared with employers.",
    account: await db.get("SELECT id, email, full_name, role, email_verified_at, created_at FROM users WHERE id = ?", user.id),
    settings: await db.get("SELECT * FROM account_settings WHERE user_id = ?", user.id) ?? null,
    profile: await db.get("SELECT * FROM candidate_profiles WHERE id = ?", cid),
    tags: await by("SELECT kind, value FROM candidate_tags WHERE candidate_id = ?", cid),
    education: await by("SELECT * FROM candidate_education WHERE candidate_id = ?", cid),
    experience: await by("SELECT * FROM candidate_experience WHERE candidate_id = ?", cid),
    skills: await by("SELECT name, category FROM candidate_skills WHERE candidate_id = ?", cid),
    languages: await by("SELECT language, level FROM candidate_languages WHERE candidate_id = ?", cid),
    goals: await by("SELECT goal_key FROM candidate_goals WHERE candidate_id = ?", cid),
    motivations: await by("SELECT motivation_key, rank FROM candidate_motivations WHERE candidate_id = ?", cid),
    strengths: await by("SELECT evidence, dimension, direction, source, approved FROM candidate_strengths WHERE candidate_id = ?", cid),
    questionnaire_answers: await by("SELECT * FROM questionnaire_answers WHERE candidate_id = ?", cid),
    working_style_preferences: await by("SELECT dimension, value, importance, reason, source, updated_at FROM preferences WHERE owner_type = 'candidate' AND owner_id = ?", cid),
    interview_sessions: await by("SELECT * FROM interview_sessions WHERE candidate_id = ?", cid),
    visibility: await by("SELECT section, visible FROM profile_visibility WHERE candidate_id = ?", cid),
    applications: await by(
      `SELECT a.id, j.title AS job, c.name AS company, a.status, a.cover_note, a.consent_at, a.created_at, a.updated_at,
              (SELECT string_agg(section, ',') FROM application_shared_sections s WHERE s.application_id = a.id) AS shared_sections
         FROM applications a JOIN jobs j ON j.id = a.job_id JOIN companies c ON c.id = j.company_id WHERE a.candidate_id = ?`,
      cid,
    ),
    messages: await by(
      `SELECT m.conversation_id, co.name AS company, CASE WHEN m.sender_user_id = ? THEN 'you' ELSE co.name END AS sender, m.kind, m.body, m.created_at
         FROM messages m JOIN conversations cv ON cv.id = m.conversation_id JOIN companies co ON co.id = cv.company_id WHERE cv.candidate_id = ? ORDER BY m.created_at`,
      user.id, cid,
    ),
    checkins: await by("SELECT period, answers_json, private_note, shared_summary, shared_at, created_at FROM checkins WHERE candidate_id = ?", cid),
    personal_goals: await by("SELECT title, progress, status, created_at FROM personal_goals WHERE candidate_id = ?", cid),
    consent_records: await by("SELECT purpose, target_type, granted, details, created_at FROM consent_records WHERE user_id = ? ORDER BY created_at", user.id),
    access_log: await by("SELECT c.name AS company, l.action, l.created_at FROM data_access_log l LEFT JOIN companies c ON c.id = l.company_id WHERE l.candidate_id = ? ORDER BY l.created_at DESC", cid),
    notifications: await by("SELECT type, title, body, read_at, created_at FROM notifications WHERE user_id = ?", user.id),
  };
  return new NextResponse(JSON.stringify(data, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="kindva-export-${new Date().toISOString().slice(0, 10)}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
