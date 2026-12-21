import { ResetForm } from "@/components/forms/password-forms";
import { m } from "@/lib/i18n";

export const metadata = { title: "Choose a new password" };

export default async function ResetPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  return (
    <>
      <h1 className="mb-7 font-display text-[28px] font-bold">{m.auth.resetTitle}</h1>
      <ResetForm token={token ?? ""} />
    </>
  );
}
