import Link from "next/link";
import { Logo } from "@/components/brand";
import { Stepper } from "@/components/onboarding/stepper";
import { requireCandidate } from "@/server/auth/session";
import { getCandidateRow } from "@/server/repo/candidates";
import { ONBOARDING_STEPS } from "@/content/onboarding";

export default async function OnboardingLayout({ children }: { children: React.ReactNode }) {
  const user = await requireCandidate();
  const p = (await getCandidateRow(user.candidateId))!;
  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 border-b border-line bg-ivory/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl flex-col gap-3 px-5 py-3 sm:px-8 lg:flex-row lg:items-center lg:gap-8">
          <div className="flex items-center justify-between">
            <Logo href="/candidate" />
            <Link href="/candidate" className="text-[13px] font-medium text-ink-muted hover:text-navy lg:hidden">Save & finish later</Link>
          </div>
          <div className="flex-1"><Stepper steps={ONBOARDING_STEPS} base="/candidate/onboarding" reached={p.onboarding_step} /></div>
          <Link href="/candidate" className="hidden whitespace-nowrap text-[13px] font-medium text-ink-muted hover:text-navy lg:block">Save & finish later</Link>
        </div>
      </header>
      <main id="main" className="mx-auto max-w-3xl px-5 py-10 sm:px-8 sm:py-14">{children}</main>
    </div>
  );
}
