import { requireEmployer } from "@/server/auth/session";
import { NotificationsScreen } from "@/components/account/notifications-screen";

export const metadata = { title: "Notifications" };

export default async function Page() {
  const user = await requireEmployer();
  return <NotificationsScreen userId={user.id} settingsHref="/employer/settings#notif-h" />;
}
