"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getDb, id, now } from "@/server/db";
import { requireCandidate } from "@/server/auth/session";
import { getFullCandidate } from "@/server/repo/candidates";
import { recomputeCandidatePreferences } from "@/server/repo/preferences";
import {
  basicsSchema,
  educationSchema,
  experienceSchema,
  growthSchema,
  languageSchema,
  skillSchema,
  ALLOWED_UPLOAD_TYPES,
  MAX_UPLOAD_BYTES,
} from "@/lib/validation";
import { zodErrors, type FormState } from "@/lib/form";
import { ALL_QUESTIONS } from "@/content/questionnaire";
import { DIMENSION_KEYS, IMPORTANCE_LEVELS, MOTIVATION_KEYS, type DimensionKey } from "@/lib/matching/dimensions";
import { PROFILE_SECTIONS } from "@/content/sections";
import { getInterviewProvider, type InterviewExtraction, type InterviewState, type ProfileContext } from "@/lib/ai/interview";
import { firstName } from "@/lib/matching/explain";

async function touch(candidateId: string) {
  await getDb().run("UPDATE candidate_profiles SET updated_at = ? WHERE id = ?", now(), candidateId);
}

async function advance(candidateId: string, toStep: number) {
  await getDb().run("UPDATE candidate_profiles SET onboarding_step = GREATEST(onboarding_step, ?::integer), updated_at = ? WHERE id = ?", toStep, now(), candidateId);
}

/* ── Step 1: basics ──────────────────────────────────────────────────── */

export async function saveBasicsAction(input: unknown): Promise<FormState> {
  const user = await requireCandidate();
  const parsed = basicsSchema.safeParse(input);
  if (!parsed.success) return { fieldErrors: zodErrors(parsed.error) };
  const d = parsed.data;
  const db = getDb();
  await db.tx(async () => {
    await db.run("UPDATE users SET full_name = ? WHERE id = ?", d.fullName, user.id);
    await db.run(
      `UPDATE candidate_profiles SET headline=?, location=?, contact_email=?, phone=?, availability=?, work_arrangement=?, work_arrangement_importance=?, updated_at=? WHERE id=?`,
      d.headline, d.location, d.contactEmail, d.phone, d.availability, d.workArrangement, d.workArrangementImportance, now(), user.candidateId,
    );
    await db.run("DELETE FROM candidate_tags WHERE candidate_id = ?", user.candidateId);
    for (const t of d.employmentTypes) await db.run("INSERT INTO candidate_tags (candidate_id,kind,value) VALUES (?,'employment_type',?)", user.candidateId, t);
    for (const t of new Set(d.industries)) await db.run("INSERT INTO candidate_tags (candidate_id,kind,value) VALUES (?,'industry',?)", user.candidateId, t);
  });
  await advance(user.candidateId, 2);
  revalidatePath("/candidate", "layout");
  return { ok: true };
}

/* ── Step 2: background ──────────────────────────────────────────────── */

export async function addEducationAction(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireCandidate();
  const parsed = educationSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { fieldErrors: zodErrors(parsed.error) };
  const d = parsed.data;
  await getDb().run(
    "INSERT INTO candidate_education (id,candidate_id,institution,qualification,subject,start_date,end_date,notes,sort) VALUES (?,?,?,?,?,?,?,?,?)",
    id(), user.candidateId, d.institution, d.qualification, d.subject, d.startDate, d.endDate, d.notes, Date.now() % 1e6,
  );
  await touch(user.candidateId);
  revalidatePath("/candidate", "layout");
  return { ok: true, message: "Added." };
}

export async function addExperienceAction(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireCandidate();
  const parsed = experienceSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { fieldErrors: zodErrors(parsed.error) };
  const d = parsed.data;
  await getDb().run(
    "INSERT INTO candidate_experience (id,candidate_id,kind,organisation,title,start_date,end_date,description,achievements,sort) VALUES (?,?,?,?,?,?,?,?,?,?)",
    id(), user.candidateId, d.kind, d.organisation, d.title, d.startDate, d.endDate, d.description, d.achievements, Date.now() % 1e6,
  );
  await touch(user.candidateId);
  revalidatePath("/candidate", "layout");
  return { ok: true, message: "Added." };
}

