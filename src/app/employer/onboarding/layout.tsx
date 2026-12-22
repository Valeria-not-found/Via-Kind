import Link from "next/link";
import { Logo } from "@/components/brand";
import { Stepper } from "@/components/onboarding/stepper";
import { requireEmployer } from "@/server/auth/session";
import { getCompany } from "@/server/repo/companies";
import { EMPLOYER_STEPS } from "@/content/onboarding";

export default async function EmployerOnboardingLayout({ children }: { children: React.ReactNode }) {
  const user = await requireEmployer();
  const c = (await getCompany(user.companyId))!;
  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 border-b border-line bg-ivory/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl flex-col gap-3 px-5 py-3 sm:px-8 lg:flex-row lg:items-center lg:gap-8">
          <div className="flex items-center justify-between">
            <Logo href="/employer" />
            <Link href="/employer" className="text-[13px] font-medium text-ink-muted hover:text-navy lg:hidden">Save & finish later</Link>
          </div>
          <div className="flex-1"><Stepper steps={EMPLOYER_STEPS} base="/employer/onboarding" reached={c.onboarding_step} /></div>
          <Link href="/employer" className="hidden whitespace-nowrap text-[13px] font-medium text-ink-muted hover:text-navy lg:block">Save & finish later</Link>
        </div>
      </header>
      <main id="main" className="mx-auto max-w-3xl px-5 py-10 sm:px-8 sm:py-14">{children}</main>
    </div>
  );
}
