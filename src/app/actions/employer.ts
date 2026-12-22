"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getDb, id, now } from "@/server/db";
import { requireEmployer, type SessionUser } from "@/server/auth/session";
import { companySchema, growthSchema, jobSchema } from "@/lib/validation";
import { zodErrors, type FormState } from "@/lib/form";
import { WORKPLACE_DNA, deriveDnaValues } from "@/content/questionnaire";
import { DIMENSION_KEYS, IMPORTANCE_LEVELS, type DimensionKey } from "@/lib/matching/dimensions";
import { EMPLOYER_SETTABLE, STATUS_LABEL, type ApplicationStatus } from "@/content/sections";
import { getApplication, setStatus } from "@/server/repo/applications";
import { notify } from "@/server/repo/notifications";
import { ensureConversation, getConversation, postMessage } from "@/server/repo/messaging";

type Employer = SessionUser & { companyId: string };

async function advance(companyId: string, toStep: number) {
  await getDb().run("UPDATE companies SET onboarding_step = GREATEST(onboarding_step, ?::integer), updated_at = ? WHERE id = ?", toStep, now(), companyId);
}

function canEdit(user: Employer) {
  return user.companyRole === "owner" || user.companyRole === "admin" || user.companyRole === "recruiter";
}

async function editor(): Promise<Employer> {
  const user = await requireEmployer();
  if (!canEdit(user)) redirect("/employer?error=forbidden");
  return user;
}

/* ── Company profile ─────────────────────────────────────────────────── */

export async function saveCompanyAction(_: FormState, form: FormData): Promise<FormState> {
  const user = await editor();
  const parsed = companySchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { fieldErrors: zodErrors(parsed.error) };
  const d = parsed.data;
  await getDb().run(
    `UPDATE companies SET name=?, industry=?, location=?, size_band=?, website=?, tagline=?, description=?, mission=?, products=?, contact_email=?, brand_color=?, updated_at=? WHERE id=?`,
    d.name, d.industry, d.location, d.sizeBand, d.website, d.tagline, d.description, d.mission, d.products, d.contactEmail, d.brandColor, now(), user.companyId,
  );
  await advance(user.companyId, 2);
  revalidatePath("/employer", "layout");
  const next = String(form.get("next") ?? "");
  if (next.startsWith("/employer")) redirect(next);
  return { ok: true, message: "Company profile saved." };
}

/* ── Workplace DNA, priorities, reality ──────────────────────────────── */

const dnaAnswers = z.record(z.string(), z.number().min(0).max(1).nullable()).refine((r) => Object.keys(r).every((k) => WORKPLACE_DNA.some((q) => q.id === k)), "Unknown question");

async function storeLayer(companyId: string, layer: "valued" | "current", answers: Record<string, number | null>) {
  const db = getDb();
  const t = now();
  const values = deriveDnaValues(answers);
  const ownerType = layer === "valued" ? "company_valued" : "company_current";
  for (const q of WORKPLACE_DNA)
    await db.run(
      `INSERT INTO company_dna_answers (company_id,layer,question_id,value,updated_at) VALUES (?,?,?,?,?)
       ON CONFLICT(company_id,layer,question_id) DO UPDATE SET value=excluded.value, updated_at=excluded.updated_at`,
      companyId, layer, q.id, answers[q.id] ?? null, t,
    );
  for (const k of DIMENSION_KEYS)
    await db.run(
      `INSERT INTO preferences (owner_type,owner_id,dimension,value,importance,reason,source,updated_at) VALUES (?,?,?,?,NULL,?,'employer_reported',?)
       ON CONFLICT(owner_type,owner_id,dimension) DO UPDATE SET value=excluded.value, reason=excluded.reason, updated_at=excluded.updated_at`,
      ownerType, companyId, k, values[k] ?? null, values[k] == null ? "no_preference" : null, t,
    );
}

