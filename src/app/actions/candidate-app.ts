"use server";
/**
 * Candidate actions after onboarding: applying, withdrawing, feed reactions,
 * monthly check-ins, personal goals and privacy controls.
 * Every action re-derives the candidate from the session; no ids from the client
 * are trusted without an ownership check.
 */
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getDb, id, now } from "@/server/db";
import { destroySession, requireCandidate } from "@/server/auth/session";
import { getApplication, setStatus } from "@/server/repo/applications";
import { getJob, getCompany } from "@/server/repo/companies";
import { notify } from "@/server/repo/notifications";
import { PROFILE_SECTIONS, type ProfileSection } from "@/content/sections";
import { CHECKIN_QUESTIONS } from "@/content/checkin";
import type { FormState } from "@/lib/form";

async function notifyCompany(companyId: string, type: Parameters<typeof notify>[1], title: string, body: string, link: string) {
  for (const m of await getDb().all<{ user_id: string }>("SELECT user_id FROM company_members WHERE company_id = ?", companyId)) await notify(m.user_id, type, title, body, link);
}

/* ── Applications ────────────────────────────────────────────────────── */

const applySchema = z.object({
  jobId: z.string().min(1),
  sections: z.array(z.enum(PROFILE_SECTIONS)).min(1, "Share at least one section."),
  note: z.string().trim().max(1500).optional(),
  consent: z.literal("on", { error: "Please confirm that you agree to share this information." }),
});

export async function applyAction(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireCandidate();
  const parsed = applySchema.safeParse({ jobId: form.get("jobId"), sections: form.getAll("sections"), note: form.get("note") ?? undefined, consent: form.get("consent") });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Please check the form." };
  const db = getDb();
  const profile = (await db.get<{ status: string }>("SELECT status FROM candidate_profiles WHERE id = ?", user.candidateId))!;
  if (profile.status === "draft") return { error: "Finish your profile before applying." };
  const job = await getJob(parsed.data.jobId);
  if (!job || job.status !== "open") return { error: "This role is no longer open." };
  const company = (await getCompany(job.company_id))!;
  const existing = await db.get<{ id: string; status: string }>("SELECT id, status FROM applications WHERE job_id = ? AND candidate_id = ?", job.id, user.candidateId);
  if (existing && existing.status !== "withdrawn") return { error: "You've already applied to this role." };
  const t = now();
  const sections = [...new Set(parsed.data.sections)] as ProfileSection[];
  const appId = existing?.id ?? id();
  await db.tx(async () => {
    if (existing) {
      await db.run("UPDATE applications SET status='submitted', cover_note=?, consent_at=?, updated_at=? WHERE id=?", parsed.data.note || null, t, t, appId);
      await db.run("DELETE FROM application_shared_sections WHERE application_id = ?", appId);
    } else {
      await db.run("INSERT INTO applications (id,job_id,candidate_id,status,cover_note,consent_at,created_at,updated_at) VALUES (?,?,?,'submitted',?,?,?,?)", appId, job.id, user.candidateId, parsed.data.note || null, t, t, t);
    }
    for (const s of sections) await db.run("INSERT INTO application_shared_sections (application_id,section) VALUES (?,?)", appId, s);
    await db.run("INSERT INTO application_status_history (id,application_id,status,changed_by,created_at) VALUES (?,?,'submitted',?,?)", id(), appId, user.id, t);
    await db.run(
      "INSERT INTO consent_records (id,user_id,purpose,target_type,target_id,granted,details,created_at) VALUES (?,?,'application_share','application',?,1,?,?)",
      id(), user.id, appId, `Shared with ${company.name}: ${sections.join(", ")}`, t,
    );
  });
  await notify(user.id, "application_submitted", "Application submitted", `Your application for ${job.title} was sent to ${company.name}.`, "/candidate/applications");
  await notifyCompany(company.id, "new_application", `New application: ${user.fullName}`, job.title, `/employer/applications/${appId}`);
  revalidatePath("/candidate", "layout");
  redirect(`/candidate/applications?applied=${appId}#${appId}`);
}

