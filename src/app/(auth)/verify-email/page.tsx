import Link from "next/link";
import { CheckCircle2, XCircle } from "lucide-react";
import { consumeToken } from "@/server/auth/session";
import { getDb, now } from "@/server/db";
import { m } from "@/lib/i18n";

export const metadata = { title: "Verify email" };

export default async function VerifyPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  const userId = token ? await consumeToken(token, "verify_email") : null;
  if (userId) await getDb().run("UPDATE users SET email_verified_at = COALESCE(email_verified_at, ?) WHERE id = ?", now(), userId);
  return (
    <div className="flex flex-col items-start gap-4">
      {userId ? <CheckCircle2 className="size-10 text-sage-ink" aria-hidden /> : <XCircle className="size-10 text-rose-ink" aria-hidden />}
      <h1 className="font-display text-[26px] font-bold">{userId ? m.auth.verifyOk : m.auth.verifyFail}</h1>
      <Link href="/login" className="kv-link">{m.nav.signIn}</Link>
    </div>
  );
}
