import Link from "next/link";
import { Mail } from "lucide-react";
import { getDb } from "@/server/db";
import { getCurrentUser } from "@/server/auth/session";
import { Logo } from "@/components/brand";
import { Card, EmptyState, Notice } from "@/components/ui";
import { formatRelative } from "@/lib/format";

export const metadata = { title: "Simulated email outbox" };

/**
 * No email provider is connected in the prototype. Messages that would be
 * emailed are recorded here. Disabled in production unless KINDVA_DEMO_OUTBOX=1.
 * Signed-in users only see their own messages. Anonymous visitors (needed to test
 * password reset) can see recent messages ONLY in local development, never in a
 * production build, because that would let anyone read reset links.
 */
export default async function OutboxPage() {
  const enabled = process.env.NODE_ENV !== "production" || process.env.KINDVA_DEMO_OUTBOX === "1";
  const user = await getCurrentUser();
  const rows = enabled
    ? user
      ? await getDb().all<{ id: string; to_email: string; subject: string; body: string; link: string | null; created_at: string }>("SELECT * FROM outbox_emails WHERE to_email = ? ORDER BY created_at DESC LIMIT 20", user.email)
      : process.env.NODE_ENV === "production"
        ? []
        : await getDb().all<{ id: string; to_email: string; subject: string; body: string; link: string | null; created_at: string }>("SELECT * FROM outbox_emails ORDER BY created_at DESC LIMIT 10")
    : [];
  return (
    <main id="main" className="mx-auto max-w-2xl px-6 py-10">
      <Logo />
      <h1 className="mt-8 font-display text-[28px] font-bold">Simulated email outbox</h1>
      <Notice tone="amber" className="mt-4 mb-6">
        KINDVA does not send real email in this prototype. Verification and password-reset messages are recorded here so the flows can be tested. Connect an email provider (see docs/INTEGRATIONS.md) to send them for real.
      </Notice>
      {!enabled ? (
        <EmptyState title="The outbox is disabled in production." />
      ) : rows.length === 0 ? (
        <EmptyState icon={<Mail className="size-6" />} title="No messages yet" />
      ) : (
        <ul className="flex flex-col gap-3">
          {rows.map((r) => (
            <Card as="li" key={r.id} className="p-5">
              <p className="text-[12.5px] text-ink-muted">To {r.to_email} · {formatRelative(r.created_at)}</p>
              <p className="mt-1 font-semibold">{r.subject}</p>
              <p className="mt-1 text-[14px] text-ink-muted">{r.body}</p>
              {r.link && <Link className="kv-link mt-2 inline-block text-[14px] font-medium" href={r.link}>Open link →</Link>}
            </Card>
          ))}
        </ul>
      )}
    </main>
  );
}