export async function withdrawApplicationAction(form: FormData) {
  const user = await requireCandidate();
  const app = await getApplication(String(form.get("applicationId") ?? ""));
  if (!app || app.candidate_id !== user.candidateId || app.status === "withdrawn" || app.status === "accepted") return;
  await setStatus(app.id, "withdrawn", user.id);
  await getDb().run(
    "INSERT INTO consent_records (id,user_id,purpose,target_type,target_id,granted,details,created_at) VALUES (?,?,'application_share','application',?,0,?,?)",
    id(), user.id, app.id, `Withdrawn; ${app.company_name} no longer has access to the shared profile`, now(),
  );
  await notifyCompany(app.company_id, "withdrawal", `${user.fullName} withdrew their application`, app.job_title, "/employer/applications");
  revalidatePath("/candidate", "layout");
}

/* ── Feed ────────────────────────────────────────────────────────────── */

export async function reactToPostAction(form: FormData) {
  const user = await requireCandidate();
  const postId = String(form.get("postId") ?? "");
  const kind = z.enum(["like", "save"]).safeParse(form.get("kind"));
  if (!kind.success) return;
  const db = getDb();
  if (!await db.get("SELECT 1 FROM company_posts p JOIN companies c ON c.id = p.company_id WHERE p.id = ? AND c.status = 'published'", postId)) return;
  if (await db.get("SELECT 1 FROM post_reactions WHERE post_id = ? AND user_id = ? AND kind = ?", postId, user.id, kind.data))
    await db.run("DELETE FROM post_reactions WHERE post_id = ? AND user_id = ? AND kind = ?", postId, user.id, kind.data);
  else await db.run("INSERT INTO post_reactions (post_id,user_id,kind,created_at) VALUES (?,?,?,?)", postId, user.id, kind.data, now());
  revalidatePath("/candidate/discover");
}

/* ── Employee growth: monthly check-ins ──────────────────────────────── */

export async function saveCheckinAction(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireCandidate();
  const db = getDb();
  const p = (await db.get<{ employment_status: string; employer_company_id: string | null }>("SELECT employment_status, employer_company_id FROM candidate_profiles WHERE id = ?", user.candidateId))!;
  if (p.employment_status !== "employed") return { error: "Check-ins are for people who are currently employed." };
  const answers: Record<string, string | number> = {};
  for (const q of CHECKIN_QUESTIONS) {
    const raw = form.get(q.id);
    if (raw == null || raw === "") continue; // every question is optional
    if (q.type === "scale") {
      const n = Number(raw);
      if (!Number.isInteger(n) || n < 1 || n > 5) return { error: "Please check your answers." };
      answers[q.id] = n;
    } else if (q.type === "choice") {
      if (!q.options.some((o) => o.value === raw)) return { error: "Please check your answers." };
      answers[q.id] = String(raw);
    } else answers[q.id] = String(raw).trim().slice(0, 200);
  }
  const note = String(form.get("note") ?? "").trim().slice(0, 2000) || null;
  const share = form.get("share") === "on" && !!p.employer_company_id;
  const summary = share ? String(form.get("summary") ?? "").trim().slice(0, 600) : "";
  if (share && summary.length < 5) return { fieldErrors: { summary: "Write what you'd like to share, or untick sharing." } };
  const period = new Date().toISOString().slice(0, 7);
  const t = now();
  await db.run(
    `INSERT INTO checkins (id,candidate_id,period,answers_json,private_note,shared_summary,shared_with_company_id,shared_at,created_at) VALUES (?,?,?,?,?,?,?,?,?)
     ON CONFLICT(candidate_id,period) DO UPDATE SET answers_json=excluded.answers_json, private_note=excluded.private_note,
       shared_summary=excluded.shared_summary, shared_with_company_id=excluded.shared_with_company_id, shared_at=excluded.shared_at`,
    id(), user.candidateId, period, JSON.stringify(answers), note, share ? summary : null, share ? p.employer_company_id : null, share ? t : null, t,
  );
  if (share) {
    await db.run(
      "INSERT INTO consent_records (id,user_id,purpose,target_type,target_id,granted,details,created_at) VALUES (?,?,'checkin_share','company',?,1,?,?)",
      id(), user.id, p.employer_company_id, `Shared ${period} check-in summary (only the text written for sharing)`, t,
    );
    await notifyCompany(p.employer_company_id!, "checkin", `${user.fullName} shared a development note`, summary.slice(0, 120), "/employer");
  }
  revalidatePath("/candidate", "layout");
  redirect(`/candidate/growth?done=${period}`);
}

