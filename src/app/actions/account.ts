"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/server/auth/session";
import { getDb, now } from "@/server/db";

const home = (role: string) => (role === "candidate" ? "/candidate" : "/employer");

/** Marks a notification as read and follows its link (only internal links are followed). */
export async function openNotificationAction(form: FormData) {
  const user = await requireUser();
  const id = String(form.get("id") ?? "");
  const db = getDb();
  const n = await db.get<{ link: string | null }>("SELECT link FROM notifications WHERE id = ? AND user_id = ?", id, user.id);
  if (!n) return;
  await db.run("UPDATE notifications SET read_at = COALESCE(read_at, ?) WHERE id = ? AND user_id = ?", now(), id, user.id);
  revalidatePath(home(user.role), "layout");
  const link = n.link && n.link.startsWith(home(user.role)) && !n.link.startsWith("//") ? n.link : null;
  if (link) redirect(link);
}

export async function markAllNotificationsReadAction() {
  const user = await requireUser();
  await getDb().run("UPDATE notifications SET read_at = ? WHERE user_id = ? AND read_at IS NULL", now(), user.id);
  revalidatePath(home(user.role), "layout");
}

/**
 * In-app notification preferences. The "channel" column on notifications is
 * where email or push delivery would plug in later; see docs/INTEGRATIONS.md.
 */
export async function saveNotificationPrefsAction(form: FormData) {
  const user = await requireUser();
  const on = (k: string) => (form.get(k) === "on" ? 1 : 0);
  await getDb().run(
    `INSERT INTO account_settings (user_id,notify_messages,notify_applications,notify_recommendations,notify_checkins,updated_at) VALUES (?,?,?,?,?,?)
     ON CONFLICT(user_id) DO UPDATE SET notify_messages=excluded.notify_messages, notify_applications=excluded.notify_applications,
       notify_recommendations=excluded.notify_recommendations, notify_checkins=excluded.notify_checkins, updated_at=excluded.updated_at`,
    user.id, on("messages"), on("applications"), on("recommendations"), on("checkins"), now(),
  );
  revalidatePath(`${home(user.role)}/settings`);
  redirect(`${home(user.role)}/settings?saved=notifications`);
}
