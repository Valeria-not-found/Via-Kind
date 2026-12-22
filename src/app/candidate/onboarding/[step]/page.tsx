import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowRight, Eye } from "lucide-react";
import { requireCandidate } from "@/server/auth/session";
import { getFullCandidate, profileCompleteness } from "@/server/repo/candidates";
import { getDb } from "@/server/db";
import { ONBOARDING_STEPS } from "@/content/onboarding";
import { StepHeader } from "@/components/onboarding/step-header";
import { BasicsForm } from "@/components/onboarding/basics-form";
import { BackgroundEditor } from "@/components/onboarding/background-editor";
import { WorkingStyleQuiz } from "@/components/onboarding/working-style";
import { ImportanceEditor } from "@/components/onboarding/priorities";
import { Interview } from "@/components/onboarding/interview";
import { ProfileView } from "@/components/candidate/profile-view";
import { finishBackgroundAction, publishProfileAction, savePrioritiesAction } from "@/app/actions/candidate";
import { Button, Card, LinkButton, Notice, ProgressBar } from "@/components/ui";
import type { InterviewExtraction, InterviewState } from "@/lib/ai/interview";
import { DIMENSION_KEYS, type EmploymentType, type WorkArrangement } from "@/lib/matching/dimensions";
import type { SpecialAnswer } from "@/content/questionnaire";

export async function generateMetadata({ params }: { params: Promise<{ step: string }> }) {
  const { step } = await params;
  return { title: ONBOARDING_STEPS.find((s) => s.slug === step)?.title ?? "Onboarding" };
}

export default async function OnboardingStep({ params }: { params: Promise<{ step: string }> }) {
  const { step } = await params;
  const def = ONBOARDING_STEPS.find((s) => s.slug === step);
  if (!def) notFound();
  const user = await requireCandidate();
  const c = (await getFullCandidate(user.candidateId))!;
  const nextSlug = (ONBOARDING_STEPS as readonly { slug: string }[])[def.n]?.slug;
  const next = nextSlug ? `/candidate/onboarding/${nextSlug}` : "/candidate";
  const header = <StepHeader n={def.n} total={ONBOARDING_STEPS.length} title={def.title} intro={def.intro} />;

  switch (def.slug) {
    case "basics":
      return (
        <>
          {header}
          <BasicsForm
            next={next}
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
        </>
      );

    case "background":
      return (
        <>
          {header}
          <BackgroundEditor c={c} />
          <div className="mt-8 flex items-center justify-between border-t border-line pt-6">
            <Link href="/candidate/onboarding/basics" className="text-[14px] text-ink-muted hover:text-navy">Back</Link>
            <form action={finishBackgroundAction}>
              <Button type="submit" size="lg">Continue <ArrowRight className="size-4" aria-hidden /></Button>
            </form>
          </div>
        </>
      );

    case "working-style": {
      const rows = await getDb().all<{ question_id: string; value: number | null; special: SpecialAnswer | "skipped" | null }>("SELECT question_id, value, special FROM questionnaire_answers WHERE candidate_id = ?", c.profile.id);
      return (
        <>
          {header}
          <WorkingStyleQuiz
            next={next}
            initialAnswers={Object.fromEntries(rows.map((r) => [r.question_id, { value: r.value, special: r.special }]))}
            initialMotivations={c.motivations}
            initialGoals={c.goals}
            initialCareerGoals={c.profile.career_goals ?? ""}
          />
        </>
      );
    }

    case "priorities":
      return (
        <>
          {header}
          <ImportanceEditor
            perspective="candidate"
            next={next}
            onSave={savePrioritiesAction}
            values={Object.fromEntries(DIMENSION_KEYS.map((k) => [k, c.preferences[k]?.value ?? null]))}
            initial={Object.fromEntries(DIMENSION_KEYS.map((k) => [k, c.preferences[k]?.importance ?? null]))}
            extra={{ label: "Working arrangement", current: c.profile.work_arrangement, initial: c.profile.work_arrangement_importance ?? "flexible" }}
          />
        </>
      );

    case "interview": {
      const row = await getDb().get<{ transcript_json: string; extraction_json: string | null; status: string }>(
        "SELECT transcript_json, extraction_json, status FROM interview_sessions WHERE candidate_id = ? ORDER BY created_at DESC LIMIT 1",
        c.profile.id,
      );
      return (
        <>
          {header}
          <Interview
            next={next}
            candidateName={c.profile.full_name}
            initial={row ? (JSON.parse(row.transcript_json) as InterviewState) : null}
            initialExtraction={row?.extraction_json ? (JSON.parse(row.extraction_json) as InterviewExtraction) : null}
          />
        </>
      );
    }

    case "review": {
      const comp = profileCompleteness(c);
      return (
        <>
          {header}
          <Card className="mb-6 p-5 sm:p-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
              <div className="flex-1">
                <p className="font-semibold">Profile {comp.pct}% complete</p>
                <ProgressBar value={comp.pct} label="Profile completeness" className="mt-2" />
                {comp.missing.length > 0 && <p className="mt-2 text-[13px] text-ink-muted">You could still add: {comp.missing.join(", ").toLowerCase()}.</p>}
              </div>
              <div className="flex flex-wrap gap-2">
                <LinkButton href="/candidate/profile/preview" variant="secondary"><Eye className="size-4" aria-hidden /> Preview as employer</LinkButton>
                <form action={publishProfileAction}>
                  <input type="hidden" name="publish" value="1" />
                  <input type="hidden" name="next" value="/candidate/discover?welcome=1" />
                  <Button type="submit">{c.profile.status === "published" ? "Save and go to discovery" : "Publish profile"}</Button>
                </form>
              </div>
            </div>
          </Card>
          <Notice className="mb-6">
            Publishing makes your <strong>visible</strong> sections discoverable by employers on KINDVA. Use the Visible/Hidden controls on each section. Contact details are hidden by default. You can unpublish at any time, and you choose separately what to share with each application.
          </Notice>
          <ProfileView c={c} mode="owner" />
          <div className="mt-8 flex items-center justify-between border-t border-line pt-6">
            <Link href="/candidate/profile/edit" className="kv-link text-[14px]">Edit details</Link>
            <form action={publishProfileAction}>
              <input type="hidden" name="publish" value="1" />
              <input type="hidden" name="next" value="/candidate/discover?welcome=1" />
              <Button type="submit" size="lg">Publish and start discovering <ArrowRight className="size-4" aria-hidden /></Button>
            </form>
          </div>
        </>
      );
    }
  }
}