export async function unshareCheckinAction(form: FormData) {
  const user = await requireCandidate();
  await getDb().run("UPDATE checkins SET shared_summary = NULL, shared_with_company_id = NULL, shared_at = NULL WHERE id = ? AND candidate_id = ?", String(form.get("checkinId")), user.candidateId);
  revalidatePath("/candidate/growth");
}

export async function setCheckinRemindersAction(form: FormData) {
  const user = await requireCandidate();
  await getDb().run("UPDATE candidate_profiles SET checkin_reminders = ?, updated_at = ? WHERE id = ?", form.get("on") === "1" ? 1 : 0, now(), user.candidateId);
  revalidatePath("/candidate", "layout");
}

const goalSchema = z.object({ title: z.string().trim().min(3, "Describe the goal in a few words.").max(140) });

export async function addPersonalGoalAction(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireCandidate();
  const parsed = goalSchema.safeParse({ title: form.get("title") });
  if (!parsed.success) return { fieldErrors: { title: parsed.error.issues[0].message } };
  const db = getDb();
  if (((await db.get<{ n: number }>("SELECT COUNT(*) AS n FROM personal_goals WHERE candidate_id = ? AND status != 'done'", user.candidateId))?.n ?? 0) >= 8) return { error: "You can have up to eight active goals." };
  await db.run("INSERT INTO personal_goals (id,candidate_id,title,progress,status,created_at,updated_at) VALUES (?,?,?,0,'active',?,?)", id(), user.candidateId, parsed.data.title, now(), now());
  revalidatePath("/candidate/growth");
  return { ok: true };
}

export async function updatePersonalGoalAction(form: FormData) {
  const user = await requireCandidate();
  const goalId = String(form.get("goalId") ?? "");
  const db = getDb();
  if (form.get("remove") === "1") await db.run("DELETE FROM personal_goals WHERE id = ? AND candidate_id = ?", goalId, user.candidateId);
  else {
    const progress = Math.max(0, Math.min(100, Number(form.get("progress") ?? 0) || 0));
    await db.run("UPDATE personal_goals SET progress = ?, status = ?, updated_at = ? WHERE id = ? AND candidate_id = ?", progress, progress >= 100 ? "done" : "active", now(), goalId, user.candidateId);
  }
  revalidatePath("/candidate/growth");
}

/** "I've started a new job" / "I'm looking again". Employed status pauses discovery. */
export async function setEmploymentStatusAction(form: FormData) {
  const user = await requireCandidate();
  const status = z.enum(["seeking", "employed", "not_seeking"]).safeParse(form.get("status"));
  if (!status.success) return;
  const db = getDb();
  let companyId: string | null = null;
  if (status.data === "employed") {
    // Only link to a company where the candidate accepted an offer; otherwise leave unlinked.
    const accepted = await db.get<{ company_id: string }>(
      "SELECT j.company_id FROM applications a JOIN jobs j ON j.id = a.job_id WHERE a.candidate_id = ? AND a.status IN ('accepted','offer_received') AND j.company_id = ?",
      user.candidateId, String(form.get("companyId") ?? ""),
    );
    companyId = accepted?.company_id ?? null;
  }
  await db.run(
    "UPDATE candidate_profiles SET employment_status = ?, employer_company_id = ?, employed_since = CASE WHEN ? = 'employed' THEN COALESCE(employed_since, ?) ELSE NULL END, updated_at = ? WHERE id = ?",
    status.data, companyId, status.data, now().slice(0, 10), now(), user.candidateId,
  );
  revalidatePath("/candidate", "layout");
}

