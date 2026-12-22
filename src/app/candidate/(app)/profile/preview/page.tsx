import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireCandidate } from "@/server/auth/session";
import { getFullCandidate } from "@/server/repo/candidates";
import { ProfileView } from "@/components/candidate/profile-view";
import { Notice } from "@/components/ui";

export const metadata = { title: "Preview as employer" };

export default async function PreviewPage() {
  const user = await requireCandidate();
  const c = (await getFullCandidate(user.candidateId))!;
  return (
    <div className="mx-auto max-w-3xl">
      <Link href="/candidate/profile" className="mb-5 inline-flex items-center gap-1.5 text-[13.5px] text-ink-muted hover:text-navy"><ArrowLeft className="size-4" aria-hidden /> Back to your profile</Link>
      <Notice tone="blue" title="This is what employers see when they discover you" className="mb-6">
        Only sections marked Visible are shown. When you apply, you choose per application what to share; that can include sections hidden here, such as contact details.
      </Notice>
      <ProfileView c={c} mode="preview" />
    </div>
  );
}