export async function saveDnaAction(input: unknown): Promise<FormState> {
  const user = await editor();
  const parsed = z.object({ answers: dnaAnswers, opportunities: growthSchema }).safeParse(input);
  if (!parsed.success) return { error: "Please check your answers." };
  const db = getDb();
  await db.tx(async () => {
    await storeLayer(user.companyId, "valued", parsed.data.answers);
    // first time: assume current reality equals stated values until the employer says otherwise
    const hasCurrent = await db.get("SELECT 1 FROM company_dna_answers WHERE company_id = ? AND layer = 'current'", user.companyId);
    if (!hasCurrent) await storeLayer(user.companyId, "current", parsed.data.answers);
    await db.run("DELETE FROM company_opportunities WHERE company_id = ?", user.companyId);
    for (const g of new Set(parsed.data.opportunities)) await db.run("INSERT INTO company_opportunities (company_id,growth_key) VALUES (?,?)", user.companyId, g);
  });
  await advance(user.companyId, 3);
  revalidatePath("/employer", "layout");
  return { ok: true };
}

export async function saveCompanyPrioritiesAction(input: unknown): Promise<FormState> {
  const user = await editor();
  const shape = Object.fromEntries(DIMENSION_KEYS.map((k) => [k, z.enum(IMPORTANCE_LEVELS).nullable()])) as Record<DimensionKey, z.ZodNullable<z.ZodEnum<{ essential: "essential"; important: "important"; flexible: "flexible"; none: "none" }>>>;
  const parsed = z.object({ importance: z.object(shape) }).safeParse(input);
  if (!parsed.success) return { error: "Please check your answers." };
  if (Object.values(parsed.data.importance).filter((v) => v === "essential").length > 4) return { error: "Choose at most four essentials." };
  const db = getDb();
  await db.tx(async () => {
    for (const k of DIMENSION_KEYS)
      await db.run(
        `INSERT INTO preferences (owner_type,owner_id,dimension,value,importance,reason,source,updated_at) VALUES ('company_valued',?,?,NULL,?,'no_preference','employer_reported',?)
         ON CONFLICT(owner_type,owner_id,dimension) DO UPDATE SET importance=excluded.importance, updated_at=excluded.updated_at`,
        user.companyId, k, parsed.data.importance[k], now(),
      );
  });
  await advance(user.companyId, 4);
  revalidatePath("/employer", "layout");
  return { ok: true };
}

export async function saveRealityAction(input: unknown): Promise<FormState> {
  const user = await editor();
  const parsed = z.object({ answers: dnaAnswers, note: z.string().trim().max(1000) }).safeParse(input);
  if (!parsed.success) return { error: "Please check your answers." };
  await storeLayer(user.companyId, "current", parsed.data.answers);
  await getDb().run("UPDATE companies SET reality_note = ?, updated_at = ? WHERE id = ?", parsed.data.note || null, now(), user.companyId);
  await advance(user.companyId, 5);
  revalidatePath("/employer", "layout");
  return { ok: true };
}

/* ── Team profile ────────────────────────────────────────────────────── */

const teamSchema = z.object({
  name: z.string().trim().min(1, "Name the team.").max(80),
  size: z.number().int().min(2, "Team profiles need at least 2 people, so no individual can be identified.").max(5000),
  strengths: z.string().trim().max(800),
  traits: z.record(z.enum(DIMENSION_KEYS), z.number().min(0).max(1)),
  needs: z.array(z.object({ dimension: z.enum(DIMENSION_KEYS), direction: z.enum(["higher", "lower"]), note: z.string().trim().min(10, "Describe the need in a sentence.").max(300) })).max(6),
  skillGaps: z.array(z.object({ skill: z.string().trim().min(1).max(60), note: z.string().trim().max(300) })).max(8),
});

