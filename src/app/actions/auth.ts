"use server";

import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { getDb, id, now } from "@/server/db";
import { hashPassword, verifyPassword } from "@/server/auth/password";
import {
  consumeToken,
  createSession,
  destroySession,
  getCurrentUser,
  issueToken,
  rateLimit,
  sendSimulatedEmail,
} from "@/server/auth/session";
import { emailSchema, loginSchema, passwordSchema, registerSchema } from "@/lib/validation";
import { zodErrors, type FormState } from "@/lib/form";
import { m } from "@/lib/i18n";
import { DEMO_PASSWORD } from "@/server/db/seed";

async function clientKey(prefix: string) {
  const h = await headers();
  return `${prefix}:${h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local"}`;
}

function slugify(s: string) {
  return s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "company";
}

export async function registerAction(_: FormState, form: FormData): Promise<FormState> {
  if (!rateLimit(await clientKey("register"), 10)) return { error: m.auth.rateLimited };
  const parsed = registerSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { fieldErrors: zodErrors(parsed.error) };
  const d = parsed.data;
  const db = getDb();
  if (await db.get("SELECT 1 FROM users WHERE email = ?", d.email)) return { fieldErrors: { email: m.auth.emailTaken } };

  const userId = id();
  const t = now();
  await db.tx(async () => {
    await db.run("INSERT INTO users (id,email,password_hash,role,full_name,created_at) VALUES (?,?,?,?,?,?)", userId, d.email, hashPassword(d.password), d.role, d.fullName, t);
    await db.run("INSERT INTO account_settings (user_id, updated_at) VALUES (?,?)", userId, t);
    await db.run("INSERT INTO consent_records (id,user_id,purpose,granted,details,created_at) VALUES (?,?,?,?,?,?)", id(), userId, "account_terms", 1, "Store profile information to provide the service", t);
    if (d.role === "candidate") {
      await db.run("INSERT INTO candidate_profiles (id,user_id,contact_email,created_at,updated_at) VALUES (?,?,?,?,?)", id(), userId, d.email, t, t);
    } else {
      const companyId = id();
      let slug = slugify(d.companyName!);
      if (await db.get("SELECT 1 FROM companies WHERE slug = ?", slug)) slug = `${slug}-${companyId.slice(0, 6)}`;
      await db.run("INSERT INTO companies (id,name,slug,contact_email,created_at,updated_at) VALUES (?,?,?,?,?,?)", companyId, d.companyName, slug, d.email, t, t);
      await db.run("INSERT INTO company_members (company_id,user_id,role,created_at) VALUES (?,?,?,?)", companyId, userId, "owner", t);
    }
  });

  const token = await issueToken(userId, "verify_email");
  await sendSimulatedEmail(d.email, "Verify your KINDVA email address", `Hi ${d.fullName}, please confirm your email address.`, `/verify-email?token=${token}`);
  await createSession(userId);
  redirect(d.role === "candidate" ? "/candidate/onboarding/basics" : "/employer/onboarding/company");
}

export async function loginAction(_: FormState, form: FormData): Promise<FormState> {
  const parsed = loginSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { fieldErrors: zodErrors(parsed.error) };
  if (!rateLimit(await clientKey(`login:${parsed.data.email}`), 8)) return { error: m.auth.rateLimited };
  const user = await getDb().get<{ id: string; password_hash: string; role: string }>(
    "SELECT id, password_hash, role FROM users WHERE email = ? AND deleted_at IS NULL",
    parsed.data.email,
  );
  // Always run a hash comparison to keep timing similar for unknown emails.
  const ok = user ? verifyPassword(parsed.data.password, user.password_hash) : (verifyPassword(parsed.data.password, "scrypt$AAAA$AAAA"), false);
  if (!user || !ok) return { error: m.auth.invalid };
  await createSession(user.id);
  const next = String(form.get("next") ?? "");
  redirect(/^\/(?![\/\\])/.test(next) ? next : user.role === "candidate" ? "/candidate" : "/employer");
}

export async function demoLoginAction(form: FormData) {
  const email = String(form.get("email") ?? "");
  const user = await getDb().get<{ id: string; role: string }>("SELECT id, role FROM users WHERE email = ? AND is_demo = 1 AND deleted_at IS NULL", email);
  if (!user) redirect("/login?error=demo");
  await createSession(user.id);
  redirect(user.role === "candidate" ? "/candidate" : "/employer");
}

export async function logoutAction() {
  await destroySession();
  redirect("/");
}

export async function forgotPasswordAction(_: FormState, form: FormData): Promise<FormState> {
  const parsed = emailSchema.safeParse(form.get("email"));
  if (!parsed.success) return { fieldErrors: { email: parsed.error.issues[0].message } };
  if (!rateLimit(await clientKey("forgot"), 5)) return { error: m.auth.rateLimited };
  const user = await getDb().get<{ id: string; full_name: string }>("SELECT id, full_name FROM users WHERE email = ? AND deleted_at IS NULL", parsed.data);
  if (user) {
    const token = await issueToken(user.id, "reset_password");
    await sendSimulatedEmail(parsed.data, "Reset your KINDVA password", `Hi ${user.full_name}, use this link within one hour to choose a new password.`, `/reset-password?token=${token}`);
  }
  // Same response whether or not the account exists (no account enumeration).
  return { ok: true, message: m.auth.forgotSent };
}

export async function resetPasswordAction(_: FormState, form: FormData): Promise<FormState> {
  const pw = passwordSchema.safeParse(form.get("password"));
  if (!pw.success) return { fieldErrors: { password: pw.error.issues[0].message } };
  const userId = await consumeToken(String(form.get("token") ?? ""), "reset_password");
  if (!userId) return { error: "This reset link is invalid or has expired. Please request a new one." };
  const db = getDb();
  await db.run("UPDATE users SET password_hash = ? WHERE id = ?", hashPassword(pw.data), userId);
  await db.run("DELETE FROM sessions WHERE user_id = ?", userId); // sign out everywhere
  return { ok: true, message: m.auth.resetDone };
}

export async function resendVerificationAction() {
  const user = await getCurrentUser();
  if (!user || user.emailVerified) return;
  const token = await issueToken(user.id, "verify_email");
  await sendSimulatedEmail(user.email, "Verify your KINDVA email address", "Please confirm your email address.", `/verify-email?token=${token}`);
  redirect("/dev/outbox");
}

export async function changePasswordAction(_: FormState, form: FormData): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.isDemo) return { error: `Demo account passwords can't be changed (the demo password is “${DEMO_PASSWORD}”).` };
  const row = (await getDb().get<{ password_hash: string }>("SELECT password_hash FROM users WHERE id = ?", user.id))!;
  if (!verifyPassword(String(form.get("current") ?? ""), row.password_hash)) return { fieldErrors: { current: "Your current password is incorrect." } };
  const pw = passwordSchema.safeParse(form.get("password"));
  if (!pw.success) return { fieldErrors: { password: pw.error.issues[0].message } };
  await getDb().run("UPDATE users SET password_hash = ? WHERE id = ?", hashPassword(pw.data), user.id);
  return { ok: true, message: "Password updated." };
}

export async function signOutEverywhereAction() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  await getDb().run("DELETE FROM sessions WHERE user_id = ?", user.id);
  await destroySession();
  redirect("/login");
}
