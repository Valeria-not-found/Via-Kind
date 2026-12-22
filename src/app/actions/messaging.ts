"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/server/auth/session";
import { getDb } from "@/server/db";
import { getConversation, postMessage } from "@/server/repo/messaging";
import { getApplication, setStatus } from "@/server/repo/applications";
import { ALLOWED_UPLOAD_TYPES, MAX_UPLOAD_BYTES } from "@/lib/validation";
import type { FormState } from "@/lib/form";

function convPath(role: string, id: string) {
  return role === "candidate" ? `/candidate/messages/${id}` : `/employer/messages/${id}`;
}

/**
 * Sends a text message, optionally with an attachment. Attachments are validated
 * (type and size), but in this prototype only their metadata is stored: no file
 * contents are persisted. See docs/INTEGRATIONS.md for private object storage.
 */
export async function sendMessageAction(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  const conv = await getConversation(user, String(form.get("conversationId") ?? ""));
  if (!conv) return { error: "Conversation not found." };
  const body = String(form.get("body") ?? "").trim();
  const file = form.get("attachment");
  let attachment: { name: string; type: string; size: number } | undefined;
  if (file instanceof File && file.size > 0) {
    if (!ALLOWED_UPLOAD_TYPES.includes(file.type)) return { error: "Attachments can be PDF, Word (.docx), PNG or JPEG." };
    if (file.size > MAX_UPLOAD_BYTES) return { error: "Attachments can be at most 5 MB." };
    attachment = { name: file.name.replace(/[^\w.\- ]+/g, "_").slice(0, 120), type: file.type, size: file.size };
  }
  if (!body && !attachment) return { error: "Write a message first." };
  if (body.length > 4000) return { error: "Messages can be at most 4,000 characters." };
  await postMessage(user, conv, body || `Shared a file: ${attachment!.name}`, "text", undefined, attachment);
  revalidatePath(convPath(user.role, conv.id));
  return { ok: true };
}

/** Candidate accepts or declines an interview invitation. */
export async function respondInterviewAction(form: FormData) {
  const user = await requireUser();
  if (user.role !== "candidate") return;
  const parsed = z.object({ messageId: z.string().min(1), response: z.enum(["accepted", "declined"]), note: z.string().trim().max(500).optional() }).safeParse(Object.fromEntries(form));
  if (!parsed.success) return;
  const db = getDb();
  const msg = await db.get<{ conversation_id: string; meta_json: string | null; kind: string }>("SELECT conversation_id, meta_json, kind FROM messages WHERE id = ?", parsed.data.messageId);
  if (!msg || msg.kind !== "interview_invite") return;
  const conv = await getConversation(user, msg.conversation_id);
  if (!conv) return;
  const meta = JSON.parse(msg.meta_json ?? "{}") as { title?: string; status?: string };
  if (meta.status !== "pending") return;
  await db.run("UPDATE messages SET meta_json = ? WHERE id = ?", JSON.stringify({ ...meta, status: parsed.data.response }), parsed.data.messageId);
  const verb = parsed.data.response === "accepted" ? "Accepted" : "Declined";
  await postMessage(user, conv, `${verb}: ${meta.title ?? "interview"}${parsed.data.note ? `\n\n${parsed.data.note}` : ""}`, "interview_response", { inviteId: parsed.data.messageId, response: parsed.data.response });
  if (conv.application_id && parsed.data.response === "accepted") {
    const app = await getApplication(conv.application_id);
    if (app && ["submitted", "viewed", "in_review"].includes(app.status)) await setStatus(app.id, "interview_requested", user.id);
  }
  revalidatePath(convPath(user.role, conv.id));
}