export async function addSkillAction(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireCandidate();
  const parsed = skillSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { fieldErrors: zodErrors(parsed.error) };
  await getDb().run("INSERT INTO candidate_skills (id,candidate_id,name,category) VALUES (?,?,?,?) ON CONFLICT DO NOTHING", id(), user.candidateId, parsed.data.name, parsed.data.category);
  await touch(user.candidateId);
  revalidatePath("/candidate", "layout");
  return { ok: true };
}

export async function addLanguageAction(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireCandidate();
  const parsed = languageSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { fieldErrors: zodErrors(parsed.error) };
  await getDb().run("INSERT INTO candidate_languages (id,candidate_id,language,level) VALUES (?,?,?,?)", id(), user.candidateId, parsed.data.language, parsed.data.level);
  await touch(user.candidateId);
  revalidatePath("/candidate", "layout");
  return { ok: true };
}

const REMOVABLE = {
  education: "candidate_education",
  experience: "candidate_experience",
  skill: "candidate_skills",
  language: "candidate_languages",
  strength: "candidate_strengths",
} as const;

export async function removeItemAction(form: FormData) {
  const user = await requireCandidate();
  const kind = String(form.get("kind")) as keyof typeof REMOVABLE;
  const table = REMOVABLE[kind];
  if (!table) return;
  // candidate_id in the WHERE clause guarantees users can only delete their own rows
  await getDb().run(`DELETE FROM ${table} WHERE id = ? AND candidate_id = ?`, String(form.get("id")), user.candidateId);
  await touch(user.candidateId);
  revalidatePath("/candidate", "layout");
}

/**
 * Simulated CV upload: validates type and size, stores only the file name.
 * The file itself is not stored or parsed in the prototype (see docs/INTEGRATIONS.md
 * for the private-storage + parsing architecture).
 */
export async function uploadCvAction(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireCandidate();
  const file = form.get("cv");
  if (!(file instanceof File) || file.size === 0) return { error: "Choose a file to upload." };
  if (!ALLOWED_UPLOAD_TYPES.slice(0, 2).includes(file.type)) return { error: "Please upload a PDF or Word (.docx) document." };
  if (file.size > MAX_UPLOAD_BYTES) return { error: "The file is larger than 5 MB." };
  const safeName = file.name.replace(/[^\w.\- ]+/g, "_").slice(0, 120);
  await getDb().run("UPDATE candidate_profiles SET cv_file_name = ?, updated_at = ? WHERE id = ?", safeName, now(), user.candidateId);
  revalidatePath("/candidate", "layout");
  return { ok: true, message: `${safeName} attached. Automatic CV parsing isn't connected yet, so please add your details below.` };
}

export async function finishBackgroundAction() {
  const user = await requireCandidate();
  await advance(user.candidateId, 3);
  redirect("/candidate/onboarding/working-style");
}

/* ── Step 3: working style ───────────────────────────────────────────── */

const answerSchema = z.object({
  questionId: z.string().refine((q) => ALL_QUESTIONS.some((x) => x.id === q), "Unknown question"),
  value: z.number().int().min(0).max(5).nullable(),
  special: z.enum(["depends", "unsure", "no_preference", "explore", "skipped"]).nullable(),
});

