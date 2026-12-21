import { resendVerificationAction } from "@/app/actions/auth";

export function VerifyBanner() {
  return (
    <div className="border-b border-amber-ink/10 bg-amber-soft px-4 py-2.5 text-center text-[13px] text-amber-ink sm:px-6">
      Please verify your email address so employers can reach you.{" "}
      <form action={resendVerificationAction} className="inline">
        <button type="submit" className="font-semibold underline underline-offset-2">Send verification link</button>
      </form>{" "}
      <span className="opacity-70">(simulated email)</span>
    </div>
  );
}
