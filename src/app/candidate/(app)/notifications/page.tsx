import { requireCandidate } from "@/server/auth/session";
import { NotificationsScreen } from "@/components/account/notifications-screen";

export const metadata = { title: "Notifications" };

export default async function Page() {
  const user = await requireCandidate();
  return <div className="mx-auto max-w-3xl"><NotificationsScreen userId={user.id} settingsHref="/candidate/settings#notif-h" /></div>;
}