/* ── Privacy ─────────────────────────────────────────────────────────── */

/**
 * Deletes data immediately (this prototype has no grace period) and records the request.
 * Scopes: "checkins", "interview", or "account" (everything, then sign-out).
 */
export async function deleteDataAction(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireCandidate();
  const scope = z.enum(["checkins", "interview", "account"]).safeParse(form.get("scope"));
  if (!scope.success) return { error: "Unknown request." };
  const db = getDb();
  const cid = user.candidateId;
  const t = now();
  if (scope.data === "account") {
    if (user.isDemo) return { error: "Demo accounts can't be deleted, so the demo keeps working for everyone. Register your own account to try deletion." };
    if (String(form.get("confirm") ?? "").trim().toUpperCase() !== "DELETE") return { fieldErrors: { confirm: "Type DELETE to confirm." } };
  }
  await db.tx(async () => {
    await db.run("INSERT INTO deletion_requests (id,user_id,scope,status,created_at,completed_at) VALUES (?,?,?,'completed',?,?)", id(), user.id, scope.data, t, t);
    if (scope.data === "checkins") {
      await db.run("DELETE FROM checkins WHERE candidate_id = ?", cid);
      await db.run("DELETE FROM personal_goals WHERE candidate_id = ?", cid);
    }
    if (scope.data === "interview") {
      await db.run("DELETE FROM interview_sessions WHERE candidate_id = ?", cid);
      await db.run("DELETE FROM candidate_strengths WHERE candidate_id = ? AND source = 'interview'", cid);
      await db.run("UPDATE candidate_profiles SET ai_summary = NULL, ai_summary_approved_at = NULL WHERE id = ?", cid);
    }
    if (scope.data === "account") {
      for (const a of await db.all<{ id: string }>("SELECT id FROM applications WHERE candidate_id = ? AND status NOT IN ('withdrawn','accepted','rejected')", cid)) await setStatus(a.id, "withdrawn", user.id);
      for (const tbl of ["candidate_tags", "candidate_education", "candidate_experience", "candidate_skills", "candidate_languages", "candidate_goals", "candidate_motivations", "candidate_strengths", "questionnaire_answers", "interview_sessions", "profile_visibility", "checkins", "personal_goals", "application_shared_sections"]) {
        if (tbl === "application_shared_sections") await db.run("DELETE FROM application_shared_sections WHERE application_id IN (SELECT id FROM applications WHERE candidate_id = ?)", cid);
        else await db.run(`DELETE FROM ${tbl} WHERE candidate_id = ?`, cid);
      }
      await db.run("DELETE FROM preferences WHERE owner_type = 'candidate' AND owner_id = ?", cid);
      await db.run("DELETE FROM saved_candidates WHERE candidate_id = ?", cid);
      await db.run(
        "UPDATE candidate_profiles SET headline=NULL, location=NULL, contact_email=NULL, phone=NULL, availability=NULL, intro=NULL, ai_summary=NULL, career_goals=NULL, cv_file_name=NULL, status='hidden', updated_at=? WHERE id=?",
        t, cid,
      );
      await db.run("DELETE FROM messages WHERE sender_user_id = ?", user.id);
      await db.run("DELETE FROM notifications WHERE user_id = ?", user.id);
      await db.run("DELETE FROM post_reactions WHERE user_id = ?", user.id);
      await db.run("UPDATE users SET full_name = 'Deleted user', email = ?, password_hash = '!', deleted_at = ? WHERE id = ?", `deleted-${user.id}@invalid.kindva`, t, user.id);
      await db.run("DELETE FROM sessions WHERE user_id = ?", user.id);
    }
  });
  if (scope.data === "account") {
    await destroySession();
    redirect("/?deleted=1");
  }
  revalidatePath("/candidate", "layout");
  return { ok: true, message: scope.data === "checkins" ? "Your check-ins and personal goals were deleted." : "Your interview transcript and interview-derived strengths were deleted." };
}