export async function saveTeamAction(input: unknown): Promise<FormState> {
  const user = await editor();
  const parsed = teamSchema.safeParse(input);
  if (!parsed.success) return { fieldErrors: zodErrors(parsed.error), error: parsed.error.issues[0]?.message };
  const d = parsed.data;
  const db = getDb();
  await db.tx(async () => {
    let team = await db.get<{ id: string }>("SELECT id FROM team_profiles WHERE company_id = ? ORDER BY updated_at DESC LIMIT 1", user.companyId);
    if (!team) {
      team = { id: id() };
      await db.run("INSERT INTO team_profiles (id,company_id,name,size,strengths,source,updated_at) VALUES (?,?,?,?,?,'illustrative',?)", team.id, user.companyId, d.name, d.size, d.strengths, now());
    } else await db.run("UPDATE team_profiles SET name=?, size=?, strengths=?, updated_at=? WHERE id=?", d.name, d.size, d.strengths, now(), team.id);
    await db.run("DELETE FROM team_traits WHERE team_id = ?", team.id);
    for (const [k, v] of Object.entries(d.traits)) await db.run("INSERT INTO team_traits (team_id,dimension,value) VALUES (?,?,?)", team.id, k, v);
    await db.run("DELETE FROM team_needs WHERE team_id = ?", team.id);
    for (const n of d.needs) await db.run("INSERT INTO team_needs (id,team_id,kind,dimension,direction,note) VALUES (?,?,'working_style',?,?,?)", id(), team.id, n.dimension, n.direction, n.note);
    for (const s of d.skillGaps) await db.run("INSERT INTO team_needs (id,team_id,kind,skill,note) VALUES (?,?,'skill',?,?)", id(), team.id, s.skill, s.note || `Skill gap: ${s.skill}`);
    await db.run("UPDATE jobs SET team_id = ? WHERE company_id = ? AND team_id IS NULL", team.id, user.companyId);
  });
  await advance(user.companyId, 6);
  revalidatePath("/employer", "layout");
  return { ok: true };
}

/* ── Jobs ────────────────────────────────────────────────────────────── */

const jobPayload = z.object({
  jobId: z.string().min(1).max(64).optional(),
  fields: z.record(z.string(), z.unknown()),
  requirements: z.array(z.object({ kind: z.enum(["skill", "qualification", "language"]), name: z.string().trim().min(1).max(80), required: z.boolean() })).max(20),
  overrides: z.partialRecord(z.enum(DIMENSION_KEYS), z.object({ value: z.number().min(0).max(1), importance: z.enum(IMPORTANCE_LEVELS) })),
  opportunities: growthSchema,
});

export async function saveJobAction(input: unknown): Promise<FormState & { jobId?: string }> {
  const user = await editor();
  const payload = jobPayload.safeParse(input);
  if (!payload.success) return { error: "Please check the requirements and working preferences." };
  const parsed = jobSchema.safeParse(payload.data.fields);
  if (!parsed.success) return { fieldErrors: zodErrors(parsed.error) };
  const d = parsed.data;
  const db = getDb();
  const t = now();
  let jobId = payload.data.jobId;
  if (jobId && !await db.get("SELECT 1 FROM jobs WHERE id = ? AND company_id = ?", jobId, user.companyId)) return { error: "Job not found." };
  const team = await db.get<{ id: string }>("SELECT id FROM team_profiles WHERE company_id = ? ORDER BY updated_at DESC LIMIT 1", user.companyId);
  await db.tx(async () => {
    if (!jobId) {
      jobId = id();
      await db.run(
        `INSERT INTO jobs (id,company_id,title,summary,description,responsibilities,experience_level,employment_type,location,work_arrangement,salary_min,salary_max,salary_currency,salary_period,deadline,status,team_id,created_at,updated_at)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,'EUR',?,?,?,?,?,?)`,
        jobId, user.companyId, d.title, d.summary, d.description, d.responsibilities, d.experienceLevel, d.employmentType, d.location, d.workArrangement, d.salaryMin ?? null, d.salaryMax ?? null, d.salaryPeriod, d.deadline, d.status, team?.id ?? null, t, t,
      );
    } else {
      await db.run(
        `UPDATE jobs SET title=?, summary=?, description=?, responsibilities=?, experience_level=?, employment_type=?, location=?, work_arrangement=?, salary_min=?, salary_max=?, salary_period=?, deadline=?, status=?, updated_at=? WHERE id=?`,
        d.title, d.summary, d.description, d.responsibilities, d.experienceLevel, d.employmentType, d.location, d.workArrangement, d.salaryMin ?? null, d.salaryMax ?? null, d.salaryPeriod, d.deadline, d.status, t, jobId,
      );
    }
    await db.run("DELETE FROM job_requirements WHERE job_id = ?", jobId);
    for (const r of payload.data.requirements) await db.run("INSERT INTO job_requirements (id,job_id,kind,name,required) VALUES (?,?,?,?,?)", id(), jobId, r.kind, r.name, r.required ? 1 : 0);
    await db.run("DELETE FROM preferences WHERE owner_type = 'job' AND owner_id = ?", jobId);
    for (const [k, o] of Object.entries(payload.data.overrides))
      await db.run("INSERT INTO preferences (owner_type,owner_id,dimension,value,importance,source,updated_at) VALUES ('job',?,?,?,?,'employer_reported',?)", jobId, k, o.value, o.importance, t);
    await db.run("DELETE FROM job_opportunities WHERE job_id = ?", jobId);
    for (const g of new Set(payload.data.opportunities)) await db.run("INSERT INTO job_opportunities (job_id,growth_key) VALUES (?,?)", jobId, g);
    await db.run("UPDATE companies SET status = 'published', onboarding_step = GREATEST(onboarding_step, 7), updated_at = ? WHERE id = ?", t, user.companyId);
  });
  revalidatePath("/employer", "layout");
  return { ok: true, jobId };
}