/** Autosave for a single questionnaire answer. */
export async function saveAnswerAction(input: unknown): Promise<{ ok: boolean }> {
  const user = await requireCandidate();
  const parsed = answerSchema.safeParse(input);
  if (!parsed.success) return { ok: false };
  const q = ALL_QUESTIONS.find((x) => x.id === parsed.data.questionId)!;
  if (q.type === "scale" && parsed.data.value !== null && (parsed.data.value < 1 || parsed.data.value > 5)) return { ok: false };
  if (q.type !== "scale" && parsed.data.value !== null && parsed.data.value >= q.options.length) return { ok: false };
  await getDb().run(
    `INSERT INTO questionnaire_answers (candidate_id,question_id,value,special,updated_at) VALUES (?,?,?,?,?)
     ON CONFLICT(candidate_id,question_id) DO UPDATE SET value=excluded.value, special=excluded.special, updated_at=excluded.updated_at`,
    user.candidateId, parsed.data.questionId, parsed.data.value, parsed.data.special, now(),
  );
  await recomputeCandidatePreferences(user.candidateId);
  return { ok: true };
}

export async function saveMotivationsAndGoalsAction(input: unknown): Promise<FormState> {
  const user = await requireCandidate();
  const parsed = z.object({ motivations: z.array(z.enum(MOTIVATION_KEYS)).max(3), goals: growthSchema, careerGoals: z.string().trim().max(600) }).safeParse(input);
  if (!parsed.success) return { error: "Please check your selection." };
  const db = getDb();
  await db.tx(async () => {
    await db.run("DELETE FROM candidate_motivations WHERE candidate_id = ?", user.candidateId);
    for (const [i, m] of parsed.data.motivations.entries()) await db.run("INSERT INTO candidate_motivations (candidate_id,motivation_key,rank) VALUES (?,?,?)", user.candidateId, m, i + 1);
    await db.run("DELETE FROM candidate_goals WHERE candidate_id = ?", user.candidateId);
    for (const g of new Set(parsed.data.goals)) await db.run("INSERT INTO candidate_goals (candidate_id,goal_key) VALUES (?,?)", user.candidateId, g);
    await db.run("UPDATE candidate_profiles SET career_goals = ?, updated_at = ? WHERE id = ?", parsed.data.careerGoals || null, now(), user.candidateId);
  });
  await advance(user.candidateId, 4);
  revalidatePath("/candidate", "layout");
  return { ok: true };
}

/* ── Step 4: priorities ──────────────────────────────────────────────── */

export async function savePrioritiesAction(input: unknown): Promise<FormState> {
  const user = await requireCandidate();
  const shape = Object.fromEntries(DIMENSION_KEYS.map((k) => [k, z.enum(IMPORTANCE_LEVELS).nullable()])) as Record<DimensionKey, z.ZodNullable<z.ZodEnum<{ essential: "essential"; important: "important"; flexible: "flexible"; none: "none" }>>>;
  const parsed = z
    .object({ importance: z.object(shape), extra: z.enum(IMPORTANCE_LEVELS).default("flexible") })
    .safeParse(input);
  if (!parsed.success) return { error: "Please check your answers." };
  const essentials = Object.values(parsed.data.importance).filter((v) => v === "essential").length;
  if (essentials > 4) return { error: "Choose at most four essentials. If everything is essential, nothing is." };
  const db = getDb();
  await db.tx(async () => {
    for (const k of DIMENSION_KEYS) {
      await db.run(
        `INSERT INTO preferences (owner_type,owner_id,dimension,value,importance,reason,source,updated_at) VALUES ('candidate',?,?,NULL,?,'unanswered','questionnaire',?)
         ON CONFLICT(owner_type,owner_id,dimension) DO UPDATE SET importance=excluded.importance, updated_at=excluded.updated_at`,
        user.candidateId, k, parsed.data.importance[k], now(),
      );
    }
    await db.run("UPDATE candidate_profiles SET work_arrangement_importance = ?, updated_at = ? WHERE id = ?", parsed.data.extra, now(), user.candidateId);
  });
  await advance(user.candidateId, 5);
  revalidatePath("/candidate", "layout");
  return { ok: true };
}

/* ── Step 5: interview ───────────────────────────────────────────────── */

