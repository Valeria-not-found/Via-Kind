import { Bell } from "lucide-react";
import { clsx } from "clsx";
import { listNotifications } from "@/server/repo/notifications";
import { markAllNotificationsReadAction, openNotificationAction } from "@/app/actions/account";
import { Button, Card, EmptyState, PageHeader } from "@/components/ui";
import { formatRelative } from "@/lib/format";

export async function NotificationsScreen({ userId, settingsHref }: { userId: string; settingsHref: string }) {
  const items = await listNotifications(userId);
  const unread = items.filter((n) => !n.read_at).length;
  return (
    <>
      <PageHeader
        title="Notifications"
        description={<>In-app only for now. <a href={settingsHref} className="kv-link">Choose what you&apos;re notified about</a>.</>}
        actions={unread > 0 ? <form action={markAllNotificationsReadAction}><Button variant="secondary" size="sm">Mark all as read</Button></form> : undefined}
      />
      {items.length === 0 ? (
        <EmptyState icon={<Bell className="size-6" aria-hidden />} title="You're all caught up">New messages, application updates and recommendations will appear here.</EmptyState>
      ) : (
        <Card className="divide-y divide-line">
          {items.map((n) => (
            <form key={n.id} action={openNotificationAction}>
              <input type="hidden" name="id" value={n.id} />
              <button className={clsx("flex w-full items-start gap-3 px-5 py-4 text-left hover:bg-ivory/60", !n.read_at && "bg-blue-soft/40")}>
                <span className={clsx("mt-1.5 size-2 shrink-0 rounded-full", n.read_at ? "bg-transparent" : "bg-blue")} aria-hidden />
                <span className="min-w-0 flex-1">
                  <span className={clsx("block text-[14.5px]", !n.read_at && "font-semibold")}>{n.title}{!n.read_at && <span className="sr-only"> (unread)</span>}</span>
                  {n.body && <span className="mt-0.5 block text-[13.5px] text-ink-muted">{n.body}</span>}
                </span>
                <span className="shrink-0 text-[12px] text-ink-soft">{formatRelative(n.created_at)}</span>
              </button>
            </form>
          ))}
        </Card>
      )}
    </>
  );
}