export async function setJobStatusAction(form: FormData) {
  const user = await editor();
  const status = z.enum(["open", "closed", "draft"]).parse(form.get("status"));
  await getDb().run("UPDATE jobs SET status = ?, updated_at = ? WHERE id = ? AND company_id = ?", status, now(), String(form.get("jobId")), user.companyId);
  revalidatePath("/employer", "layout");
}

export async function publishCompanyAction() {
  const user = await editor();
  await getDb().run("UPDATE companies SET status = 'published', updated_at = ? WHERE id = ?", now(), user.companyId);
  revalidatePath("/employer", "layout");
}

/* ── Applications ────────────────────────────────────────────────────── */

export async function setApplicationStatusAction(form: FormData) {
  const user = await editor();
  const appId = String(form.get("applicationId"));
  const status = String(form.get("status")) as ApplicationStatus;
  if (!EMPLOYER_SETTABLE.includes(status)) return;
  const app = await getApplication(appId);
  if (!app || app.company_id !== user.companyId || app.status === "withdrawn" || app.status === "accepted") return;
  await setStatus(appId, status, user.id, String(form.get("note") ?? "") || undefined);
  const candUser = await getDb().get<{ user_id: string }>("SELECT user_id FROM candidate_profiles WHERE id = ?", app.candidate_id);
  if (candUser)
    await notify(
      candUser.user_id,
      status === "viewed" ? "application_viewed" : "status_changed",
      status === "viewed" ? `${app.company_name} viewed your application` : `Update on your application to ${app.company_name}`,
      `${app.job_title}: ${STATUS_LABEL[status]}`,
      "/candidate/applications",
    );
  revalidatePath("/employer", "layout");
}

export async function toggleSavedCandidateAction(form: FormData) {
  const user = await requireEmployer();
  const cid = String(form.get("candidateId"));
  const db = getDb();
  if (await db.get("SELECT 1 FROM saved_candidates WHERE company_id = ? AND candidate_id = ?", user.companyId, cid))
    await db.run("DELETE FROM saved_candidates WHERE company_id = ? AND candidate_id = ?", user.companyId, cid);
  else if (await db.get("SELECT 1 FROM candidate_profiles WHERE id = ? AND status = 'published'", cid))
    await db.run("INSERT INTO saved_candidates (company_id,candidate_id,saved_by,created_at) VALUES (?,?,?,?)", user.companyId, cid, user.id, now());
  revalidatePath("/employer", "layout");
}

/* ── Conversations & interviews ──────────────────────────────────────── */