async function profileContext(candidateId: string): Promise<ProfileContext> {
  const c = (await getFullCandidate(candidateId))!;
  const work = c.experience.find((e) => e.kind === "work" || e.kind === "internship");
  return {
    firstName: firstName(c.profile.full_name),
    headline: c.profile.headline,
    latestRole: work ? { title: work.title, organisation: work.organisation } : null,
    education: c.education[0] ? { qualification: c.education[0].qualification, subject: c.education[0].subject } : null,
    knownSkills: c.skills.map((s) => s.name),
  };
}

async function loadInterview(candidateId: string) {
  return await getDb().get<{ id: string; transcript_json: string; status: string; extraction_json: string | null }>(
    "SELECT id, transcript_json, status, extraction_json FROM interview_sessions WHERE candidate_id = ? ORDER BY created_at DESC LIMIT 1",
    candidateId,
  );
}

export async function startInterviewAction(): Promise<InterviewState> {
  const user = await requireCandidate();
  const existing = await loadInterview(user.candidateId);
  if (existing && existing.status === "active") return JSON.parse(existing.transcript_json);
  const provider = getInterviewProvider();
  const state = provider.start(await profileContext(user.candidateId));
  await getDb().run(
    "INSERT INTO interview_sessions (id,candidate_id,provider,status,transcript_json,created_at,updated_at) VALUES (?,?,?,?,?,?,?)",
    id(), user.candidateId, provider.id, "active", JSON.stringify(state), now(), now(),
  );
  return state;
}

export async function interviewRespondAction(answer: string): Promise<{ state: InterviewState; extraction?: InterviewExtraction; error?: string }> {
  const user = await requireCandidate();
  const text = String(answer ?? "").trim();
  const row = await loadInterview(user.candidateId);
  if (!row || row.status !== "active") return { state: await startInterviewAction() };
  const state = JSON.parse(row.transcript_json) as InterviewState;
  if (text.length < 2) return { state, error: "Write a short answer first. You can also skip this question." };
  if (text.length > 3000) return { state, error: "Please keep answers under 3,000 characters." };
  const provider = getInterviewProvider();
  const ctx = await profileContext(user.candidateId);
  const next = provider.respond(state, text, ctx);
  let extraction: InterviewExtraction | undefined;
  if (next.done) extraction = provider.extract(next, ctx);
  await getDb().run(
    "UPDATE interview_sessions SET transcript_json = ?, status = ?, extraction_json = ?, updated_at = ? WHERE id = ?",
    JSON.stringify(next), next.done ? "completed" : "active", extraction ? JSON.stringify(extraction) : null, now(), row.id,
  );
  return { state: next, extraction };
}

export async function restartInterviewAction() {
  const user = await requireCandidate();
  await getDb().run("DELETE FROM interview_sessions WHERE candidate_id = ?", user.candidateId);
  revalidatePath("/candidate/onboarding/interview");
}

const approveSchema = z.object({
  summary: z.string().trim().min(20, "The summary looks a little short. Add a sentence or two.").max(1200),
  skills: z.array(z.string().trim().min(1).max(80)).max(30),
  goals: growthSchema,
  strengths: z
    .array(z.object({ dimension: z.enum(DIMENSION_KEYS), direction: z.enum(["higher", "lower"]), evidence: z.string().trim().min(3).max(400) }))
    .max(10),
});

export async function approveInterviewAction(input: unknown): Promise<FormState> {
  const user = await requireCandidate();
  const parsed = approveSchema.safeParse(input);
  if (!parsed.success) return { fieldErrors: zodErrors(parsed.error) };
  const d = parsed.data;
  const db = getDb();
  await db.tx(async () => {
    await db.run("UPDATE candidate_profiles SET ai_summary = ?, ai_summary_approved_at = ?, updated_at = ? WHERE id = ?", d.summary, now(), now(), user.candidateId);
    for (const s of d.skills) await db.run("INSERT INTO candidate_skills (id,candidate_id,name,category,source) VALUES (?,?,?,?,'interview') ON CONFLICT DO NOTHING", id(), user.candidateId, s, "professional");
    for (const g of d.goals) await db.run("INSERT INTO candidate_goals (candidate_id,goal_key) VALUES (?,?) ON CONFLICT DO NOTHING", user.candidateId, g);
    await db.run("DELETE FROM candidate_strengths WHERE candidate_id = ? AND source = 'interview'", user.candidateId);
    for (const s of d.strengths) await db.run("INSERT INTO candidate_strengths (id,candidate_id,evidence,dimension,direction,source,approved) VALUES (?,?,?,?,?,'interview',1)", id(), user.candidateId, s.evidence, s.dimension, s.direction);
  });
  await advance(user.candidateId, 6);
  revalidatePath("/candidate", "layout");
  return { ok: true };
}

