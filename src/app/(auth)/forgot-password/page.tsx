import Link from "next/link";
import { ForgotForm } from "@/components/forms/password-forms";
import { m } from "@/lib/i18n";

export const metadata = { title: "Reset password" };

export default function ForgotPage() {
  return (
    <>
      <h1 className="font-display text-[28px] font-bold">{m.auth.forgotTitle}</h1>
      <p className="mt-1 mb-7 text-ink-muted">{m.auth.forgotSub}</p>
      <ForgotForm />
      <Link href="/login" className="kv-link mt-6 text-center text-[14px]">{m.common.back}</Link>
    </>
  );
}
