import "server-only";
import { getDb, id, now } from "../db";
import type { SessionUser } from "../auth/session";
import { notify } from "./notifications";

export interface ConversationListItem {
  id: string;
  company_id: string;
  company_name: string;
  brand_color: string;
  candidate_id: string;
  candidate_name: string;
  job_title: string | null;
  application_id: string | null;
  application_status: string | null;
  last_message_at: string;
  last_body: string | null;
  last_kind: string | null;
  last_sender: string | null;
  unread: number;
}

export interface MessageRow {
  id: string;
  sender_user_id: string | null;
  sender_name: string | null;
  kind: "text" | "interview_invite" | "interview_response" | "system";
  body: string;
  meta_json: string | null;
  created_at: string;
  attachment_name: string | null;
  attachment_size: number | null;
}

/** Scope clause so users only ever see conversations they belong to. */
function scope(user: SessionUser): [string, string] {
  if (user.role === "candidate") return ["c.candidate_id = ?", user.candidateId ?? "-"];
  return ["c.company_id = ?", user.companyId ?? "-"];
}

export async function listConversations(user: SessionUser): Promise<ConversationListItem[]> {
  const [where, param] = scope(user);
  return await getDb().all<ConversationListItem>(
    `SELECT c.id, c.company_id, co.name AS company_name, co.brand_color, c.candidate_id, u.full_name AS candidate_name,
            j.title AS job_title, c.application_id, a.status AS application_status, c.last_message_at,
            (SELECT body FROM messages m WHERE m.conversation_id = c.id ORDER BY created_at DESC LIMIT 1) AS last_body,
            (SELECT kind FROM messages m WHERE m.conversation_id = c.id ORDER BY created_at DESC LIMIT 1) AS last_kind,
            (SELECT sender_user_id FROM messages m WHERE m.conversation_id = c.id ORDER BY created_at DESC LIMIT 1) AS last_sender,
            (SELECT COUNT(*) FROM messages m WHERE m.conversation_id = c.id AND (m.sender_user_id IS NULL OR m.sender_user_id != ?)
               AND m.created_at > COALESCE((SELECT last_read_at FROM conversation_participants p WHERE p.conversation_id = c.id AND p.user_id = ?), '')) AS unread
       FROM conversations c
       JOIN companies co ON co.id = c.company_id
       JOIN candidate_profiles cp ON cp.id = c.candidate_id
       JOIN users u ON u.id = cp.user_id
       LEFT JOIN jobs j ON j.id = c.job_id
       LEFT JOIN applications a ON a.id = c.application_id
      WHERE ${where}
      ORDER BY c.last_message_at DESC`,
    user.id,
    user.id,
    param,
  );
}

export async function unreadMessageCount(user: SessionUser): Promise<number> {
  return (await listConversations(user)).reduce((s, c) => s + (c.unread > 0 ? 1 : 0), 0);
}

export async function getConversation(user: SessionUser, conversationId: string): Promise<ConversationListItem | null> {
  return (await listConversations(user)).find((c) => c.id === conversationId) ?? null;
}

export async function listMessages(conversationId: string): Promise<MessageRow[]> {
  return await getDb().all<MessageRow>(
    `SELECT m.id, m.sender_user_id, u.full_name AS sender_name, m.kind, m.body, m.meta_json, m.created_at,
            a.file_name AS attachment_name, a.size_bytes AS attachment_size
       FROM messages m LEFT JOIN users u ON u.id = m.sender_user_id
       LEFT JOIN message_attachments a ON a.message_id = m.id
      WHERE m.conversation_id = ? ORDER BY m.created_at ASC`,
    conversationId,
  );
}

export async function markConversationRead(conversationId: string, userId: string) {
  const db = getDb();
  const t = now();
  const r = await db.run("UPDATE conversation_participants SET last_read_at = ? WHERE conversation_id = ? AND user_id = ?", t, conversationId, userId);
  if (r.changes === 0) await db.run("INSERT INTO conversation_participants (conversation_id,user_id,last_read_at) VALUES (?,?,?) ON CONFLICT DO NOTHING", conversationId, userId, t);
}

