import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireCandidate } from "@/server/auth/session";
import { getFullCandidate } from "@/server/repo/candidates";
import { BasicsForm } from "@/components/onboarding/basics-form";
import { BackgroundEditor } from "@/components/onboarding/background-editor";
import { IntroForm } from "@/components/candidate/intro-form";
import { Card, LinkButton, PageHeader } from "@/components/ui";
import type { EmploymentType, WorkArrangement } from "@/lib/matching/dimensions";

export const metadata = { title: "Edit profile" };

export default async function EditProfile() {
  const user = await requireCandidate();
  const c = (await getFullCandidate(user.candidateId))!;
  return (
    <div className="mx-auto max-w-3xl">
      <Link href="/candidate/profile" className="mb-5 inline-flex items-center gap-1.5 text-[13.5px] text-ink-muted hover:text-navy"><ArrowLeft className="size-4" aria-hidden /> Your profile</Link>
      <PageHeader title="Edit profile" description="Changes are saved per section and update your matches straight away." />
      <nav aria-label="Sections" className="mb-6 flex flex-wrap gap-2 text-[13px]">
        {[["about", "About you"], ["basics", "Basics"], ["background", "Background"], ["style", "Working style"]].map(([id, l]) => <a key={id} href={`#${id}-h`} className="rounded-full border border-line bg-white px-3 py-1 hover:border-navy/30">{l}</a>)}
      </nav>
      <div className="flex flex-col gap-6">
        <S id="about" title="About you"><IntroForm intro={c.profile.intro ?? ""} summary={c.profile.ai_summary ?? ""} careerGoals={c.profile.career_goals ?? ""} /></S>
        <S id="basics" title="Basics">
          <BasicsForm
            next="/candidate/profile?saved=1"
            defaults={{
              fullName: c.profile.full_name,
              headline: c.profile.headline ?? "",
              location: c.profile.location ?? "",
              contactEmail: c.profile.contact_email ?? user.email,
              phone: c.profile.phone ?? "",
              availability: c.profile.availability ?? "",
              workArrangement: (c.profile.work_arrangement ?? undefined) as WorkArrangement,
              workArrangementImportance: c.profile.work_arrangement_importance ?? "flexible",
              employmentTypes: c.employmentTypes as EmploymentType[],
              industries: c.industries,
            }}
          />
        </S>
        <S id="background" title="Background"><BackgroundEditor c={c} /></S>
        <S id="style" title="Working style, priorities and goals" desc="Retake any part. Your previous answers are pre-filled, and you can skip anything.">
          <div className="flex flex-wrap gap-2">
            <LinkButton href="/candidate/onboarding/working-style" variant="secondary">Working style questions</LinkButton>
            <LinkButton href="/candidate/onboarding/priorities" variant="secondary">What matters most</LinkButton>
            <LinkButton href="/candidate/onboarding/interview" variant="secondary">Guided conversation</LinkButton>
          </div>
        </S>
      </div>
    </div>
  );
}

function S({ id, title, children, desc }: { id: string; title: string; desc?: string; children: React.ReactNode }) {
  return (
    <Card as="section" className="scroll-mt-24 p-5 sm:p-7" aria-labelledby={`${id}-h`}>
      <h2 id={`${id}-h`} className="font-display text-[19px] font-bold">{title}</h2>
      {desc && <p className="mt-1 text-[13.5px] text-ink-muted">{desc}</p>}
      <div className="mt-5">{children}</div>
    </Card>
  );
}