export async function startConversationAction(form: FormData) {
  const user = await editor();
  const candidateId = String(form.get("candidateId"));
  const applicationId = String(form.get("applicationId") ?? "") || null;
  const jobId = String(form.get("jobId") ?? "") || null;
  const db = getDb();
  // Employers may contact candidates who applied to them, or published candidates who are open to discovery.
  const app = applicationId ? await getApplication(applicationId) : undefined;
  if (applicationId && (!app || app.company_id !== user.companyId)) return;
  if (!app && !await db.get("SELECT 1 FROM candidate_profiles WHERE id = ? AND status = 'published' AND employment_status = 'seeking'", candidateId)) return;
  const convId = await ensureConversation(user.companyId, candidateId, app?.id ?? null, app?.job_id ?? jobId);
  const conv = await getConversation(user, convId);
  const intro = String(form.get("message") ?? "").trim();
  if (conv && intro) await postMessage(user, conv, intro.slice(0, 4000));
  redirect(`/employer/messages/${convId}`);
}

const inviteSchema = z.object({
  conversationId: z.string().uuid(),
  title: z.string().trim().min(3, "Add a title.").max(120),
  when: z.string().min(10, "Choose a date and time."),
  durationMin: z.coerce.number().int().min(15).max(480),
  location: z.string().trim().min(2, "Where will it take place?").max(200),
});

export async function inviteInterviewAction(_: FormState, form: FormData): Promise<FormState> {
  const user = await editor();
  const parsed = inviteSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { fieldErrors: zodErrors(parsed.error) };
  const when = new Date(parsed.data.when);
  if (Number.isNaN(when.getTime()) || when.getTime() < Date.now()) return { fieldErrors: { when: "Choose a time in the future." } };
  const conv = await getConversation(user, parsed.data.conversationId);
  if (!conv) return { error: "Conversation not found." };
  await postMessage(user, conv, "Interview invitation", "interview_invite", {
    title: parsed.data.title,
    when: when.toISOString(),
    durationMin: parsed.data.durationMin,
    location: parsed.data.location,
    status: "pending",
  });
  if (conv.application_id) {
    const app = await getApplication(conv.application_id);
    if (app && ["submitted", "viewed", "in_review"].includes(app.status)) await setStatus(app.id, "interview_requested", user.id);
  }
  revalidatePath(`/employer/messages/${conv.id}`);
  return { ok: true, message: "Invitation sent." };
}

/* ── Company content ─────────────────────────────────────────────────── */

const postSchema = z.object({
  kind: z.enum(["culture", "tour", "employee", "behind_scenes", "job", "project", "event", "achievement"]),
  title: z.string().trim().min(3, "Add a title.").max(120),
  body: z.string().trim().min(10, "Write a few sentences.").max(1500),
  mediaStyle: z.enum(["grid", "wave", "blueprint", "quote", "stat", "event", "flow", "doc", "field", "job"]),
  caption: z.string().trim().max(80).optional(),
});

export async function createPostAction(_: FormState, form: FormData): Promise<FormState> {
  const user = await editor();
  const parsed = postSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { fieldErrors: zodErrors(parsed.error) };
  const d = parsed.data;
  await getDb().run(
    "INSERT INTO company_posts (id,company_id,kind,title,body,media_style,media_caption,is_video,created_at) VALUES (?,?,?,?,?,?,?,0,?)",
    id(), user.companyId, d.kind, d.title, d.body, d.mediaStyle, d.caption || null, now(),
  );
  revalidatePath("/employer", "layout");
  return { ok: true, message: "Published to your company profile and the discovery feed." };
}

export async function deletePostAction(form: FormData) {
  const user = await editor();
  await getDb().run("DELETE FROM company_posts WHERE id = ? AND company_id = ?", String(form.get("postId")), user.companyId);
  revalidatePath("/employer", "layout");
}

export async function saveRetentionAction(form: FormData) {
  const user = await editor();
  const months = z.coerce.number().int().min(1).max(24).safeParse(form.get("months"));
  if (!months.success) return;
  await getDb().run("UPDATE companies SET retention_months = ?, updated_at = ? WHERE id = ?", months.data, now(), user.companyId);
  revalidatePath("/employer/settings");
}
