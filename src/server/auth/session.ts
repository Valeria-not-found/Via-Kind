import "server-only";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { getDb, id, now } from "../db";
import { randomToken, sha256 } from "./password";

export const SESSION_COOKIE = "kv_session";
const SESSION_DAYS = 14;

export type Role = "candidate" | "employer";

export interface SessionUser {
  id: string;
  email: string;
  role: Role;
  fullName: string;
  emailVerified: boolean;
  isDemo: boolean;
  candidateId: string | null;
  companyId: string | null;
  companyRole: string | null;
}

export async function createSession(userId: string): Promise<void> {
  const token = randomToken();
  const expires = new Date(Date.now() + SESSION_DAYS * 864e5);
  const ua = (await headers()).get("user-agent")?.slice(0, 200) ?? null;
  await getDb().run(
    "INSERT INTO sessions (id, user_id, created_at, expires_at, user_agent) VALUES (?,?,?,?,?)",
    sha256(token),
    userId,
    now(),
    expires.toISOString(),
    ua,
  );
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production" && process.env.KINDVA_INSECURE_COOKIES !== "1",
    path: "/",
    expires,
  });
}

export async function destroySession(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await getDb().run("DELETE FROM sessions WHERE id = ?", sha256(token));
  jar.delete(SESSION_COOKIE);
}

/** Resolves the current user from the session cookie. Cached per request. */
export const getCurrentUser = cache(async (): Promise<SessionUser | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const db = getDb();
  const row = await db.get<{
    id: string;
    email: string;
    role: Role;
    full_name: string;
    email_verified_at: string | null;
    is_demo: number;
    expires_at: string;
  }>(
    `SELECT u.id, u.email, u.role, u.full_name, u.email_verified_at, u.is_demo, s.expires_at
       FROM sessions s JOIN users u ON u.id = s.user_id
      WHERE s.id = ? AND u.deleted_at IS NULL`,
    sha256(token),
  );
  if (!row || new Date(row.expires_at) < new Date()) return null;

  const cand = row.role === "candidate" ? await db.get<{ id: string }>("SELECT id FROM candidate_profiles WHERE user_id = ?", row.id) : undefined;
  const member =
    row.role === "employer"
      ? await db.get<{ company_id: string; role: string }>("SELECT company_id, role FROM company_members WHERE user_id = ? ORDER BY created_at LIMIT 1", row.id)
      : undefined;

  return {
    id: row.id,
    email: row.email,
    role: row.role,
    fullName: row.full_name,
    emailVerified: !!row.email_verified_at,
    isDemo: !!row.is_demo,
    candidateId: cand?.id ?? null,
    companyId: member?.company_id ?? null,
    companyRole: member?.role ?? null,
  };
});

/** Server-side role guard. Never rely on client-side checks alone. */
export async function requireUser(role?: Role): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (role && user.role !== role) redirect(user.role === "candidate" ? "/candidate" : "/employer");
  return user;
}

export async function requireCandidate(): Promise<SessionUser & { candidateId: string }> {
  const u = await requireUser("candidate");
  if (!u.candidateId) redirect("/login");
  return u as SessionUser & { candidateId: string };
}

export async function requireEmployer(): Promise<SessionUser & { companyId: string }> {
  const u = await requireUser("employer");
  if (!u.companyId) redirect("/login");
  return u as SessionUser & { companyId: string };
}

/** Issues a single-use token and records a simulated email in the outbox. */
export async function issueToken(userId: string, kind: "verify_email" | "reset_password"): Promise<string> {
  const token = randomToken();
  const hours = kind === "verify_email" ? 48 : 1;
  await getDb().run(
    "INSERT INTO auth_tokens (id, user_id, kind, token_hash, expires_at, created_at) VALUES (?,?,?,?,?,?)",
    id(),
    userId,
    kind,
    sha256(token),
    new Date(Date.now() + hours * 36e5).toISOString(),
    now(),
  );
  return token;
}

export async function consumeToken(token: string, kind: "verify_email" | "reset_password"): Promise<string | null> {
  const db = getDb();
  const row = await db.get<{ id: string; user_id: string; expires_at: string; used_at: string | null }>(
    "SELECT id, user_id, expires_at, used_at FROM auth_tokens WHERE token_hash = ? AND kind = ?",
    sha256(token),
    kind,
  );
  if (!row || row.used_at || new Date(row.expires_at) < new Date()) return null;
  await db.run("UPDATE auth_tokens SET used_at = ? WHERE id = ?", now(), row.id);
  return row.user_id;
}

export async function sendSimulatedEmail(to: string, subject: string, body: string, link?: string) {
  await getDb().run(
    "INSERT INTO outbox_emails (id, to_email, subject, body, link, created_at) VALUES (?,?,?,?,?,?)",
    id(),
    to,
    subject,
    body,
    link ?? null,
    now(),
  );
}

/* Simple in-memory rate limiter for auth endpoints (per process). */
const attempts = new Map<string, { n: number; reset: number }>();
export function rateLimit(key: string, max = 8, windowMs = 10 * 60_000): boolean {
  const t = Date.now();
  const a = attempts.get(key);
  if (!a || a.reset < t) {
    attempts.set(key, { n: 1, reset: t + windowMs });
    return true;
  }
  a.n++;
  return a.n <= max;
}
