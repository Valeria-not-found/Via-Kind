import { requireCandidate } from "@/server/auth/session";
import { MessagesScreen } from "@/components/messages/messages-page";

export const metadata = { title: "Messages" };

export default async function MessagesPage() {
  const user = await requireCandidate();
  return <MessagesScreen user={user} />;
}
