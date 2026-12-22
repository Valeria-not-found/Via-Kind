import "server-only";
import { getDb, id, now } from "../db";
import { notify } from "./notifications";
import { PROFILE_SECTIONS, type ApplicationStatus, type ProfileSection } from "@/content/sections";

export interface ApplicationRow {
  id: string;
  job_id: string;
  candidate_id: string;
  status: ApplicationStatus;
  cover_note: string | null;
  consent_at: string;
  created_at: string;
  updated_at: string;
  job_title: string;
  company_id: string;
  company_name: string;
  company_slug: string;
  brand_color: string;
  candidate_name: string;
  candidate_headline: string | null;
  conversation_id: string | null;
}

const BASE = `SELECT a.*, j.title AS job_title, c.id AS company_id, c.name AS company_name, c.slug AS company_slug, c.brand_color,
                     u.full_name AS candidate_name, p.headline AS candidate_headline,
                     (SELECT id FROM conversations cv WHERE cv.application_id = a.id LIMIT 1) AS conversation_id
                FROM applications a JOIN jobs j ON j.id = a.job_id JOIN companies c ON c.id = j.company_id
                JOIN candidate_profiles p ON p.id = a.candidate_id JOIN users u ON u.id = p.user_id`;

export async function listApplicationsForCandidate(candidateId: string): Promise<ApplicationRow[]> {
  return await getDb().all<ApplicationRow>(`${BASE} WHERE a.candidate_id = ? ORDER BY a.updated_at DESC`, candidateId);
}

export async function listApplicationsForCompany(companyId: string, jobId?: string): Promise<ApplicationRow[]> {
  return await getDb().all<ApplicationRow>(
    `${BASE} WHERE c.id = ? ${jobId ? "AND j.id = ?" : ""} AND u.deleted_at IS NULL ORDER BY a.updated_at DESC`,
    companyId,
    ...(jobId ? [jobId] : []),
  );
}

export async function getApplication(appId: string): Promise<ApplicationRow | undefined> {
  return await getDb().get<ApplicationRow>(`${BASE} WHERE a.id = ?`, appId);
}

export async function getSharedSections(appId: string): Promise<ProfileSection[]> {
  return (await getDb().all<{ section: ProfileSection }>("SELECT section FROM application_shared_sections WHERE application_id = ?", appId)).map((r) => r.section);
}

export async function getStatusHistory(appId: string) {
  return await getDb().all<{ status: ApplicationStatus; created_at: string; note: string | null }>(
    "SELECT status, created_at, note FROM application_status_history WHERE application_id = ? ORDER BY created_at",
    appId,
  );
}

export async function setStatus(appId: string, status: ApplicationStatus, changedBy: string, note?: string) {
  const db = getDb();
  const t = now();
  await db.tx(async () => {
    await db.run("UPDATE applications SET status = ?, updated_at = ? WHERE id = ?", status, t, appId);
    await db.run("INSERT INTO application_status_history (id,application_id,status,changed_by,note,created_at) VALUES (?,?,?,?,?,?)", id(), appId, status, changedBy, note ?? null, t);
  });
}

/** Sections an employer may see for a candidate: the union of what was shared on active applications to that company. */
export async function sectionsSharedWithCompany(candidateId: string, companyId: string): Promise<Set<ProfileSection>> {
  const rows = await getDb().all<{ section: ProfileSection }>(
    `SELECT DISTINCT s.section FROM application_shared_sections s JOIN applications a ON a.id = s.application_id JOIN jobs j ON j.id = a.job_id
      WHERE a.candidate_id = ? AND j.company_id = ? AND a.status != 'withdrawn'`,
    candidateId,
    companyId,
  );
  return new Set(rows.map((r) => r.section));
}

/** Marks an application as viewed the first time someone at the employer opens it. */
export async function markViewed(appId: string, companyId: string, userId: string) {
  const app = await getApplication(appId);
  if (app && app.company_id === companyId && app.status === "submitted") {
    await setStatus(appId, "viewed", userId);
    const candUser = await getDb().get<{ user_id: string }>("SELECT user_id FROM candidate_profiles WHERE id = ?", app.candidate_id);
    if (candUser) await notify(candUser.user_id, "application_viewed", `${app.company_name} viewed your application`, app.job_title, "/candidate/applications");
  }
}

/** Records that an employer user accessed a candidate's data (shown to the candidate on their privacy page). */
export async function logAccess(actorUserId: string, companyId: string, candidateId: string, action: string) {
  const db = getDb();
  const recent = await db.get("SELECT 1 FROM data_access_log WHERE actor_user_id = ? AND candidate_id = ? AND action = ? AND created_at > ?", actorUserId, candidateId, action, new Date(Date.now() - 36e5).toISOString());
  if (!recent) await db.run("INSERT INTO data_access_log (id,actor_user_id,company_id,candidate_id,action,created_at) VALUES (?,?,?,?,?,?)", id(), actorUserId, companyId, candidateId, action, now());
}

/**
 * What an employer may see of a candidate. Applicants: the sections they chose to
 * share. Discoverable candidates: their publicly visible sections. Anyone else: nothing.
 */
export async function employerAccess(companyId: string, candidateId: string): Promise<{ allowed: Set<ProfileSection>; applicant: boolean; discoverable: boolean } | null> {
  const db = getDb();
  const p = await db.get<{ status: string; employment_status: string; deleted_at: string | null }>(
    "SELECT p.status, p.employment_status, u.deleted_at FROM candidate_profiles p JOIN users u ON u.id = p.user_id WHERE p.id = ?",
    candidateId,
  );
  if (!p || p.deleted_at) return null;
  const shared = await sectionsSharedWithCompany(candidateId, companyId);
  const applicant = shared.size > 0;
  const discoverable = p.status === "published" && p.employment_status === "seeking";
  if (!applicant && !discoverable) return null;
  const allowed = new Set(shared);
  if (discoverable) {
    const vis = await db.all<{ section: ProfileSection; visible: number }>("SELECT section, visible FROM profile_visibility WHERE candidate_id = ?", candidateId);
    const hidden = new Set(vis.filter((v) => !v.visible).map((v) => v.section));
    for (const s of PROFILE_SECTIONS) if (s !== "contact" && !hidden.has(s)) allowed.add(s);
    if (vis.some((v) => v.section === "contact" && v.visible)) allowed.add("contact");
  }
  return { allowed, applicant, discoverable };
}
