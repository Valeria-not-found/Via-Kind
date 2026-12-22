import { notFound } from "next/navigation";
import Link from "next/link";
import type { SessionUser } from "@/server/auth/session";
import { getConversation, listConversations, listMessages, markConversationRead } from "@/server/repo/messaging";
import { PageHeader } from "@/components/ui";
import { ConversationList, MessagesFrame, Thread, ThreadHeader } from "./thread";
import { Composer, InviteForm } from "./composer";

/** Shared messages screen for both roles; access is scoped by the session user. */
export async function MessagesScreen({ user, conversationId }: { user: SessionUser; conversationId?: string }) {
  const role = user.role === "candidate" ? "candidate" : "employer";
  const base = `/${role}/messages`;
  const conv = conversationId ? await getConversation(user, conversationId) : null;
  if (conversationId && !conv) notFound();
  if (conv) await markConversationRead(conv.id, user.id);
  const items = await listConversations(user);
  return (
    <>
      <div className={conv ? "hidden lg:block" : undefined}>
        <PageHeader title="Messages" description={role === "candidate" ? "Conversations with employers, linked to your applications." : "Conversations with candidates, linked to applications."} />
      </div>
      <MessagesFrame hasThread={!!conv} list={<ConversationList items={items} base={base} role={role} activeId={conv?.id} />}>
        {conv && (
          <>
            <ThreadHeader
              conv={conv}
              role={role}
              back={base}
              actions={
                role === "employer" ? (
                  <Link href={conv.application_id ? `/employer/applications/${conv.application_id}` : `/employer/candidates/${conv.candidate_id}`} className="kv-link hidden shrink-0 text-[13px] sm:block">
                    {conv.application_id ? "View application" : "View profile"}
                  </Link>
                ) : conv.application_id ? (
                  <Link href={`/candidate/applications#${conv.application_id}`} className="kv-link hidden shrink-0 text-[13px] sm:block">View application</Link>
                ) : undefined
              }
            />
            <Thread messages={await listMessages(conv.id)} meId={user.id} role={role} />
            {role === "employer" && (
              <div className="border-t border-line bg-white px-4 pt-3">
                <InviteForm conversationId={conv.id} defaultTitle={conv.job_title ? `Interview: ${conv.job_title}` : "Introductory conversation"} />
              </div>
            )}
            <Composer conversationId={conv.id} />
          </>
        )}
      </MessagesFrame>
    </>
  );
}
