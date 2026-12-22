import "server-only";
import { getDb, id, now } from "../db";

export type NotificationType =
  | "recommendation"
  | "application_submitted"
  | "application_viewed"
  | "status_changed"
  | "new_message"
  | "interview_invite"
  | "interview_response"
  | "checkin"
  | "new_application"
  | "withdrawal";

const PREF_COLUMN: Partial<Record<NotificationType, string>> = {
  new_message: "notify_messages",
  recommendation: "notify_recommendations",
  checkin: "notify_checkins",
  application_submitted: "notify_applications",
  application_viewed: "notify_applications",
  status_changed: "notify_applications",
  new_application: "notify_applications",
  withdrawal: "notify_applications",
};

export interface NotificationRow { id: string; type: NotificationType; title: string; body: string | null; link: string | null; read_at: string | null; created_at: string }

/**
 * Creates an in-app notification, respecting the user's preferences.
 * `channel` is stored so email/push delivery can be added later by a worker
 * that reads undelivered rows (see docs/INTEGRATIONS.md).
 */
export async function notify(userId: string, type: NotificationType, title: string, body: string | null, link: string | null) {
  const db = getDb();
  const col = PREF_COLUMN[type];
  if (col) {
    const pref = await db.get<Record<string, number>>(`SELECT ${col} AS v FROM account_settings WHERE user_id = ?`, userId);
    if (pref && pref.v === 0) return;
  }
  await db.run("INSERT INTO notifications (id,user_id,type,title,body,link,created_at) VALUES (?,?,?,?,?,?,?)", id(), userId, type, title, body, link, now());
}

export async function listNotifications(userId: string, limit = 50): Promise<NotificationRow[]> {
  return await getDb().all<NotificationRow>("SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT ?", userId, limit);
}

export async function unreadNotificationCount(userId: string): Promise<number> {
  return (await getDb().get<{ n: number }>("SELECT COUNT(*) AS n FROM notifications WHERE user_id = ? AND read_at IS NULL", userId))?.n ?? 0;
}