/** Returns the user ids on the *other* side of a conversation. */
export async function counterpartUserIds(conv: { company_id: string; candidate_id: string }, sender: SessionUser): Promise<string[]> {
  const db = getDb();
  if (sender.role === "candidate") return (await db.all<{ user_id: string }>("SELECT user_id FROM company_members WHERE company_id = ?", conv.company_id)).map((r) => r.user_id);
  const u = await db.get<{ user_id: string }>("SELECT user_id FROM candidate_profiles WHERE id = ?", conv.candidate_id);
  return u ? [u.user_id] : [];
}

export async function postMessage(
  user: SessionUser,
  conv: ConversationListItem,
  body: string,
  kind: MessageRow["kind"] = "text",
  meta?: object,
  attachment?: { name: string; type: string; size: number },
) {
  const db = getDb();
  const t = now();
  const mid = id();
  await db.tx(async () => {
    await db.run("INSERT INTO messages (id,conversation_id,sender_user_id,kind,body,meta_json,created_at) VALUES (?,?,?,?,?,?,?)", mid, conv.id, user.id, kind, body, meta ? JSON.stringify(meta) : null, t);
    if (attachment) await db.run("INSERT INTO message_attachments (id,message_id,file_name,mime_type,size_bytes) VALUES (?,?,?,?,?)", id(), mid, attachment.name, attachment.type, attachment.size);
    await db.run("UPDATE conversations SET last_message_at = ? WHERE id = ?", t, conv.id);
    await markConversationRead(conv.id, user.id);
  });
  const fromName = user.role === "candidate" ? user.fullName : conv.company_name;
  for (const uid of await counterpartUserIds(conv, user)) {
    const isEmployer = user.role === "candidate";
    await notify(
      uid,
      kind === "interview_invite" ? "interview_invite" : kind === "interview_response" ? "interview_response" : "new_message",
      kind === "interview_invite" ? `Interview invitation from ${fromName}` : kind === "interview_response" ? `${fromName} responded to your interview invitation` : `New message from ${fromName}`,
      body.slice(0, 120),
      isEmployer ? `/employer/messages/${conv.id}` : `/candidate/messages/${conv.id}`,
    );
  }
  return mid;
}

/** Finds or creates the conversation linked to an application. */
export async function ensureConversation(companyId: string, candidateId: string, applicationId: string | null, jobId: string | null): Promise<string> {
  const db = getDb();
  const existing = applicationId
    ? await db.get<{ id: string }>("SELECT id FROM conversations WHERE application_id = ?", applicationId)
    : await db.get<{ id: string }>("SELECT id FROM conversations WHERE company_id = ? AND candidate_id = ? AND application_id IS NULL", companyId, candidateId);
  if (existing) return existing.id;
  const cid = id();
  const t = now();
  await db.run("INSERT INTO conversations (id,company_id,candidate_id,application_id,job_id,created_at,last_message_at) VALUES (?,?,?,?,?,?,?)", cid, companyId, candidateId, applicationId, jobId, t, t);
  const candUser = await db.get<{ user_id: string }>("SELECT user_id FROM candidate_profiles WHERE id = ?", candidateId);
  if (candUser) await db.run("INSERT INTO conversation_participants (conversation_id,user_id) VALUES (?,?) ON CONFLICT DO NOTHING", cid, candUser.user_id);
  for (const mbr of await db.all<{ user_id: string }>("SELECT user_id FROM company_members WHERE company_id = ?", companyId))
    await db.run("INSERT INTO conversation_participants (conversation_id,user_id) VALUES (?,?) ON CONFLICT DO NOTHING", cid, mbr.user_id);
  return cid;
}

/** Future interview invitations (not declined) for a company. */
export async function upcomingInterviews(companyId: string) {
  return (await getDb()
    .all<{ id: string; meta_json: string; conversation_id: string; candidate_name: string; job_title: string | null }>(
      `SELECT m.id, m.meta_json, m.conversation_id, u.full_name AS candidate_name, j.title AS job_title
         FROM messages m JOIN conversations c ON c.id = m.conversation_id
         JOIN candidate_profiles p ON p.id = c.candidate_id JOIN users u ON u.id = p.user_id
         LEFT JOIN jobs j ON j.id = c.job_id
        WHERE c.company_id = ? AND m.kind = 'interview_invite'`,
      companyId,
    ))
    .map((r) => ({ ...r, meta: JSON.parse(r.meta_json) as { title: string; when: string; status: string } }))
    .filter((r) => r.meta.status !== "declined" && new Date(r.meta.when).getTime() > Date.now())
    .sort((a, b) => a.meta.when.localeCompare(b.meta.when));
}

