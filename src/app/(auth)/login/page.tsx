import Link from "next/link";
import { LoginForm } from "@/components/forms/login-form";
import { DemoAccounts } from "@/components/forms/demo-accounts";
import { m } from "@/lib/i18n";

export const metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  return (
    <>
      <h1 className="font-display text-[28px] font-bold">{m.auth.loginTitle}</h1>
      <p className="mt-1 mb-7 text-ink-muted">{m.auth.loginSub}</p>
      <LoginForm next={next} />
      <p className="mt-6 text-center text-[14px] text-ink-muted">
        {m.auth.noAccount} <Link className="kv-link font-medium" href="/register">{m.nav.getStarted}</Link>
      </p>
      <div className="mt-10 border-t border-line pt-6">
        <p className="text-[14px] font-semibold">{m.auth.demoTitle}</p>
        <p className="mb-3 text-[12.5px] text-ink-muted">{m.auth.demoBody}</p>
        <DemoAccounts />
      </div>
    </>
  );
}
