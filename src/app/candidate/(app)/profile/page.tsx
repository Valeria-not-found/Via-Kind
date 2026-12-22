import { Eye, Pencil } from "lucide-react";
import { requireCandidate } from "@/server/auth/session";
import { getFullCandidate, profileCompleteness } from "@/server/repo/candidates";
import { ProfileView } from "@/components/candidate/profile-view";
import { Button, LinkButton, Notice, PageHeader, ProgressBar } from "@/components/ui";
import { publishProfileAction } from "@/app/actions/candidate";

export const metadata = { title: "Profile" };

export default async function ProfilePage() {
  const user = await requireCandidate();
  const c = (await getFullCandidate(user.candidateId))!;
  const comp = profileCompleteness(c);
  const published = c.profile.status === "published";
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="Your profile"
        description="Use Visible/Hidden on each section to control what employers can discover. Applications let you choose again, per employer."
        actions={
          <>
            <LinkButton href="/candidate/profile/preview" variant="secondary"><Eye className="size-4" aria-hidden /> Preview</LinkButton>
            <LinkButton href="/candidate/profile/edit" variant="secondary"><Pencil className="size-4" aria-hidden /> Edit</LinkButton>
          </>
        }
      />
      <div className="kv-card mb-6 flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
        <div className="flex-1">
          <p className="text-[14px] font-semibold">{published ? "Published: employers can discover your visible sections" : c.profile.status === "hidden" ? "Hidden: employers can't discover you" : "Draft: not visible to employers"}</p>
          <ProgressBar value={comp.pct} label="Profile completeness" className="mt-2 max-w-sm" />
          <p className="mt-1 text-[12.5px] text-ink-muted">{comp.pct}% complete{comp.missing.length ? ` · could add: ${comp.missing.join(", ").toLowerCase()}` : ""}</p>
        </div>
        {c.profile.status !== "draft" && (
          <form action={publishProfileAction}>
            <input type="hidden" name="publish" value={published ? "0" : "1"} />
            <Button variant={published ? "secondary" : "primary"}>{published ? "Hide from employers" : "Publish profile"}</Button>
          </form>
        )}
        {c.profile.status === "draft" && <LinkButton href="/candidate/onboarding">Finish setup</LinkButton>}
      </div>
      {c.profile.employment_status === "employed" && published && <Notice className="mb-6">You&apos;re marked as employed, so employers can&apos;t discover your profile. Change this in Settings if you&apos;re looking again.</Notice>}
      <ProfileView c={c} mode="owner" />
    </div>
  );
}
