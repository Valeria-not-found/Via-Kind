import Link from "next/link";
import { Bookmark, MapPin } from "lucide-react";
import { clsx } from "clsx";
import type { FullCandidate } from "@/server/repo/candidates";
import type { MatchResult } from "@/lib/matching/types";
import { Avatar } from "@/components/ui";
import { MatchFacets, QualificationBadge } from "@/components/match";
import { toggleSavedCandidateAction } from "@/app/actions/employer";

export function CandidateCard({
  c,
  match,
  highlight,
  saved,
  jobId,
  compareForm,
}: {
  c: FullCandidate;
  match?: MatchResult;
  highlight?: string;
  saved?: boolean;
  jobId?: string | null;
  compareForm?: string;
}) {
  const href = `/employer/candidates/${c.profile.id}${jobId ? `?job=${jobId}` : ""}`;
  return (
    <article className="kv-card group relative flex flex-col gap-3 p-5 transition-all hover:-translate-y-0.5 hover:shadow-lift">
      <div className="flex items-start gap-3">
        <Avatar name={c.profile.full_name} size={44} />
        <div className="min-w-0 flex-1">
          <h3 className="font-display text-[16px] font-bold leading-snug">
            <Link href={href} className="after:absolute after:inset-0 after:rounded-[18px] group-hover:text-blue">{c.profile.full_name}</Link>
          </h3>
          {c.profile.headline && <p className="line-clamp-2 text-[13px] text-ink-muted">{c.profile.headline}</p>}
          {c.profile.location && <p className="mt-0.5 flex items-center gap-1 text-[12.5px] text-ink-soft"><MapPin className="size-3.5" aria-hidden /> {c.profile.location}</p>}
        </div>
        <form action={toggleSavedCandidateAction} className="relative z-10">
          <input type="hidden" name="candidateId" value={c.profile.id} />
          <button type="submit" aria-pressed={!!saved} aria-label={saved ? `Remove ${c.profile.full_name} from saved` : `Save ${c.profile.full_name}`} className={clsx("rounded-full p-2 transition-colors", saved ? "text-blue" : "text-ink-soft hover:bg-ivory hover:text-navy")}>
            <Bookmark className={clsx("size-[18px]", saved && "fill-current")} aria-hidden />
          </button>
        </form>
      </div>
      {highlight && <p className="text-[13.5px] leading-relaxed text-navy-80">{highlight}</p>}
      {match && (
        <div className="mt-auto flex flex-col gap-2">
          <MatchFacets match={match} size="sm" />
          <QualificationBadge match={match} />
        </div>
      )}
      {compareForm && (
        <label className="relative z-10 flex w-fit cursor-pointer items-center gap-2 text-[12.5px] text-ink-muted">
          <input type="checkbox" name="ids" value={c.profile.id} form={compareForm} className="size-4 accent-[#5368D8]" /> Compare
        </label>
      )}
    </article>
  );
}
