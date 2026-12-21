import Link from "next/link";
import { ArrowLeft, CalendarDays, Clock, FileText, MapPin } from "lucide-react";
import { clsx } from "clsx";
import type { ReactNode } from "react";
import type { ConversationListItem, MessageRow } from "@/server/repo/messaging";
import { Avatar, Badge, Button, CompanyMark, EmptyState } from "@/components/ui";
import { StatusBadge } from "@/components/status";
import { formatDateTime, formatRelative, formatTime } from "@/lib/format";
import { respondInterviewAction } from "@/app/actions/messaging";
import { ScrollToEnd } from "./composer";

type Role = "candidate" | "employer";

export function ConversationList({ items, base, role, activeId }: { items: ConversationListItem[]; base: string; role: Role; activeId?: string }) {
  if (!items.length)
    return (
      <div className="p-5">
        <EmptyState title="No conversations yet">
          {role === "candidate" ? "When an employer gets in touch about an application, the conversation appears here." : "Start a conversation from an application or a candidate profile."}
        </EmptyState>
      </div>
    );
  return (
    <ul className="divide-y divide-line" aria-label="Conversations">
      {items.map((c) => {
        const name = role === "candidate" ? c.company_name : c.candidate_name;
        return (
          <li key={c.id}>
            <Link href={`${base}/${c.id}`} aria-current={activeId === c.id ? "page" : undefined} className={clsx("flex gap-3 px-4 py-3.5 transition-colors", activeId === c.id ? "bg-lavender/70" : "hover:bg-ivory")}>
              {role === "candidate" ? <CompanyMark name={c.company_name} color={c.brand_color} size={44} /> : <Avatar name={c.candidate_name} size={44} />}
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-2">
                  <p className={clsx("truncate text-[14.5px]", c.unread ? "font-bold" : "font-semibold")}>{name}</p>
                  <span className="shrink-0 text-[11.5px] text-ink-soft">{formatRelative(c.last_message_at)}</span>
                </div>
                {c.job_title && <p className="truncate text-[12px] text-ink-muted">{c.job_title}</p>}
                <div className="flex items-center gap-2">
                  <p className={clsx("truncate text-[13px]", c.unread ? "text-navy" : "text-ink-muted")}>
                    {c.last_kind === "interview_invite" ? "Interview invitation" : c.last_body ?? "No messages yet"}
                  </p>
                  {c.unread > 0 && <span className="ml-auto flex size-5 shrink-0 items-center justify-center rounded-full bg-blue text-[11px] font-semibold text-white" aria-label={`${c.unread} unread`}>{c.unread}</span>}
                </div>
              </div>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/** Two-pane layout: list + thread on desktop; one at a time on mobile. */
export function MessagesFrame({ list, children, hasThread }: { list: ReactNode; children?: ReactNode; hasThread: boolean }) {
  return (
    <div className="kv-card -mx-5 grid h-[calc(100dvh-180px)] min-h-[520px] overflow-hidden rounded-none border-x-0 sm:mx-0 sm:rounded-[18px] sm:border-x lg:h-[calc(100dvh-140px)] lg:grid-cols-[320px_1fr]">
      <div className={clsx("min-h-0 overflow-y-auto border-r border-line", hasThread && "hidden lg:block")}>{list}</div>
      <div className={clsx("min-h-0 flex-col", hasThread ? "flex" : "hidden lg:flex")}>
        {children ?? (
          <div className="flex flex-1 items-center justify-center p-8 text-center text-[14px] text-ink-muted">Select a conversation to read it.</div>
        )}
      </div>
    </div>
  );
}

export function ThreadHeader({ conv, role, back, actions }: { conv: ConversationListItem; role: Role; back: string; actions?: ReactNode }) {
  const name = role === "candidate" ? conv.company_name : conv.candidate_name;
  return (
    <div className="flex items-center gap-3 border-b border-line px-4 py-3">
      <Link href={back} className="rounded-full p-1.5 text-ink-muted hover:bg-ivory lg:hidden" aria-label="Back to conversations"><ArrowLeft className="size-5" aria-hidden /></Link>
      {role === "candidate" ? <CompanyMark name={conv.company_name} color={conv.brand_color} size={38} /> : <Avatar name={conv.candidate_name} size={38} />}
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold">{name}</p>
        <p className="flex items-center gap-2 truncate text-[12.5px] text-ink-muted">
          {conv.job_title ?? "General conversation"}
          {conv.application_status && <StatusBadge status={conv.application_status} />}
        </p>
      </div>
      {actions}
    </div>
  );
}

export function Thread({ messages, meId, role }: { messages: MessageRow[]; meId: string; role: Role }) {
  return (
    <div className="flex-1 overflow-y-auto bg-ivory/50 px-3 py-4 sm:px-6" role="log" aria-label="Messages">
      {messages.length === 0 && <p className="py-10 text-center text-[13.5px] text-ink-muted">No messages yet. Say hello.</p>}
      <ol className="flex flex-col gap-1.5">
        {messages.map((m, i) => {
          const mine = m.sender_user_id === meId;
          const day = new Date(m.created_at).toDateString();
          const showDay = i === 0 || day !== new Date(messages[i - 1].created_at).toDateString();
          return (
            <li key={m.id} className="flex flex-col">
              {showDay && (
                <span className="my-3 self-center rounded-full bg-white px-3 py-0.5 text-[11.5px] text-ink-muted ring-1 ring-line">
                  {new Date(m.created_at).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" })}
                </span>
              )}
              {m.kind === "interview_invite" ? (
                <InviteCard m={m} mine={mine} role={role} />
              ) : m.kind === "interview_response" ? (
                <p className="my-1 self-center rounded-full bg-sage/70 px-3 py-1 text-[12.5px] text-sage-ink">{m.body.split("\n")[0]} · {formatTime(m.created_at)}</p>
              ) : (
                <div className={clsx("max-w-[85%] rounded-[18px] px-3.5 py-2 text-[14.5px] leading-relaxed shadow-sm sm:max-w-[70%]", mine ? "self-end rounded-br-[6px] bg-navy text-ivory" : "self-start rounded-bl-[6px] bg-white ring-1 ring-line")}>
                  {!mine && m.sender_name && role === "candidate" && <p className="text-[11.5px] font-semibold text-blue">{m.sender_name}</p>}
                  <p className="whitespace-pre-wrap break-words">{m.body}</p>
                  {m.attachment_name && (
                    <p className={clsx("mt-1.5 flex items-center gap-2 rounded-[10px] px-2.5 py-1.5 text-[12.5px]", mine ? "bg-white/10" : "bg-ivory")}>
                      <FileText className="size-4" aria-hidden /> {m.attachment_name} · {Math.max(1, Math.round((m.attachment_size ?? 0) / 1024))} KB
                      <span className="sr-only">(file details only; contents are not stored in this prototype)</span>
                    </p>
                  )}
                  <p className={clsx("mt-0.5 text-right text-[10.5px]", mine ? "text-ivory/60" : "text-ink-soft")}>{formatTime(m.created_at)}</p>
                </div>
              )}
            </li>
          );
        })}
      </ol>
      <ScrollToEnd dep={messages.length} />
    </div>
  );
}

function InviteCard({ m, mine, role }: { m: MessageRow; mine: boolean; role: Role }) {
  const meta = JSON.parse(m.meta_json ?? "{}") as { title?: string; when?: string; durationMin?: number; location?: string; status?: "pending" | "accepted" | "declined" };
  const tone = meta.status === "accepted" ? "sage" : meta.status === "declined" ? "rose" : "amber";
  return (
    <div className={clsx("my-1 w-full max-w-sm overflow-hidden rounded-[16px] bg-white ring-1 ring-line", mine ? "self-end" : "self-start")}>
      <div className="flex items-center justify-between gap-2 border-b border-line bg-lavender/60 px-4 py-2.5">
        <span className="flex items-center gap-2 text-[12.5px] font-semibold"><CalendarDays className="size-4" aria-hidden /> Interview invitation</span>
        <Badge tone={tone}>{meta.status === "accepted" ? "Accepted" : meta.status === "declined" ? "Declined" : "Awaiting reply"}</Badge>
      </div>
      <div className="flex flex-col gap-1.5 px-4 py-3 text-[13.5px]">
        <p className="font-display text-[15px] font-bold">{meta.title}</p>
        {meta.when && <p className="flex items-center gap-2 text-ink-muted"><Clock className="size-4" aria-hidden /> {formatDateTime(meta.when)} · {meta.durationMin} min</p>}
        {meta.location && <p className="flex items-center gap-2 text-ink-muted"><MapPin className="size-4" aria-hidden /> {meta.location}</p>}
      </div>
      {role === "candidate" && meta.status === "pending" && (
        <div className="flex gap-2 border-t border-line px-4 py-3">
          <form action={respondInterviewAction} className="flex-1">
            <input type="hidden" name="messageId" value={m.id} />
            <input type="hidden" name="response" value="accepted" />
            <Button size="sm" className="w-full">Accept</Button>
          </form>
          <form action={respondInterviewAction} className="flex-1">
            <input type="hidden" name="messageId" value={m.id} />
            <input type="hidden" name="response" value="declined" />
            <Button size="sm" variant="secondary" className="w-full">Decline</Button>
          </form>
        </div>
      )}
      {role === "candidate" && meta.status === "pending" && <p className="px-4 pb-3 text-[11.5px] text-ink-soft">Need a different time? Decline and suggest one in a message.</p>}
    </div>
  );
}

