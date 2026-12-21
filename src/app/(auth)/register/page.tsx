import Link from "next/link";
import { RegisterForm } from "@/components/forms/register-form";
import { m } from "@/lib/i18n";

export const metadata = { title: "Create account" };

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ role?: string }> }) {
  const { role } = await searchParams;
  return (
    <>
      <h1 className="font-display text-[28px] font-bold">{m.auth.registerTitle}</h1>
      <p className="mt-1 mb-7 text-ink-muted">{m.auth.registerSub}</p>
      <RegisterForm initialRole={role === "employer" ? "employer" : role === "candidate" ? "candidate" : undefined} />
      <p className="mt-6 text-center text-[14px] text-ink-muted">
        {m.auth.haveAccount} <Link className="kv-link font-medium" href="/login">{m.nav.signIn}</Link>
      </p>
    </>
  );
}
