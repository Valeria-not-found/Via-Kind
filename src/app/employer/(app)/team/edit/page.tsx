import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireEmployer } from "@/server/auth/session";
import { getTeam } from "@/server/repo/companies";
import { TeamEditor } from "@/components/employer/editors";
import { PageHeader } from "@/components/ui";

export const metadata = { title: "Edit team profile" };

export default async function TeamEdit() {
  const user = await requireEmployer();
  const t = await getTeam(user.companyId);
  return (
    <div className="mx-auto max-w-3xl">
      <Link href="/employer/team" className="mb-5 inline-flex items-center gap-1.5 text-[13.5px] text-ink-muted hover:text-navy"><ArrowLeft className="size-4" aria-hidden /> Team profile</Link>
      <PageHeader title="Team profile" description="What the team already brings, and where another perspective could help." />
      <TeamEditor
        next="/employer/team?saved=1"
        initial={{
          name: t?.team.name ?? "",
          size: t?.team.size ?? 5,
          strengths: t?.team.strengths ?? "",
          traits: t?.traits ?? {},
          needs: (t?.needs ?? []).filter((n) => n.kind === "working_style" && n.dimension && n.direction).map((n) => ({ dimension: n.dimension!, direction: n.direction!, note: n.note })),
          skillGaps: (t?.needs ?? []).filter((n) => n.kind === "skill" && n.skill).map((n) => ({ skill: n.skill!, note: n.note.startsWith("Skill gap:") ? "" : n.note })),
        }}
      />
    </div>
  );
}