export async function skipInterviewAction() {
  const user = await requireCandidate();
  await advance(user.candidateId, 6);
  redirect("/candidate/onboarding/review");
}

/* ── Step 6 / profile: review, visibility, publishing ────────────────── */

export async function saveIntroAction(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireCandidate();
  const parsed = z.object({ intro: z.string().trim().max(1500), summary: z.string().trim().max(1200).optional(), careerGoals: z.string().trim().max(600).optional() }).safeParse(Object.fromEntries(form));
  if (!parsed.success) return { fieldErrors: zodErrors(parsed.error) };
  const db = getDb();
  await db.run("UPDATE candidate_profiles SET intro = ?, updated_at = ? WHERE id = ?", parsed.data.intro || null, now(), user.candidateId);
  if (parsed.data.summary !== undefined)
    await db.run("UPDATE candidate_profiles SET ai_summary = ?, ai_summary_approved_at = CASE WHEN ? = '' THEN NULL ELSE ? END WHERE id = ?", parsed.data.summary || null, parsed.data.summary, now(), user.candidateId);
  if (parsed.data.careerGoals !== undefined) await db.run("UPDATE candidate_profiles SET career_goals = ? WHERE id = ?", parsed.data.careerGoals || null, user.candidateId);
  revalidatePath("/candidate", "layout");
  return { ok: true, message: "Saved." };
}

export async function setVisibilityAction(form: FormData) {
  const user = await requireCandidate();
  const section = String(form.get("section"));
  if (!(PROFILE_SECTIONS as readonly string[]).includes(section)) return;
  const visible = form.get("visible") === "1" ? 1 : 0;
  await getDb().run(
    `INSERT INTO profile_visibility (candidate_id,section,visible) VALUES (?,?,?) ON CONFLICT(candidate_id,section) DO UPDATE SET visible=excluded.visible`,
    user.candidateId, section, visible,
  );
  await getDb().run("INSERT INTO consent_records (id,user_id,purpose,target_type,target_id,granted,details,created_at) VALUES (?,?,?,?,?,?,?,?)", id(), user.id, "profile_visibility", "section", section, visible, null, now());
  revalidatePath("/candidate", "layout");
}

export async function publishProfileAction(form: FormData) {
  const user = await requireCandidate();
  const publish = form.get("publish") === "1";
  const db = getDb();
  if (publish) {
    await db.run("UPDATE candidate_profiles SET status='published', published_at=COALESCE(published_at, ?), onboarding_step=7, updated_at=? WHERE id=?", now(), now(), user.candidateId);
    await db.run("INSERT INTO consent_records (id,user_id,purpose,granted,details,created_at) VALUES (?,?,?,?,?,?)", id(), user.id, "profile_discoverable", 1, "Visible sections discoverable by employers", now());
  } else {
    await db.run("UPDATE candidate_profiles SET status='hidden', updated_at=? WHERE id=?", now(), user.candidateId);
    await db.run("INSERT INTO consent_records (id,user_id,purpose,granted,details,created_at) VALUES (?,?,?,?,?,?)", id(), user.id, "profile_discoverable", 0, "Profile hidden from discovery", now());
  }
  revalidatePath("/candidate", "layout");
  const next = String(form.get("next") ?? "");
  if (next.startsWith("/candidate")) redirect(next);
}
