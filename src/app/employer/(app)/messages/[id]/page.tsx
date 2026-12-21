import { requireEmployer } from "@/server/auth/session";
import { MessagesScreen } from "@/components/messages/messages-page";

export const metadata = { title: "Conversation" };

export default async function ConversationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireEmployer();
  return <MessagesScreen user={user} conversationId={id} />;
}
